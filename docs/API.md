# API

Address: `http://<laptop>:8787`. Send the key as `Authorization: Bearer hai_…` (or `x-api-key`). Keys are made on the website under **Keys**.

## Models and answers

| Call | What it does |
|---|---|
| `GET /v1/models` | The models this key may use |
| `POST /v1/chat/completions` | OpenAI style, also `stream`, `tools` and pictures |
| `POST /v1/messages` | Anthropic style |
| `GET /v1/key` | Name, state, limits and what is left today |

Names of models: `local/qwen3:4b-instruct` (at home), `free/google/gemma-4-31b-it:free` (free ones of OpenRouter), or an own name you gave.

When another model had to answer, its name stands in the header `x-home-ai-model`.

Errors are `{"error":{"message":"…","type":"…","code":"…"}}`: 401 unknown key, 403 not allowed, 404 no such model, 429 limit reached (see `retry-after`), 503 the model cannot run now.

The model name `default` (or no name) means the start model: the own choice of the person the key belongs to, else the one the owner set for everybody.

## Status of the laptop

Only for keys of the owner. Switch it on: **Keys, Change, This laptop**.
- *May see how it is doing*: `GET`
- *May see it and repair settings*: also `POST`

```bash
curl -H "Authorization: Bearer $KEY" http://192.168.0.50:8787/v1/status
```

| Field | What it says |
|---|---|
| `faults` | What is wrong, in plain words. Empty: all is well |
| `laptop` | Name, system, processor and its load, memory in bytes |
| `graphics` | `mode` (the switch), `uses` (what Ollama calculates with; `card: false` is the processor), `nvidia` (memory, load, temperature, power), `cards` (all cards and drivers) |
| `models` | Loaded models. `gpu` is how much of each lies on the graphics card, in percent |
| `memory` | Bytes of Home AI, Ollama and the model |
| `disk`, `ollama`, `speed` | Folder and free space, settings, the last speed test |
| `log` | The last lines of Ollama about the graphics card and faults. Never questions |

Measure the speed with a real question (`model` can be left out):

```bash
curl -X POST -H "Authorization: Bearer $KEY" -d '{"model":"qwen3:4b-instruct"}' http://192.168.0.50:8787/v1/status/speed
```

Repair. Ollama starts again after it, so answers that run now break off:

```bash
curl -X POST -H "Authorization: Bearer $KEY" -d '{"graphics":"vulkan","window":16384}' http://192.168.0.50:8787/v1/status
```

| Field | Values |
|---|---|
| `graphics` | `auto`, `nvidia`, `vulkan`, `cpu` |
| `window` | 2048 to 262144 tokens |
| `keep` | `5m`, `30m`, `2h`, `-1` (always) |
| `restart` | `true`: only start Ollama again |

Nothing else can be changed this way: no files, no programs, no users.

## Connectors (MCP)

For a key with **May use my connectors**. `GET /v1/connectors` lists them. Each one is an MCP server (Streamable HTTP) at `/mcp/<id>`, and `/mcp` holds all together. The app has to ask its user before it changes something.

## Is it really my server?

Before an app sends its key over plain http, it can check: `POST /hello` with `{"device":"<the 12 signs after hai_>","nonce":"<at least 16 random signs>"}`. The answer holds `proof`, the HMAC-SHA256 of the nonce with the SHA-256 (hex) of the key.

`GET /health` answers `ok`, without a key.
