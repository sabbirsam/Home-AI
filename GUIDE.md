# Home AI: full guide

Home AI turns one laptop into an AI server for your home. Phones, other laptops, Speakle and VS Code use it over the same Wi-Fi. You need no commands.

---

## 1. Start
1. Double-click **Home AI.exe**.
2. The website opens by itself: http://localhost:8787
3. The first time it asks two things:
   - **May phones and other laptops use it?** Yes, then say yes to Windows. If Windows calls your Wi-Fi "Public", a window asks if it is your own. Type `yes`.
   - **Start with Windows?** As you like.
4. Make your account: a name and a password. The first account is the **owner** and can do everything. It can only be made on this laptop.

**The icon beside the clock** (perhaps behind the small arrow) has a menu:

| Menu | What it does |
|---|---|
| Open Home AI | Opens the website |
| Copy the address for phones | For example `http://192.168.0.50:8787` |
| Let phones and other laptops in | Asks Windows once for permission |
| Start with Windows | On or off |
| Stop / Start | Stops or starts the AI |
| Quit | Stops everything |

If Windows asks whether **Node.js** may use the network, press **Allow** for private networks. That is Home AI.

Windows may say "Windows protected your PC", because the program is not signed. Press **More info**, then **Run anyway**.

---

## 2. Models

**Ollama and OpenRouter are separate.** Use only one, or both. Each has its own switch under **Providers**. Ollama needs no key. OpenRouter is off until you enter its key.

### Ollama: models on this laptop, private
1. Install Ollama from https://ollama.com/download
2. On the website: **Settings, Ollama, Choose folder**. The folder window of Windows opens. Choose the folder of your models, for example `K:\HomeAI-models`. This works only on this laptop. A folder that has models already is used at once.
3. **Models, Add a model**: the newest models of ollama.com stand there by themselves, with size, day and whether they fit this laptop. Search, or choose “Writing code”, “Uses tools” or “Sees pictures”. One press on **Download** gets it. You see how far it is. If it stops, start it again and it goes on.
   - **Get it** is there when Home AI cannot download it (no space, Ollama too old, Ollama off), or when you want your browser to do it. It shows the link of each big file, the exact name the file needs, and the folder it belongs in. Then press **Finish**.
   - **Makes pictures or video**: Ollama cannot do that on Windows. These models need another free program, ComfyUI. The window shows the links, names and folders. They do not appear in the chat of Home AI.

| Your graphics card | Good model | Size |
|---|---|---|
| 6 GB | `qwen3:4b-instruct` | 2.5 GB |
| **8 GB** | **`qwen3.5:9b`** | 6.6 GB |
| 12 GB | `gemma4:12b` | 8 GB |
| 16 GB | `gpt-oss:20b` | 14 GB |

All models: https://ollama.com/library

Home AI starts its own Ollama, only for itself. If you also run Ollama for something else, both need memory.

### OpenRouter: models on the internet
Nothing is downloaded.
1. Make a key at https://openrouter.ai/keys. Give it a credit limit of 0 there if you want only free models.
2. **Providers, OpenRouter, Enter key.** It is tested and saved encrypted.
3. **Models, On the internet:** switch on the models you want. Good free ones: `google/gemma-4-31b-it:free` and `openrouter/free`.

Free use is about 50 requests a day for your whole OpenRouter account. **Only free models** is on, so nothing can cost money.

### Your own model names
**Models, New name**: give a model your own name, such as `home-chat`, choose the provider and the model, and write instructions if you like. Later you can put a better model behind the same name. No app has to change.

---

## 3. Keys
1. **Keys, New key.** Give it a name, for example "Speakle".
2. Choose what it may use: all models, one provider, or only models you choose. Limits and an end date are optional.
3. Press **Copy both**. You see the key only this once.

Make one key for each app. Then you can pause, change, limit or delete one without the others. A change works at once.

---

## 4. Connect

### Speakle
1. AI page, **Add an AI**, **AI on another PC or server**.
2. Paste what you copied. Speakle checks the key by itself and shows all models.
3. Choose a model, then **Everything**.
4. To use only this AI: on the AI page switch off Claude and all others.

**What to expect:** tested on 29 December 2026 with `qwen3:4b-instruct` and only this AI on: talk, files, reminders, web search, open windows and small web pages worked, 2 to 12 seconds each. Good Bangla and big coding tasks did not. `qwen3.5:2b` sometimes says “done” without doing it, so do not use it for work. Gmail, Slack and other connectors of your Claude account work only with Claude.

In **Settings**, a memory window of 8,192 is quick for Speakle, 16,384 lets it keep more.

### Phone, tablet or another laptop
Same Wi-Fi. Open the address, or scan the code on the page **Connect**. Sign in once: the phone stays connected until you sign out. On **Home** you see all models with their provider. **Chat** talks to one, **Make a key** makes a key for it. "Add to Home Screen" gives you an icon.

