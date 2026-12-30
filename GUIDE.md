# Home AI: full guide

Home AI turns one laptop into an AI server for your home. Phones, other laptops, Speakle and VS Code use it over the same Wi-Fi. You need no commands.

---

## 1. Start
1. Double-click **Home AI.exe**.
2. The website opens by itself: http://localhost:8787
3. The first time it asks two things:
   - **May phones and other laptops use it?** Yes, then say yes to Windows. If Windows calls your Wi-Fi "Public", the question says so: Yes only if it is your own network. It does not ask when they can come in already.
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
| Port | Switch to another port, or force close the program that uses the port |
| Restart | Ends everything and starts it again |
| Quit | Stops everything, also when something hangs. Press it again to not wait |

**When another program uses port 8787**, a window opens and names that program. Choose one:
- **Force close it**: that program ends at once, and Home AI starts on the same port. What was not saved there is lost. Parts of Windows cannot be closed this way.
- **Switch to this port**: both programs run. Home AI keeps the new port, also after a restart. Phones, apps and API keys then need the new address, and Windows asks once more to let phones in.

If Windows asks whether **Node.js** may use the network, press **Allow** for private networks. That is Home AI. Windows asks this only once for each folder, so it is fine when the question does not come: Home AI looks by itself whether others can come in. **(closed now)** in the menu means they cannot.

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
| **8 GB** | **`mimo-v2.6:9b`** for code, `qwen3.5:9b` for everything | 6.6 GB |
| 12 GB | `gemma4:12b` | 8 GB |
| 16 GB | `gpt-oss:20b` | 14 GB |

All models: https://ollama.com/library

Home AI starts its own Ollama, only for itself. If you also run Ollama for something else, both need memory.

### OpenRouter: models on the internet
Nothing is downloaded.
1. Make a key at https://openrouter.ai/keys. Give it a credit limit of 0 there if you want only free models.
2. **Providers, OpenRouter, Enter key.** It is tested and saved encrypted.
3. **Models, On the internet:** switch on the models you want. Good free ones: `google/gemma-4-31b-it:free` and `openrouter/free`.

**Switch on all free models** turns on every free one at once.

**When a model on the internet cannot answer** (Models, last card): Home AI goes on with another one by itself. It is on from the start. You choose the order, or leave it: first the other models on the internet, then those at home. The chat says who answered; apps see it in the header `x-home-ai-model`. A question to a model at home never goes to the internet this way.
- One model is busy: the next one answers.
- The free questions of the day are used up: they count for all free models of your OpenRouter account together. So another free model does not help, and a model at home or another provider goes on.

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
- Users see only their own keys and numbers. The website shows nobody the chats of others, also not to you. They are kept on this laptop, in the folder `data`, and are not encrypted there. What apps send with a key is not kept.

**Limits** count for all keys of a user together, and each key can have its own. The stricter one counts. An answer that already runs is finished, so a token limit can be passed by one answer.

---

## 6. Drives: the files of this laptop, for you and for users you choose
1. **Settings, Drives of this laptop:** switch it on, choose what is allowed at most, and what each drive and pen drives may do. Save with your password.
2. **Drives:** enter your password once on each device. Then: search in all folders, preview pictures, videos that play at once, a music player that goes on while you look further, a look into zip, Word, Excel, PDF and text files.
3. **Users, Drives:** give a user single folders (safest) or whole drives. Without that a user sees no drives at all.

| Right | What it allows |
|---|---|
| No access | Nothing |
| Only look | Open, see and play. No download |
| Look and download | Also download and copy. Folders come as a zip |
| Read and write | Also upload, copy, rename, new folders |
| Everything, also delete | Also move and delete |

- What counts is always the smallest of: your settings, the right of the user, the right of the device.
- Deleted things go into a **bin** on the same drive (hidden folder `$HomeAI.Bin`), can be put back, and go for good after 30 days. Folders of Windows and Home AI itself cannot be moved or deleted.
- "Only look" is no lock: what a browser shows can always be saved by somebody who knows how.
- Every download, upload and change stands in **History**.

### One drive for one person, another for somebody else

Open **Drive rights** (for the owner). Every user has a card with all drives. Choose for example "Look and download" at drive E for Ann, and "Read and write" at drive G for Ben. Ann then sees only E and Ben only G; all others see neither. Nobody ever gets more than **Settings, Drives of this laptop** allows. "Only a folder" gives a single folder in place of a whole drive. A right belongs to the letter of the drive.

You as the owner see all drives. To see what Ann sees, sign in with the account of Ann.

## 6b. Chat, for every user
- Every user has it, with all models they may use. Chats lie on this laptop, so phone and PC show the same ones. Each gets a title by itself. The three dots: pin, rename, project, archive, delete.
- **+** adds photos and files, a folder or file of the laptop to work on directly, a skill, connectors, and web search. For all of that choose a model with "uses tools".
- Before it changes a file or sends something it asks. "Yes, always in this chat" or the switch "Ask before changes" ends that. Deleting and paying with a connector is always asked. A changed file can be taken back with one press.
- Microphone: one question by voice. Wave: talking back and forth. English, Bangla and Hindi are heard and spoken on this laptop, without the internet. Browsers give the microphone only on the laptop itself or with https; on a phone use the microphone key of the keyboard.

