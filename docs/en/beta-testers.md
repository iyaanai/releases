# IyaanAI 1.0 closed beta: for testers

Thank you for testing IyaanAI. This beta goes to 5–10 invited people. It sends nothing about you anywhere: no telemetry, no crash reports. You tell us what happened, with a support file you read first.

## Before you install
- **Windows 11, 64-bit.** Windows 10 isn't supported.
- **What it was tested on:** an NVIDIA graphics card with 16 GB of video memory, 32 GB of RAM and a recent 16-core processor. Other PCs may work, but they haven't been measured yet. Without a suitable graphics card, typed chat takes 12–22 seconds per reply and voice conversation is too slow to use.
- **[Ollama](https://ollama.com)**, installed and running. The beta was tested with Ollama 0.40.14.
- **Disk space:** about 200 MB for IyaanAI, 7.7 GB for the two models it offers (below) and 5 GB for voice.

## Install
1. From the newest version on the [releases page](https://github.com/iyaanai/releases/releases), download `IyaanAI_<version>_x64-setup.exe` and `SHA256SUMS.txt`.
2. Check the installer in PowerShell, in the folder you saved it to:
   ```powershell
   (Get-FileHash .\IyaanAI_<version>_x64-setup.exe -Algorithm SHA256).Hash.ToLower()
   ```
   It must equal the line in `SHA256SUMS.txt`. If it doesn't, don't run it, and tell us.
3. **The installer isn't code-signed in this beta.** Windows SmartScreen will say "Windows protected your PC" and name an unknown publisher. Only after the hash matched: press **More info**, then **Run anyway**.
4. **Smart App Control:** if it is **On** (Windows Security > App & browser control), Windows blocks unsigned programs and the beta won't run. Don't turn Smart App Control off for this beta: Windows can't turn it back on without a reinstall. Tell us instead.
5. The installer needs no administrator rights and installs into your own profile.

## First start
The setup checks your PC and Ollama. In it, or later in the **Model Center**, download:
- **qwen3.5:9b** (about 6.6 GB), the chat model this beta was tested with. It also answers in voice and reads your screen and scans.
- **bge-m3** (about 1.2 GB), for memory recall.

Each download starts only after you agree to its name and size. Voice is a separate download (about 5 GB) in the AI Assistant's voice settings. **It can't be downloaded yet:** the licences of its parts are still being checked. Until then, type.

## Cloud models (optional)
IyaanAI starts in **Local** mode: everything runs on your PC through Ollama. If you have your own OpenAI, Gemini or Claude API key, you can enter it in **Settings > AI models > API keys** (it is kept in Windows-protected storage) and choose **Online** or **Hybrid** mode. IyaanAI asks before leaving Local mode. Set a budget cap first: cloud requests cost money on your account. OpenAI and Claude haven't been checked with a real account yet, so tell us what happens.

## What is off in this beta
- **Voice,** until its download is out (see above).
- Talking over IyaanAI while it speaks, and the "Hey Iyaan" wake word. See [Known issues](../../KNOWN-ISSUES.md).

## Updates
IyaanAI looks for a newer beta once a day and tells you in **Settings > Advanced > Updates**. Nothing installs until you press **Install and restart**. Turn **Get beta versions** on there: otherwise you only get stable versions once the first one is installed.

## What to try
Use it for your own everyday things, in Bangla and in English:
1. **Voice** (once its download is out): hold the microphone button or press Ctrl+M, speak, and listen. Have a conversation of several turns.
2. **Memory:** tell it something about yourself, then ask about it in a new conversation. Ask it to forget it.
3. **Your PC:** allow a folder in the Permission Center, then ask it to find, read or organise files there. Every risky action asks you first in the Action Preview.
4. **Agents:** ask for a job, such as "open YouTube and play a song". It proposes a task, which starts only when you say yes. Tasks proposed from chat are marked **Beta**: the model sometimes answers a job as a question; then start it from the Task Center (Ctrl+N).
5. **Files & Projects, routines and reminders, the Model Center, the System Monitor.**

## Telling us what happened
1. Open **Settings > Advanced > About this install** and press **Create support file**. It is saved in `Documents\IyaanAI`.
2. Open it and read it. It holds versions, settings that say nothing personal, service states and recent log lines; your user name and home folder are replaced. Remove anything you don't want to share.
3. Send it to the person who invited you, with what you did, what you expected and what happened instead. A screenshot helps.

## Your data
Everything stays on your PC, in `%LOCALAPPDATA%\com.iyaanai.desktop\data`. **Settings > Privacy > Export and import** saves a copy. Uninstalling keeps your data unless you tick **Delete the application data**.
