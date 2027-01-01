# IyaanAI releases

Windows installers for IyaanAI, and the files the app reads to find its updates. IyaanAI's source code isn't here,
only what signs and publishes a release.

## What is here

- **One release per version** (`v0.2.0`, …), each with:
  - `IyaanAI_<version>_x64-setup.exe`: the installer
  - `IyaanAI_<version>_x64-setup.exe.sig`: its update signature, which the app checks before installing an update
  - `SHA256SUMS.txt`: the installer's SHA-256
  - `latest.json`: what the channel file says when it names this version
- **The `channels` release**, which holds `stable.json` and `beta.json`. The app reads one of them once a day, over
  HTTPS, to see whether a newer version exists. Each names a version, its notes, its installer's address in this
  repository and its update signature.
- **The voice pack** (`voice-<version>`, such as `voice-1.0.2`): IyaanAI's voice, about 5 GB, in parts under
  2 GiB (`iyaanai-voice-<version>.iyvoice.001`, `.002`, …). The app downloads them only after you agree, checks
  each part's SHA-256 against the list inside the signed app, and installs them. You can also download the parts,
  join them in order into one file and use **Install from file** in the voice settings. Not published yet: the
  licences of its parts are still being checked.

A version is a pre-release while only the Beta channel has it. The Stable channel gets it once it is promoted, and
never gets a version with `-beta` in its name.

## Guides
- English: [beta testers](docs/en/beta-testers.md) · [install](docs/en/install.md) · [first-time setup](docs/en/first-time-setup.md) · [AI models](docs/en/models.md) · [user guide](docs/en/user-guide.md) · [troubleshooting](docs/en/troubleshooting.md) · [privacy and security](docs/en/privacy-security.md)
- বাংলা: [বেটা টেস্টার](docs/bn/beta-testers.md) · [ইনস্টল](docs/bn/install.md) · [প্রথমবারের সেটআপ](docs/bn/first-time-setup.md) · [AI মডেল](docs/bn/models.md) · [ব্যবহারের নির্দেশিকা](docs/bn/user-guide.md) · [সমস্যা সমাধান](docs/bn/troubleshooting.md) · [গোপনীয়তা ও নিরাপত্তা](docs/bn/privacy-security.md)
- [Known issues](KNOWN-ISSUES.md)

## Checking a download

In PowerShell, in the folder you downloaded to:

```powershell
(Get-FileHash .\IyaanAI_<version>_x64-setup.exe -Algorithm SHA256).Hash.ToLower()
Get-AuthenticodeSignature .\IyaanAI_<version>_x64-setup.exe | Format-List Status, SignerCertificate
```

The hash must equal the one in that release's `SHA256SUMS.txt`. If it doesn't, don't run the installer.

`Status` is `Valid` when Windows knows the publisher. The first versions have no code-signing certificate yet, and
their release notes say so: for them it is `NotSigned`, and Windows warns about an unknown publisher. Any other
status means the file was changed: don't run it.

## Checking an update
**Check an update** installs a published version on a clean Windows and updates it from the real channel, as a user
would. It reads only what anyone can.

## Rules for this repository

- **Releases are never deleted or replaced.** A rollback means running an earlier version's installer, so every
  earlier version stays here.
- **A new version is published before the channel file that names it.** The app never sees an update whose
  installer isn't there yet.
- **The `channels` release is never deleted.** The app's update address points at it.
- **Only the owner publishes, with two-factor authentication.** Two workflows do the work, and both wait for the
  owner's approval:
  - **Sign and publish** takes an installer that IyaanAI's own release build made, checks it, signs it for updates,
    publishes it and names it in `beta.json`.
  - **Promote to Stable** names a version that Beta already has in `stable.json`. It builds and signs nothing.
- **The update key's private half is only in the `production` environment,** and only the signing step reads it.
  `update-key.pub` is the public half, the same one the app carries.
- **Changes start in the private `deploy` repository** (`release-repo/`) and are copied here.
