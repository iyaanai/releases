# Known issues (1.0.0-beta.1)

| Issue | What happens | What to do |
|---|---|---|
| Unsigned installer | The beta installer isn't code-signed. SmartScreen names an unknown publisher, and Smart App Control, when on, blocks it. | Check the installer against `SHA256SUMS.txt`, then **More info > Run anyway**. Don't turn Smart App Control off; tell us instead. |
| Voice can't be downloaded yet | The voice pack (about 5 GB) isn't published: the licences of its parts are still being checked. The download in the voice settings fails. | Type for now. A later beta says when voice is there. |
| OpenAI not yet checked with a real account | Gemini was checked with a real key (`gemini-3.5-flash-lite`). OpenAI, with your own key, works against a test server but hasn't been checked with a real account. | Set a budget cap before you use either, and tell us what happens. Local mode needs no key. |
| Claude not yet checked with a real account | Claude, with your own Anthropic key, works against a test server but hasn't been checked with a real account. | Set a budget cap before you use it, and tell us what happens. |
| Cloud limits of your key | A free or new Gemini key can reach Google's limit after a few messages. IyaanAI then says so (`PROVIDER_004`). | Wait, choose a smaller model such as `gemini-3.5-flash-lite`, or use Local mode. |
| Untested PCs | Only a PC with a 16 GB NVIDIA card and 32 GB of RAM was measured. On the processor alone, replies take 12–22 s and voice conversation is too slow. | Tell us how it runs on your PC. |
| Tasks from chat (Beta) | With `qwen3.5:9b`, about 1 in 5 jobs in our test is answered as a question instead of being proposed as a task, more often in Bangla, and its Bangla is sometimes awkward. A job that starts doesn't always finish; IyaanAI then says what failed. | Ask again in other words, or start the job from the Task Center (Ctrl+N). |
| Banglish memory | A question in romanised Bangla ("Amar … ki?") may not find a saved fact. | Ask in Bangla script or English. |
| The model's own mistakes | The model sometimes refuses wrongly, or ignores a saved note. | Ask again in other words. |
| Team tasks | A job for two or more agents doesn't always complete. | Give each agent its part separately. |
| Draft spoken aloud | Rarely, the model writes a draft before its answer. The screen shows only the answer, but voice may already have spoken part of the draft. | Press Stop. |
| Talking over IyaanAI is off | By default IyaanAI doesn't hear you while it speaks. | Press Stop or Esc, then speak. With a headset, turn on **Interrupt by talking** in Settings > Voice; it works in conversation mode. |
| No wake word | "Hey Iyaan" isn't available. | Use Ctrl+M or conversation mode. |
| Overview uses some processor | While the Overview is in front, its animation uses about a fifth of one processor core. It rests when another window has the focus. | Switch to another screen if it matters. |
| Other apps' buttons and fields | IyaanAI can read and use them only in apps that describe them to Windows. Many games, some custom apps and apps drawn with web pages list few or none. | Use the app yourself, or let IyaanAI type into it. |
| Working beside IyaanAI | While IyaanAI types or uses a button in another app, any key, click or scroll of yours stops it, also when you are in a different window. Touch and pen may not be noticed. | Let the step finish, or press **Give back** in PC Control afterwards. |
| Engines (1.1 preview) | Only Claude Code was checked on a real PC, and only without a job: no real step has run on any engine yet. OpenCode 1.18.29 can't run walled in on Windows, and Codex was never tried. An engine can't ask you a question during its step. | Use Claude Code first, start with a small step, and read the brief in the Action Preview before you say yes. |
| Code needs Docker | Running code needs Docker Desktop. | Install and start Docker Desktop, or leave the code tool off. |
| Windows 10 | Not supported in this version. | Use Windows 11. |
| Windows file version | Windows shows `1.0.0.0` as the file version of every 1.0 beta. | The full version (such as `1.0.0-beta.1`) is in Settings and in Installed apps. |
