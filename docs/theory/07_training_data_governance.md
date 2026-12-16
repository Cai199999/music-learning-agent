# 训练数据使用与授权治理（扒谱结果用于改进模型）

> 日期：2026-12-16
> 状态：第一版治理约定；当前运行时仅记录本地同意状态与事件，尚未把任何数据上传/用于模型训练。
> 关联：`docs/theory/06_platform_positioning_v1.md`、`docs/theory/03_backend_contract_draft.md`、`prototype/consent-model.js`、`prototype/transcription-model.js`。

---

## 0. 一页结论

- **模型训练用途必须单独同意**：它与“上传/录音做本地分析”完全分离，默认关闭；不勾选不影响任何功能。
- **同意的 scope 与版本**：`training_use`（`policyVersion` 当前 `2026-12-16-v1`），记录 `grantedAt/revokedAt`，可随时在转录面板或个人中心撤回，写入 `consent_changed` 事件。
- **本机模型推理不是训练**：新增的本机只读 Basic Pitch ONNX 音频模型服务与纯 numpy 节拍/强拍跟踪只在 127.0.0.1 内存中识别复音音符与节奏拍点、不落盘、不把原始音频上传云端，也不使用用户数据更新模型权重；模型文件来自公开 Apache-2.0 发布（见 `scripts/audio_model/`）。只有用户在 `training_use` 单独勾选后，才可能在未来使用去标识化的扒谱结果（含模型顶线旋律来源摘要，不含原始音频/波形/歌词/个人信息）改进模型。
- **灵感参考乐段检索范围**：技法学习计划的参考乐段只从平台原创合成 CC0 教学资产与平台案例示例音频中检索，不检索/内置未授权商业歌曲音频；歌曲案例仅提供文字拆解，不提供原曲音频。
- **默认只使用去标识化的“扒谱结果”**：调性/BPM/和弦/旋律/置信度/结构化草稿；**不包含原始音频、原始录音、歌词文本、用户/参与者标识**；如需使用原始音频或歌词训练，必须另有单独、明确的授权与合规评估。
- **可撤回、可删除、可追溯**：未来后端导出训练集时必须只筛选“当前有效 `training_use` 同意”的记录，记录 `consentId/policyVersion`；用户撤回后停止后续使用并从可识别训练贡献中删除或匿名化。
- **版权底线**：用户上传/录制的音频须为用户自有、已获授权、公共领域/CC 或合法学习用途；平台不宣传绕过版权；接收到侵权通知按流程处理。

---

## 1. 同意范围与 UI 行为

| Scope | 是否必需 | 当前实现 |
|---|---|---|
| `audio_rights` | 使用上传/录音做本地分析前必须勾选 | 路线规划页上传/录音区 `.upload-rights-consent`；未勾选时阻止 `startAudioAnalysis` 并记录 `consent_blocked`；平台原创合成示例音频标记 `platformSample` 例外 |
| `training_use` | 完全可选、默认关闭 | 扒谱面板 `.training-consent-checkbox` 与个人中心隐私卡 `.privacy-training-consent-checkbox`；切换写入 `consents.training_use` 与 `consent_changed` 事件；扒谱生成/采用事件带 `trainingConsentGranted` 与 `policyVersion` |

- 文案明确：允许使用“本次扒谱结果（调性/BPM/和弦/旋律/置信度，不含原始音频、歌词或个人信息）”用于改进模型训练；不勾选不影响使用；可随时撤回。
- 取消勾选时记录 `revokedAt`，`training_use.granted=false`；`audio_rights` 不受影响。

---

## 2. 训练数据范围（Derived-Only）

允许进入潜在训练管线的字段：

- `engine`、`policyVersion`、`consentId`（匿名同意记录 id）
- `bars`、`grid`、`bpm{value,confidence}`、`key{tonic,mode,label,confidence}`
- `chords[{bar,label,confidence,source}]`
- `melody[{bar,step,pitch,len,confidence}]`
- `lowConfidenceBars`、`issues[].code`、用户确认/修改摘要（如选择是否采用、修改了哪些小节类型，尽量只保留结构化计数/差异）

默认排除：

- 原始音频/录音 Blob、文件内容、音频 URL、文件名（含个人信息的文件名需清洗或丢弃）
- 歌词原文、录音原文转写文本（涉及额外著作权与个人信息）
- 用户编号 `participantId`、路线文本 `sourceText`、自由文本输入、事件中的自由描述
- 任何可重新识别个人的字段；如确有研究需要，须单独授权与通过隐私影响评估。

---

## 3. 未来训练数据集管线要求（接入后端/模型时）

1. **筛选**：只导出 `consents.training_use.granted=true` 且 `policyVersion` 为当前受支持版本、未撤回的扒谱结果记录。
2. **关联**：每条样本携带 `consentId`、`policyVersion`、`grantedAt`（用于撤回追溯），但不携带用户可识别信息；匿名同意表与账号表分开访问控制。
3. **撤回联动**：用户撤回 `training_use` 后，写入撤回事件；训练数据集构建/去重时排除该 `consentId` 的记录；已产出的可识别贡献数据按保留期删除或立即匿名化（从数据集 manifest 中移除并重新生成版本）。
4. **数据来源合法性**：训练样本只来自用户确认有权使用的音频所生成的扒谱结果；平台示例/合成音频（平台自有）可另作标注基线；不使用未授权商业歌曲音频；收到侵权投诉时按通知-删除流程处理并追溯相关样本。
5. **审计与版本**：每个训练数据集版本保存 manifest（样本数量、来源 scope、policyVersion 范围、生成时间、过滤规则、去除字段清单）；训练实验记录数据版本以便复现与追责。
6. **安全与最小化**：导出文件加密/访问控制；不留存原始音频；训练日志不打印原始文本/个人信息；测试环境使用合成/mock 数据。
7. **评估**：用公开/授权标注集与平台合成基线评估扒谱结果质量；不用未授权商业歌曲作为训练/评估数据。

---

## 4. 当前代码对应

- `prototype/consent-model.js`：`POLICY_VERSION`、`audio_rights/training_use` 记录、`setConsent`（授予/撤回 + 时间）、`normalizeConsents`、`hasConsent`、`summarizeConsents`。
- `prototype/state-model.js`：默认 `consents` 与旧状态迁移。
- `prototype/demo.js`：
  - 上传/录音前授权确认与阻止（`ensureAudioRightsConsent`、`consent_blocked`）；
  - 扒谱面板与个人中心的 `training_use` 可选勾选/撤回（`updateConsent`、`consent_changed`）；
  - 扒谱生成/采用事件写入 `trainingConsentGranted` 与 `policyVersion`；
  - 版权与授权说明折叠面板 `buildPolicyDetails()`。
- `prototype/data-export.js`：本地导出包含 `consents`。
- `docs/theory/03_backend_contract_draft.md`：`consents` 表字段与隐私约定同步。

---

## 5. 上线/商业化前仍需完成

- 由律师审阅用户协议、版权声明、隐私政策与同意文案（按实际运营地区）。
- 建立侵权通知-删除渠道与内部处理流程；接口/邮箱与响应时限。
- 若真正启用云端训练数据收集：后端实现 `consents` 持久化、撤回联动删除、数据集 manifest、访问审计、加密与保留期策略；前端/服务端做端到端合规测试。
- 若使用服务端扒谱模型：按“临时上传、立即删除、不写入日志、不用于训练（除非另有单独同意）”实现，并保留本地 DSP 回退。