## 6c. Plugins: Slack, Hostinger, Gmail and any MCP
- **Plugins, Connect a service.** Hostinger, Ahrefs, Semrush, Notion, Linear, Jira, Canva and Stripe: press Connect and sign in on their page. Slack, Gmail and Google Calendar want your own small app once; the window shows each step. GitHub wants a token.
- **Add, Add a connector:** any other MCP server, by address, setup text or command.
- **Skills:** write one, upload a zip or SKILL.md, take one from GitHub, or make one with the AI.
- Each user has own connectors. The owner can share one: three dots, Tools and rights, "For all users". They then work in your account.
- **Speakle:** Keys, Change, "May use my connectors". Speakle then takes them over by itself.

## 6e. Strict mode, start model, back to default

- **Start model:** Models, “Start model”. Choose it and press “Use for everybody”. “Also for those who chose another” forgets the own choices once.
- **Strict mode:** Status, “Strict mode”. Take the tick away from everything that should stay open. Programs with a window are only asked to close. The services of Windows can only be stopped on the laptop itself, because Windows asks there. After each start of Home AI the ticked programs are closed once more, one minute later. “Switch off” brings power and services back.
- **Back to default:** beside “Save” under Settings, Models and Status, and “Everything back to default” at the top of Settings. The model folder has its own button, so you do not lose your models by accident.

## 6f. Only the AI, or only the drives
**Settings, “What Home AI is used for”**. It comes with both.
- **Only the drives:** a private drive for your home. Chat, models, keys, plugins and usage are gone for everybody, apps with a key get no answer, and Ollama does not run. Then:
  1. In **Drives of this laptop**, switch on “Access to the drives” and save.
  2. Under **Drive rights**, choose who sees which drive. Users see only what you give them.
  Ollama and all models stay stopped, also after a restart. **Status** shows it.
- **Only the AI:** all drives are closed for everybody, also for you and for the AI in the chat.
- Nothing is deleted. Chats, keys, models and drive rights are there again when you change it back.

## 6d. Status: how the laptop is doing
- **Status** shows memory, processor, graphics card, temperature and the loaded model, and says in plain words what is wrong.
- **Use of the graphics card:** "By itself" is right for almost everybody. "Force NVIDIA (CUDA)" puts the whole model on the card or fails. "Vulkan" is not a card but a common way to reach a card of any maker: for AMD and Intel, and when the NVIDIA way does not work. No switch replaces a missing driver.
- **Stop the model now** (card “Model in memory”) frees the memory and the graphics card. The next question loads the model again. To keep the AI stopped, use “Only the drives” (6f).
- **Test the speed** asks a real question. 20 or more written tokens a second feel quick, under 8 very slow.
- **From another device:** Keys, Change, "This laptop": *may see* or *may see and repair*. Then `GET /v1/status` answers there. See `docs/API.md`.

## 7. Devices: who is connected
Page **Devices**, for the owner:
- Every device that used Home AI: name, address, when, how many AI requests, tokens, website and drive use, and which user or key.
- **Block:** it is out at once. **Rights:** give it a name, and switch website, AI and drives on or off, or drives to only read.
- **New devices wait until I allow them:** then nobody new gets in without you.
- **Look for devices** shows who else is in your Wi-Fi. Home AI cannot throw anybody out of the Wi-Fi, only your router can.

Lost phone: **My account**, sign that device out, block it under Devices, and delete its keys.

## 8. Move it to the second laptop
1. Here: icon beside the clock, **Quit**.
2. Copy three folders:
   - `home-ai` (1.1 GB, with the voice), for example to `C:\HomeAI`
   - `Ollama` (2.3 GB, the program), for example to `C:\Ollama` or `D:\Ollama`
   - `ollama-models` (the models), to any drive with room
3. Nothing has to be installed. Only a fitting driver of the graphics card should be there (older NVIDIA cards: see chapter 9).
4. Double-click **Home AI.exe** and say yes to both questions.
5. **Settings, Ollama:** choose the model folder there. The program is found by itself when its folder is called `Ollama` and lies directly on a drive; else press Choose program.
6. **Providers:** enter the OpenRouter key again. It was locked for the old laptop. The same goes for connectors: under **Plugins** sign in again.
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
| Every answer takes very long | Page **Home** says why. Mostly the graphics card is not used: install the NVIDIA driver that Home names (older cards need 582, not the newest), restart, plug in the charger. `home-ai.cmd doctor` shows the card and its driver |
| "The model folder cannot be opened" | Is the drive connected? |
| Very slow | Take a smaller model, or a smaller memory window under **Settings** |
| It forgets the beginning | A bigger memory window, 16,384 or more |
| "This model is too big" | Take a smaller one |
| "The free limit is used up" | Wait until tomorrow, or use a model at home |
| I forgot my password | Ask the owner. The owner: open a command window in this folder, `home-ai.cmd owner reset` |
| Something else | `home-ai.cmd doctor` shows what is missing. Errors are in `logs` |

---

### An older NVIDIA card is not used (MX150, GTX 9xx, GTX 10xx)

NVIDIA ended these cards with driver 590. The newest driver does not work for them. Get the newest one that begins with **582** from nvidia.com/drivers (for the MX150: GeForce, GeForce MX100 Series (Notebooks), MX150), choose “Custom” and “Clean installation”, and restart. The MX150 has 2 GB, so only small models get faster.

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
