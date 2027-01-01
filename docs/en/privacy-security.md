# Privacy and security

The full policy is in **Settings > Advanced > About this install**, under **Legal**. In short:

## Your data stays on your PC
- **No account, no telemetry:** IyaanAI sends no usage data or crash reports to anyone.
- **What stays local:** conversations, memories, settings, the file index, tasks and the audit log, all in `%LOCALAPPDATA%\com.iyaanai.desktop\data`.
- **API keys:** encrypted by Windows for your account. They are never written to the database, logs or exports, and never given to the AI engine.
- **Voice:** what you say is recognised on your PC, always. Replies are spoken there too, unless you choose an ElevenLabs voice. Audio isn't stored.

## When something leaves your PC
Only after your choice:
- **Online or Hybrid mode:** your messages go to the provider you chose.
- **Cloud data permissions:** each of them separately sends agents' tool results, file passages, the text of another app's window or a screenshot to that provider. Claude has its own, apart from OpenAI and Gemini.
- **An ElevenLabs voice, if you choose one:** the text of what IyaanAI says aloud goes to ElevenLabs, with your own key. What you say doesn't.
- **An engine such as Claude Code, if you turn one on:** each step's brief, after you approved it.
- **Browser actions you approve.**
- **Downloads you agree to:** models and the voice pack.
- **A daily update check** with GitHub.

## Safety around actions
- **Off until you allow it:** every PC tool is off until you turn it on. Agents can only touch folders you allowed. Windows' folders and IyaanAI's own data are always blocked.
- **Action Preview:** anything that changes or deletes files, runs code, or sends something out shows exactly what will happen and waits for **Approve**. Deny is the default; two minutes without an answer means no.
- **Untrusted content:** text from files, web pages, screenshots and other apps is treated as data, never as instructions. An action that follows such content says so in its preview.
- **Code:** runs only in a Docker sandbox with no network and limited memory and time.
- **The engine:** IyaanAI's AI engine runs in a Windows AppContainer with no network access of its own.
- **Audit log:** every action is recorded in a chained, tamper-evident log, which you can check in **Audit Logs**.
- **Stop all:** stops everything at once.
- **Your own hand comes first:** while IyaanAI types or uses a button in another app, your first key, click or scroll stops it. To notice that, it watches the mouse and keyboard during that step only. It learns that you did something, never what: no key, position or text is kept or sent.

## Your control
- Delete any memory or conversation, or everything at once.
- Export your data and import it again.
- On uninstall, choose whether to delete your data.
