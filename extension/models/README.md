# Tier 2 model assets

Phase 4 of the build (see `docs/architecture.md`) wires up a quantized
`all-MiniLM-L6-v2` sentence-embedding model that runs locally in the
extension via ONNX Runtime Web. Until those assets are present, Tier 2
returns `{ available: false }` and the detection engine falls through to
Tier 1 + Tier 3 only.

Drop these files here when ready:

- `ort.min.js` — ONNX Runtime Web (https://github.com/microsoft/onnxruntime/releases)
- `minilm-l6-v2.onnx` — quantized sentence-transformers model
- `tokenizer.json` — HuggingFace fast tokenizer for MiniLM

All assets ship bundled with the extension. No external network calls are
made for inference - this is a hard requirement for enterprise deployment.
