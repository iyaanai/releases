# Setting up AI models

## Local models (Ollama)
IyaanAI talks to [Ollama](https://ollama.com) on your PC, at `http://127.0.0.1:11434`. Ollama must be running.

| Job | Model | Size | How to get it |
|---|---|---|---|
| Memory recall | `bge-m3` | about 1.2 GB | **Model Center > Models to download**, or `ollama pull bge-m3` |
| Chat, voice and agents; questions about your screen and scanned documents | `qwen3.5:9b`, the model IyaanAI 1.0 was tested with | about 6.6 GB | **Model Center > Models to download**, or `ollama pull qwen3.5:9b` |

- The Model Center lists every model Ollama has, with its size and speed. **Use for chat** makes one the default. Other models may work, but only `qwen3.5:9b` was measured for the release (`hardware-tiers.md`).
- Without `bge-m3`, chat still works, but only recent messages are remembered; the Memory screen says so.

## Cloud models (optional)
Requests to these cost money on your own account. **How far they were checked:** Gemini with a real key; OpenAI and Claude only against a test server so far. Set a budget before you use one, and tell us what happens.

1. Open **Settings > AI models** and paste your key under **API keys**. A Claude key comes from the Anthropic Console and is paid there; a Claude subscription doesn't cover it. It is stored encrypted by Windows for your account. It is never shown again, and never saved in IyaanAI's database or logs.
2. Choose the provider and a model under **AI provider and model**, then set a daily and a monthly cap under **Cloud budget**. IyaanAI warns at 80% and stops at the cap.
3. Switch the mode to **Online**, or to **Hybrid** (local first, cloud when Ollama is unavailable). IyaanAI asks first.
4. Agents' tool results, passages from your files and screenshots go to the cloud only if you allow each one in **Permission Center > Cloud data**. Claude has its own permissions there.

## Other agents as engines (1.1 preview)
If you already use an agent such as Claude Code, IyaanAI can give it one step of a task it planned. IyaanAI stays the one you talk to.
1. Open **Settings > Advanced > Integrations (MCP servers)** and press, under **Engines**, **Look for engines on this PC**. Nothing starts yet.
2. Press **Check**: the agent starts once, walled in, and lists its tools. Its model is asked nothing.
3. Press **Sign in** if it says you aren't signed in. Its maker's own sign-in opens in a window of its own; finish there, then Check again. IyaanAI never sees your login.
4. Read where it sends work, tick the consent, and turn it on. Choose it for a role, or for one step on the plan card.
5. Before each step, the Action Preview shows the whole brief that will be sent. Its work goes to the agent's own service, on your own account there. Local mode never uses an engine.

## Which mode to choose
- **Local:** private, works offline, and as fast as your hardware allows.
- **Online:** stronger models, with costs you control, and your messages go to that provider.
- **Hybrid:** local, with a cloud fallback you chose.
