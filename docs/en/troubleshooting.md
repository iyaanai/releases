# Troubleshooting

Every error in IyaanAI shows what happened and what to do. This page covers the common ones.

## "Local service disconnected"
IyaanAI's window talks to a service on your own PC. If the service stops, the window says so and keeps trying to reconnect. Press **What to check** in that message.
1. Wait a minute. IyaanAI restarts its service by itself after a crash.
2. If it keeps failing, right-click IyaanAI in the system tray, choose **Quit IyaanAI**, then start it again from the Start menu.
3. Still failing? Run the installer again. It repairs the program and keeps your data.

## AI doesn't answer
| What you see | What to do |
|---|---|
| "AI provider unavailable" (`PROVIDER_001`) | Start Ollama. IyaanAI tries once more by itself after a short failure. |
| "Agent engine unavailable" (`ENGINE_001`) | In 1.0.0-beta.1 and beta.2 this happens on PCs without the Microsoft Visual C++ runtime: install 1.0.0-beta.3 or later over it. In a later version, quit IyaanAI from the tray and start it again. |
| "Model not found" (`PROVIDER_003`) | Download the model in the **Model Center**, or choose one you have with **Use for chat**. |
| "Daily budget cap reached" (`BUDGET_001`) | Wait until tomorrow, or raise the cap in **Settings > AI models > Cloud budget**. |
| Answers forget older facts | Memory recall needs `bge-m3`; download it in the **Model Center**. Check that memory is on in **Memory & Skills**. |

## Voice
| What you see | What to do |
|---|---|
| No microphone (`VOICE_001`) | Plug in a microphone, then choose it in the AI Assistant's voice settings. Windows must allow apps to use the microphone (**Windows Settings > Privacy & security > Microphone**). |
| Voice not installed | Download the voice pack in the voice settings (about 5 GB), or install it from a file. |
| The download stopped (`VOICE_012`) | Press **Download** again. It goes on from where it stopped. |
| "Not enough disk space" (`VOICE_009`) | The download needs about 10 GB free for a moment, and 5 GB after. |

## Actions and agents
| What you see | What to do |
|---|---|
| "This tool is turned off" (`PERM_006`) | Turn the tool on in the **Permission Center**. |
| "Path outside allowed folders" (`TOOL_004`) | Allow the folder in the **Permission Center**, or choose one already allowed. |
| "Action denied" or "Approval timed out" (`APPROVAL_001`, `APPROVAL_002`) | The action didn't happen. Ask again and approve within two minutes. |
| "Couldn't read the list of installed apps" (`TOOL_019`) | Windows was slow to answer. Try again in a moment. |
| "You have control of the PC" (`TOOL_025`) | You pressed **Take over**, or used the mouse or keyboard while IyaanAI worked in another app. Check the app, then press **Give back** in **PC Control**. |
| "IyaanAI couldn't see whether you took over" (`INPUT_003`) | A window that runs as administrator was in front. Click another window, then ask again. |
| Code doesn't run (`SANDBOX_003`) | Running code needs Docker Desktop, started. Without it, nothing runs. |

## IyaanAI doesn't open
The first start after an install or an update can take up to about 40 seconds. If there is no window after two minutes, end **IyaanAI** in Task Manager and start it again from the Start menu. Your data is safe.

## Updates
- "Couldn't check for updates" (`UPDATE_001`): IyaanAI tries again tomorrow, or press **Check now**.
- "A task is still running" (`UPDATE_003`): install after it ends, or stop it in the **Task Center**.

## Asking for help
1. Open **Settings > Advanced > About this install** and press **Create support file**.
2. The file is saved in `Documents\IyaanAI`. It holds versions, settings that say nothing personal, the services' states and the end of the service's log. It never holds conversations, memories, file contents, folders or keys.
3. Read it, then send it with your question.

The service's full log is `%LOCALAPPDATA%\com.iyaanai.desktop\data\logs\backend.log`.
