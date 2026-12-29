# Parts of others

| Part | Licence | Where |
|---|---|---|
| [Node.js](https://nodejs.org) | MIT and others, see `runtime/LICENSE` | `runtime/node.exe`, fetched by `install.ps1` |
| [sherpa-onnx](https://github.com/k2-fsa/sherpa-onnx) with ONNX Runtime | Apache 2.0, MIT | `voice/engine`, only with `-Voice` |
| Nemotron 3.5 ASR streaming (NVIDIA), English and Hindi listening | OpenMDW 1.1 | `voice/hear`, only with `-Voice` |
| Zipformer Bangla (Alpha Cephei), Bangla listening | Apache 2.0 | `voice/hear-bn`, only with `-Voice` |
| Supertonic 3 (Supertone), English and Hindi voice | OpenRAIL-M, with rules for its use | `voice/speak`, only with `-Voice` |
| Coqui Bangla voice (mobassir94), recordings by IIT Madras | Apache 2.0 | `voice/speak-bn`, only with `-Voice` |

Ollama and the models are not part of this project. Each model has its own licence.
