# Changelog

Newest first. Versions follow [Semantic Versioning](https://semver.org).

## 1.1.1, 29 December 2026

### Repaired
- When Windows was slow to answer, it was said that there is no graphics card. Now it is asked again, and Home AI does not stand still meanwhile.

## 1.1.0, 29 December 2026

### New
- **Status:** memory, processor, graphics card, temperature, loaded models, a speed test, and what is wrong in plain words.
- **Use of the graphics card** can be chosen: by itself, forced NVIDIA, Vulkan, processor only.
- **Status from another device:** `GET /v1/status` with a key of the owner that may see the laptop, and `POST` to repair settings.
- **Another model goes on** when one on the internet is busy or its limit is used up, in an order you choose. All free models of OpenRouter can be switched on at once.
- `install.ps1` gets Node.js and the voice parts and checks them.
- README, this changelog, a description of the API, and the licence. The README also tells how to look after the laptop from another device, and how to move it.

### Better
- The chat says that a model is being loaded, and for how long.
- When the graphics part of Ollama crashes while loading, it is tried once more, and then explained.
- Ollama is found in a folder `Ollama` on any drive.
- Models that are too big are marked as that, not only as slow.

### Repaired
- The model server kept old talks in up to 8 GB of memory. Now it is 512 MB on laptops with 16 GB.

## 1.0.0, 29 December 2026

The first version.
- Website with accounts, approval and invitations. Keys with limits, compatible with OpenAI and Anthropic. Usage by user, key and model.
- Own Ollama for Home AI, the newest models in a list, OpenRouter and other services.
- Chat with files and folders, web search, projects, skills, connectors (MCP) and voice.
- Drives with rights for each user, previews, player and bin.
- Devices: who is connected, block, limit.
