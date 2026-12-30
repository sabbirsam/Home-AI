# Home AI

**Turn one Windows laptop into the AI server of your home.** Run open models with [Ollama](https://ollama.com) on its graphics card, and use them from every phone, laptop and app in your Wi-Fi: in a chat like the ones you know, or with an API key in your own tools.

Your questions stay at home. No cloud account, no subscription, no packages to install.

[![Watch the video: Home AI in action](docs/video.jpg)](https://youtu.be/HwcBu28TYy4)

*Press the picture to watch the video on YouTube.*

![The chat asks before it changes a file](docs/chat.png)

## What it does

**Chat, for everybody in the house**
- All your models in one chat, on every device. Chats are kept on the server, get a title by themselves, and can be searched, pinned and sorted into projects.
- The AI works on real files: add a folder, and it reads, searches and changes files in it. It shows each change and asks first. One press takes a change back.
- Web search, reading of web pages, PDF, Word, Excel and PowerPoint.
- Voice: speak and listen in English, Bangla and Hindi, calculated on the laptop itself (optional part).

**API keys, compatible with OpenAI and Anthropic**
- Works with VS Code extensions, Claude Code, Python, anything that takes a base URL and a key.
- Limits for each key and user: requests and tokens a day or month, single models, an end date.
- If a model on the internet is busy or used up, another one answers. You set the order.

**Models**
- The newest models of ollama.com in a list, with real sizes and whether they fit your graphics card. One press downloads one.
- Optional: [OpenRouter](https://openrouter.ai) and any other OpenAI-style service beside your own models. Off until you enter a key, and only free models unless you say otherwise.

**Plugins**
- Connectors (MCP): Slack, Hostinger, Gmail, GitHub, Notion and any other MCP server, also local ones. Each user has own ones.
- Skills: write one, upload a zip, take one from GitHub, or let the AI make one.
- Home AI is an MCP server itself, so other apps can use the connectors you signed in to once.

**Drives**
- Open the drives of the laptop from your phone: previews, videos, a music player, a look into zip and Office files, search.
- Rights for each user, drive and folder: only look, download, write, or also delete. Deleted things stay in a bin for 30 days.

**Only what you need**
- Use Home AI for the AI and the drives, only for the AI, or only to share drives at home. One choice under Settings, and nothing is deleted when you change it.

**Status**
- Memory, processor, graphics card, temperature, what lies where, a speed test, and plain words when something is wrong.
- Choose how the graphics card is used: by itself, forced NVIDIA, Vulkan (AMD, Intel) or the processor.

| | |
|---|---|
| ![Plugins](docs/plugins.png) | ![Drives](docs/drives.png) |

## What you need

- Windows 10 or 11, 64 bit
- 16 GB memory, and best a graphics card with 6 GB or more. NVIDIA is tested. AMD and Intel go through Ollama and Vulkan and are not tested yet. Without a card it works, but very slowly
- [Ollama](https://ollama.com/download). Not needed when you only share drives
- Room for models: 2.5 to 20 GB each, best on a fast internal drive

| Graphics memory | A good start |
|---|---|
| 6 GB | `qwen3:4b-instruct` |
| 8 GB | `mimo-v2.6:9b` for code, `qwen3.5:9b` for everything |
| 12 GB | `gemma4:12b` |
| 16 GB | `gpt-oss:20b` |

## Install

1. Install Ollama.
2. Download this project (**Code, Download ZIP**) and unpack it, for example to `C:\HomeAI`.
3. Get Node.js into the folder. The script takes one file from nodejs.org and checks its fingerprint:
   ```powershell
   cd C:\HomeAI
   powershell -ExecutionPolicy Bypass -File install.ps1
   ```
   With voice (about 0.8 GB more): add `-Voice`.
4. Double-click **Home AI.exe**. Windows may warn, because it is not signed: **More info, Run anyway**. You can also build it yourself, see below.
5. The browser opens. Make your account: the first one is the owner.
6. **Models, Add a model**: download one, then open **Chat**.

The icon beside the clock starts, stops and quits everything.

## Use it from other devices

1. Right-click the icon beside the clock: **Let phones and other laptops in**, once.
2. **Connect** shows the address and a QR code, for example `http://192.168.0.50:8787`.
3. Others press **Create one**, and you approve them under **Users**. Or send them an invitation.

## Use it in your apps

**Keys, New key** gives you a URL and a key.

```python
from openai import OpenAI
ai = OpenAI(base_url="http://192.168.0.50:8787/v1", api_key="hai_…")
print(ai.chat.completions.create(model="local/qwen3:4b-instruct",
      messages=[{"role": "user", "content": "Hello"}]).choices[0].message.content)
```

Claude Code and other Anthropic-style apps use the same address without `/v1`:

```bash
export ANTHROPIC_BASE_URL=http://192.168.0.50:8787
export ANTHROPIC_AUTH_TOKEN=hai_…
claude --model local/qwen3:4b-instruct
```

Everything about the API, also the status of the laptop from afar: [docs/API.md](docs/API.md).

## Look after it from another device

You do not have to sit at the laptop that runs Home AI.

**In the browser:** open its address, for example `http://192.168.0.50:8787`, sign in as the owner, and open **Status**. You see memory, processor, graphics card, temperature and the loaded model, and what is wrong. You can test the speed and change how the graphics card is used.

**With a key, for scripts and other AIs:**
1. **Keys, Change, This laptop**: *May see how it is doing*, or *May see it and repair settings*. Only keys of the owner can get this.
2. Ask for the status:
   ```bash
   curl -H "Authorization: Bearer hai_…" http://192.168.0.50:8787/v1/status
   ```
3. Look at `faults`: it says in plain words what is wrong. Empty means all is well.

With *repair* a key can also test the speed, choose the graphics mode, change the memory window and start Ollama again. It can never reach files, users or chats this way. All fields: [docs/API.md](docs/API.md).

## How safe is it?

- Made for your **home network**. It speaks plain http there. Do not open port 8787 to the internet; for access from outside use a VPN such as Tailscale, or https in front of it.
- Passwords are stored as slow hashes, keys only as hashes. Keys of services are encrypted for your Windows user.
- The drives are off until you switch them on with your password. Windows folders and the data of Home AI cannot be moved or deleted.
- The AI asks before it changes a file or sends something. What web pages and connectors bring is marked as information, never as an order. That lowers the risk of tricks in such texts, it does not remove it.
- Chats lie unencrypted in the folder `data`. Whoever can open the files of the laptop can read them.
- Web search sends your search words to DuckDuckGo, only when you switch it on. The list of models comes from ollama.com.
- What small models say is often wrong. Check what matters.

Found a hole? Please report it privately under **Security** on GitHub, not as an issue.

## Commands

| Command | What it does |
|---|---|
| `home-ai.cmd start`, `stop`, `status` | Without the icon |
| `home-ai.cmd doctor` | Shows graphics cards, drivers, Ollama, folders |
| `home-ai.cmd backup` | A copy of the data. One is made each day, seven are kept |
| `home-ai.cmd owner reset` | A link for a new password of the owner |
| `home-ai.cmd autostart on`, `off` | Start with Windows |

Everything in detail: [GUIDE.md](GUIDE.md).

## Update

Quit Home AI, unpack the new version over the old folder, start it again. `data`, `voice` and `runtime\node.exe` are not part of the download, so accounts, chats and keys stay.

## Move or copy it to another laptop

Quit Home AI first, on both laptops, then copy the folder. Files of a running Home AI cannot be replaced, and half of the old version would stay. If an older copy still runs from another folder, Home AI tells you and offers to close it.
- **With `data`**: accounts, chats, keys and settings come along. Keys of services (OpenRouter, connectors) are locked to the old laptop, so enter them again. Choose the model folder again under **Settings, Ollama**.
- **Without `data`**: it begins fresh, and the first account made there is the owner.
- **Over an existing Home AI**: leave out `data` and `backups`, or the accounts and keys there are replaced by yours.

## When something is wrong

| You see | Do this |
|---|---|
| Answers are very slow | **Status** says why. Mostly the driver of the graphics card is missing or old |
| An older NVIDIA card (MX150, GTX 9xx, GTX 10xx) is not used | These cards need the newest driver that begins with 582, not the newest of all. NVIDIA ended them with driver 590 |
| "The model could not start on the graphics card" | The model is too big, or another program uses the card |
| The first answer takes minutes | The model is being read from a slow disk. USB 2 needs over 3 minutes for 6 GB |
| "Port 8787 is used by another program" | Choose in that window: force close the program, or switch Home AI to another port. Also in the icon beside the clock, **Port** |
| Phones cannot open it | Icon beside the clock, **Let phones and other laptops in** |
| It does not start, or the network does not work after copying | Double-click **Reset.exe**. First **Reset network and settings**, which keeps users and chats. If that does not help, **Hard reset** starts from the beginning |
| Anything else | **Status, Copy for help**, and open an issue. Look over the text first: it holds the names of your laptop and folders |

## For developers

No dependencies and no build step: Node.js, `node:sqlite` and plain JavaScript modules in the browser.

| Folder | What is in it |
|---|---|
| `src` | The server. `server.js` is the way in, `proxy.js` passes questions on, `agent.js` lets the AI work in steps |
| `web` | The website |
| `src/kit.js` | Made by `tools/kit.mjs` from another project of the author (MCP client, sign-in, PDF and web reader). Do not edit it by hand |
| `tray` | The icon, the folder window and the previews, in C#. `tray\build.cmd` builds them with the compiler that is part of Windows |
| `skills` | Skills that come along |
| `test` | `runtime\node.exe --test --test-force-exit test/*.test.js`. No model and no internet needed |

For a try-out beside your real one: `HOMEAI_DATA`, `HOMEAI_PORT` and `HOMEAI_OLLAMA` set another data folder and other ports.

Ideas and repairs are welcome. Please add a test, and use plain words in the interface.

## Not there yet

- Mac and Linux
- Making pictures and video. Ollama cannot do that on Windows; **Add a model** shows the way with ComfyUI
- https by itself. So browsers give the microphone only on the laptop itself

## Licence

[MIT](LICENSE). Parts of others are listed in [NOTICE.md](NOTICE.md). Changes: [CHANGELOG.md](CHANGELOG.md).

Not connected with Ollama, OpenRouter or the services named here.
# Home-AI
