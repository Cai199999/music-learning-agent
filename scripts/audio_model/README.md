# Basic Pitch ONNX 模型文件

本目录包含 `basic-pitch` 0.4.0 的 ICASSP 2022 NMP 模型（`nmp.onnx`），用于本机只读复音音符识别。

- 来源：Spotify `basic-pitch` 0.4.0（PyPI wheel），`basic_pitch/saved_models/icassp_2022/nmp.onnx`
- 许可：Apache License 2.0（见 `LICENSE-APACHE-2.0.txt` 与 `NOTICE.txt`）
- 用途：由 `scripts/audio_model_worker.py` 在内存中加载，仅输出只读音符事件；不训练、不微调、不生成音频
- 推理实现：`scripts/audio_model_worker.py` 参考 basic-pitch 0.4.0 的音频分窗与音符后处理逻辑，用 numpy + onnxruntime 重写（避免引入 TensorFlow）
- 依赖安装见 `scripts/requirements-audio-model.txt`；未安装依赖或文件缺失时服务健康检查报告不可用，前端自动回退本地 DSP
