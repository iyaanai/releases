# First-time setup

The setup opens by itself the first time IyaanAI starts. **Skip for now** keeps your place, and **Settings > Advanced > Setup** opens it again at any time. Nothing downloads without your yes.

## 1. Choose how IyaanAI thinks
- **Local (recommended):** a model runs on your PC through Ollama, and nothing leaves your PC.
  1. Install Ollama from [ollama.com](https://ollama.com) and start it.
  2. IyaanAI shows your hardware and the model sizes that fit.
  3. Under **Models to download**, press **Download** next to a model and agree to its size. `bge-m3` (about 1.2 GB) is needed for memory recall. A chat model is needed too: `qwen3.5:9b` (about 6.6 GB), the one IyaanAI 1.0 was tested with; see [models.md](models.md).
- **Online:** OpenAI, Google Gemini or Claude, with your own API key. Add the key in **Settings > AI models > API keys** and set a **Cloud budget** there, then switch to Online: requests cost money on your account. IyaanAI asks before it leaves Local mode. OpenAI and Claude haven't been checked with a real account yet; see [models.md](models.md).

## 2. Test your microphone
- Voice is optional; text chat works without it.
- Voice comes as a separate voice pack of about 5 GB. Press **Download the voice pack**, agree to the size, and wait while it downloads and checks every part. You can stop it and go on later.
- Then hold **Ctrl+M** (push-to-talk) and speak in Bangla or English. Your words appear when you let go.

## 3. Choose folders
IyaanAI can use only the folders you allow here. Documents, Desktop and Downloads are offered with one click. Windows' own folders and IyaanAI's data are always blocked.

## 4. Language and theme
Choose Bangla or English, and a colour theme. You can change both later in Settings.

## After setup: turn on what you need
Every PC tool is **off** until you turn it on in the **Permission Center**: files, apps, the browser, screenshots and code. Even when a tool is on, anything that changes or deletes files, runs code or sends something off your PC waits for your approval in an **Action Preview**. Deny is the default, and no answer within two minutes means no.
