# Home AI

One laptop runs the AI. Every device on the same Wi-Fi uses it: phones and laptops on the website, Speakle, VS Code and other apps with a key.

## Start on this laptop
1. Double-click **Start Home AI.cmd**. The website opens: http://localhost:8787
2. Make your account. The first one is the **owner**. This works only on this laptop itself.
3. **Settings, Ollama:** choose the folder where your models lie, for example `K:\HomeAI-models`.
4. **Providers, OpenRouter:** enter your key from https://openrouter.ai/keys
5. So that phones can reach it: double-click **Setup (first time).cmd** once and say yes to Windows.

## Move it to the second laptop
1. Here: **Stop Home AI.cmd**.
2. Copy the whole folder `home-ai` to the second laptop, for example to `C:\HomeAI`. Copy the model folder too, or download the models there again.
3. There, install Ollama from https://ollama.com/download . Nothing else is needed: Node.js is already in `runtime`.
4. Double-click **Setup (first time).cmd**, then **Start Home AI.cmd**.
5. Settings: choose the model folder. Providers: enter the OpenRouter key again, because it is encrypted for the old laptop.
6. Accounts, keys and usage come along in `data`. Only the address changes: in Speakle put in the new URL. The keys stay the same.

To begin fresh there, leave out the folder `data`.

## Folders
| Folder | What is in it |
|---|---|
| `runtime` | Node.js, the program that runs everything |
| `src`, `web` | Home AI itself |
| `data` | Accounts, keys, limits, usage, and the encrypted key of OpenRouter |
| `backups` | A copy of the data for each of the last 7 days |
| `logs` | Errors only. Never questions, answers or keys |
| `models\ollama` | The models, when you choose no other folder |

## Commands (in this folder)
`home-ai.cmd status`, `start`, `stop`, `doctor` (shows what is wrong), `backup`, `owner reset` (new password for the owner), `autostart on`, `autostart off`

## Good to know
- Home AI starts its **own** Ollama on port 11470, only for itself. An Ollama that you use for something else is left alone. Both together need the memory twice.
- Only models with **Home, private** stay in your home. **Internet** models send the text to OpenRouter.
- It uses plain http in your Wi-Fi. Use a password that you use nowhere else, and never open port 8787 in your router.
- Tests: `runtime\node.exe --test --test-force-exit test/home.test.js`
