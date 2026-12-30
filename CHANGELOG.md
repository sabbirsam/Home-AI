# Changelog

Newest first. Versions follow [Semantic Versioning](https://semver.org).

## Not released yet

### New
- **What Home AI is used for** (Settings): AI and drives, only the AI, or only the drives. The part that is off is closed on the server, its pages are gone, and with only the drives Ollama does not run. It comes with both, and nothing is deleted.
- **When the port is taken**, Home AI names the program that uses it and offers two ways: force close it, or switch Home AI to another port so both run. Both are also in the menu of the icon beside the clock, under **Port**. Without the icon: `home-ai.cmd port 8788`.
- **Reset.exe**, for when Home AI does not work: **Reset network and settings** keeps users, chats, keys and models. **Hard reset** starts from the beginning, also the users, and moves the old data into `backups`.
- **Restart** in the menu of the icon.
- **Stop the model now** (Status): frees the memory and the graphics card until the next question.

### Repaired
- **After signing in the page loaded again and again without end.** The Home page took its own usage numbers for a sign that the owner had switched the AI or the drives off.
- A program that used port 8787 only on this laptop itself was not noticed: Home AI ran, but said it did not start.
- **Two copies of the folder on one laptop:** Home AI took the server of the other folder for its own and could not stop it. Now it names that folder and offers to close it or to use another port. Notes of a running Home AI that came along with a copied folder are ignored.
- **Phones could not come in and nothing said so.** Windows shows its question about Node.js only once for each folder. Home AI now looks by itself whether Windows lets others in, says when it does not (also when Windows calls the network Public), and opens the way after your yes.
- When the server cannot start, the window says why, for example a file that was not copied.
- **Quit** in the menu of the icon always works, also while Home AI starts, hangs or waits for an answer. After 20 seconds it closes everything by force, and a second press does that at once. **Port** is never grey: it interrupts what is going on.

### Better
- No more empty holes between cards on Models, Status, Settings, Providers, Connect and All usage. Each column fills by itself, and the long lists of internet models scroll inside their card.
- The choices for the graphics card say what they mean, for example what Vulkan is.

## 1.3.0, 30 December 2026

### New
- **Drive rights:** one page with every user and every drive. Give drive E to one person and drive G to another. The page shows what each of them really sees, and a change counts at once.
- A single pen drive can be given to a user, not only all of them.

### Better
- Preview pictures kept by a browser are not shown to another account in the same browser.

## 1.2.1, 30 December 2026

### Repaired
- In windows of medium width the chat ran over the right edge, and the texts under Users were squeezed.

## 1.2.0, 29 December 2026

### New
- **Start model for everybody** (Models): the owner chooses the model new chats begin with. Everybody can take another one, and that is remembered for them on all their devices. Apps get it with the model name `default`. Models at home can be hidden from users.
- **Strict mode** (Status): closes the programs you tick, lets some services of Windows rest and runs at full power, so that the laptop works only for Home AI. Can be taken back.
- **Live pages:** Home, Users, Keys, Usage, Devices and History change by themselves. One quiet connection for each page on screen, no asking again and again.
- **Now and lately** (Home, for the owner): who asks which model now, and the last questions, as names and numbers. The words are never kept there.
- **Back to default** for each group of settings, and for everything.

### Better
- **Drives** are new: a colour for each kind of file, filters, three looks, finds appear while it still searches, folders open at once, three previews are made at a time. The viewer has zoom, turn, slide show, full screen and a strip of pictures. Videos have speed, 10 seconds back and forth, a small window, and go on where you stopped.

### Repaired
- The advice for older NVIDIA cards (Maxwell, Pascal, Volta, for example MX150 or GTX 1050) was wrong. NVIDIA ended them with driver 590, so they need the newest 582 driver. The status now says so, and names switched off cards, cards that wait for a restart, and too old drivers.
- “Force NVIDIA” took a part of Ollama that does not know these cards.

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