### VS Code with Claude Code
Page **Connect**, box "VS Code with Claude Code": copy the text into `.claude/settings.local.json` of **one** project, and put your key in. Without that file Claude works as before. Small models are weak at big coding tasks.

### Other apps
Choose "OpenAI compatible". URL: `http://ADDRESS:8787/v1`, your key, and a model name from the page Connect.

---

## 5. Other people
- They open the address and press **Create one**. You approve them under **Users**. Or send an **invitation**: it works once, for three days.
- **Users:** block, unblock, limits, new password, delete.
- **All keys:** every key, who made it, how much it used. Block or limit it.
- **All usage:** requests and tokens by user, key, model and provider, also as a CSV file.
- Users see only their own keys and numbers. Nobody sees what others wrote, not even you: it is not kept.

**Limits** count for all keys of a user together, and each key can have its own. The stricter one counts. An answer that already runs is finished, so a token limit can be passed by one answer.

---

## 6. Drives: the files of this laptop from your phone
1. **Settings, Drives of this laptop:** switch it on, choose **Read** or **Read and write**, and what each drive and pen drives may do. Save with your password.
2. On the phone: **Drives**. Enter your password once. It stays open on that device until you sign out.

| Right | What you can do |
|---|---|
| Off | Nothing |
| Read | Open, search, watch, download. Folders come as a zip |
| Read and write | Also upload, copy, rename, make folders |

- Only the owner can do this. Never other users, and never with a key.
- Nothing can be deleted or overwritten from another device. A name that is taken gets a number.
- A pen drive appears by itself. Some folders of Windows stay closed, because Windows does not allow them.
- Every download, upload and change stands in **History**.

## 7. Devices: who is connected
Page **Devices**, for the owner:
- Every device that used Home AI: name, address, when, how many AI requests, tokens, website and drive use, and which user or key.
- **Block:** it is out at once. **Rights:** give it a name, and switch website, AI and drives on or off, or drives to only read.
- **New devices wait until I allow them:** then nobody new gets in without you.
- **Look for devices** shows who else is in your Wi-Fi. Home AI cannot throw anybody out of the Wi-Fi, only your router can.

Lost phone: **My account**, sign that device out, block it under Devices, and delete its keys.

## 8. Move it to the second laptop
1. Here: icon beside the clock, **Quit**.
2. Copy the whole folder `home-ai`, for example to `C:\HomeAI`. Copy the model folder too, or download the model there again.
3. There: install Ollama. Nothing else, Node.js is already inside.
4. Double-click **Home AI.exe** and say yes to both questions.
5. **Settings:** choose the model folder there.
6. **Providers:** enter the OpenRouter key again. It was locked for the old laptop.
7. In Speakle: put in the new URL with the same key.

Accounts, keys and usage come along in the folder `data`. To begin fresh, do not copy `data`.

Good for a server laptop: keep it plugged in, set Windows not to sleep, and give it a fixed address in your router ("DHCP reservation"). Otherwise the address can change.

Later, to a real server: see `server-plan/plan2-server.md`.

---

## 9. If something does not work

| What you see | What to do |
|---|---|
| Phone cannot open the page | Same Wi-Fi, not the guest Wi-Fi? Menu: **Let phones and other laptops in**. In the router, "AP isolation" must be off |
| It worked yesterday | The address changed. Menu: **Copy the address for phones** |
| "Ollama is not installed yet" | Install it, or **Settings, Choose program** |
| "The model folder cannot be opened" | Is the drive connected? |
| Very slow | Take a smaller model, or a smaller memory window under **Settings** |
| It forgets the beginning | A bigger memory window, 16,384 or more |
| "This model is too big" | Take a smaller one |
| "The free limit is used up" | Wait until tomorrow, or use a model at home |
| I forgot my password | Ask the owner. The owner: open a command window in this folder, `home-ai.cmd owner reset` |
| Something else | `home-ai.cmd doctor` shows what is missing. Errors are in `logs` |

---

## 10. Safety
- It uses plain http in your Wi-Fi. Use a password that you use nowhere else.
- Never open port 8787 in your router to the internet.
- Models marked **Home, private** stay on this laptop. Models marked **Internet** send the text to OpenRouter.
- Passwords and keys are saved only as a code that cannot be turned back. The folder `data` still belongs only to you.
- A copy of the data is made each day in `backups`, the last seven stay.

## 11. Folders

| Folder | What is in it |
|---|---|
| `Home AI.exe` | Start this |
| `runtime` | Node.js, which runs it |
| `src`, `web`, `tray` | The program, the website, the icon beside the clock |
| `data` | Accounts, keys, limits, usage, encrypted provider keys |
| `backups`, `logs` | Daily copies, and errors only |
| `models\ollama` | Models, when you choose no other folder |
