# Installing IyaanAI

## System requirements
| | Needed | Recommended |
|---|---|---|
| Windows | Windows 11, 64-bit | Windows 11, 64-bit, up to date |
| Disk | About 200 MB for IyaanAI | Plus 5 GB for voice and 2–12 GB per AI model |
| Memory (RAM) | Not measured below 32 GB | 32 GB (tested) |
| Graphics card | Not required for typed chat, which is slow without one (12–22 s per reply) | An NVIDIA card with 16 GB of video memory (tested); needed for voice conversation |
| Other software | [Ollama](https://ollama.com) for local AI | Docker Desktop, only for running code in the sandbox |

Windows 10 is not supported in this version. IyaanAI 1.0 was measured on one kind of PC: an NVIDIA card with 16 GB of video memory, 32 GB of RAM and a 16-core processor, with `qwen3.5:9b` as the chat model. Other PCs may work, but aren't measured yet; the release notes say what was measured.

## Install
1. Download `IyaanAI_<version>_x64-setup.exe` from the [releases page](https://github.com/iyaanai/releases/releases).
2. (Optional) Check the download in PowerShell, in the folder you saved it to:
   ```powershell
   (Get-FileHash .\IyaanAI_<version>_x64-setup.exe -Algorithm SHA256).Hash.ToLower()
   Get-AuthenticodeSignature .\IyaanAI_<version>_x64-setup.exe | Format-List Status, SignerCertificate
   ```
   The hash must equal the one in that release's `SHA256SUMS.txt`, and `Status` must be `Valid`. If not, don't run it.
   **The 1.0 beta builds aren't code-signed yet** (`Status` is `NotSigned`): for them only the hash check applies, and SmartScreen names an unknown publisher. See [beta-testers.md](beta-testers.md).
3. Run the installer. It needs no administrator rights. It installs into your own profile (`%LOCALAPPDATA%\IyaanAI`).
4. Read and accept the licence, then finish.

IyaanAI starts in the system tray when you sign in to Windows. You can turn this off in **Settings > General > Start at sign-in**. The first start opens the setup; see [first-time-setup.md](first-time-setup.md).

The first start after an install or an update can take up to about 40 seconds, because Windows' virus scanner reads every new file once. The window says **Connecting...** meanwhile and goes on by itself. After that it takes about a second.

## Updates
IyaanAI checks once a day for a signed update and tells you in **Settings > Advanced > Updates**. Nothing installs until you press **Install and restart**. An update never installs while a task is running, and it backs up your data first.

A stable version is offered stable versions only, and a beta is offered newer betas. **Get beta versions** in the same place changes that: betas arrive first and may have more problems.

You can also run a newer installer over the old version. Your data and settings stay.

## Uninstall
Use **Windows Settings > Apps > Installed apps > IyaanAI > Uninstall**.

Your memories, conversations and settings stay, so a reinstall gets them back. To remove them too, tick **Delete the application data** in the uninstaller. Export your data first if you might want it again (**Settings > Privacy > Export and import**).

## Where your data is
`%LOCALAPPDATA%\com.iyaanai.desktop\data`. It holds the database, encrypted API keys, backups and logs. Updates and reinstalls never touch it.
