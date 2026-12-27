<h1 align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/wordmark-dark.svg">
    <img alt="Dispatch" src="docs/assets/wordmark.svg" width="520">
  </picture>
</h1>

<p align="center">
  <a href="docs/CHANGELOG.md"><img alt="Version" src="https://img.shields.io/github/v/release/jaimealekos/dispatch"></a>
  <a href="LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-green"></a>
  <img alt="Platform" src="https://img.shields.io/badge/platform-Windows%20%7C%20macOS-lightgrey">
  <img alt="Electron" src="https://img.shields.io/badge/Electron-44-47848f">
</p>

<p align="center"><strong><!-- SINOPSIS_PROGRAMA -->Express dopesheet writer for news agency video packages<!-- /SINOPSIS_PROGRAMA --></strong></p>

<p align="center"><!-- DESARROLLO_PROGRAMA -->Writes the agency shotlist of an edited report from the video and its Premiere or Final Cut XML: one entry per cut, with shot size, camera movement and description. Detects the interviews, transcribes them on the computer and translates them.<!-- /DESARROLLO_PROGRAMA --></p>

**[Download for Windows or Mac](https://github.com/jaimealekos/dispatch/releases/latest)**: unzip and open Dispatch. Transcription included, nothing to install.

> **Mac (Apple silicon, experimental).** The app is not signed by Apple, so macOS blocks it the first time: move it to Applications, try to open it, then go to System Settings → Privacy & Security → **Open Anyway**. If it still won't open or transcribe, run `xattr -dr com.apple.quarantine /Applications/Dispatch.app` in Terminal.

![Workspace](docs/screenshots/02-workspace.png)

## Features

- **Cuts from the XML.** Reads xmeml v4 (Premiere, Final Cut 7), one shot per clip on V1, with its first frame as a thumbnail.
- **Guided annotation.** Shot size, camera movement and description per shot; progress bar and `Ctrl+Enter` to jump to the next pending shot.
- **Interviews.** Detects the long cuts at the end as soundbites (length and speech, Silero VAD) and shows every cut on a chart: drag the boundary, pick which interviews to transcribe and in which language, hover for a thumbnail, click to listen.
- **Local transcription.** Whisper large-v3 + Silero VAD on your machine. Detects the language; change it and the app offers to transcribe again.
- **Background queue.** Transcription and translation run while you keep working. Changes pile up in the same queue.
- **Translation.** English → Spanish, any other language → English, in one click.
- **Live preview.** The final text, updated as you type (`Alt+P`).
- **Drafts.** Autosaved per video; reopen and carry on.
- **Agency format.** Writes `<video name>.txt` next to the video: UTF-8, header, IMAGES and SOUNDBITE blocks.

| Interview detection | Soundbite |
|---|---|
| ![Interview detection](docs/screenshots/01-interviews.png) | ![Soundbite](docs/screenshots/03-soundbite.png) |
| **Live preview** | **Change the language, transcribe again** |
| ![Preview](docs/screenshots/04-preview.png) | ![Retranscribe](docs/screenshots/05-retranscribe.png) |

## Requirements

- Windows 11, or a Mac with Apple silicon and macOS 14 or later (built and checked automatically, not yet tried on a real Mac).
- An H.264 MP4 export of the edit. ProRes, DNxHD and other codecs Chromium can't decode are not supported.

## Usage

1. Drop the video (its XML with the same name loads by itself) or pick both.
2. Fill in the header and annotate each shot.
3. Check the detected interviews on the chart (or open it later with **Interviews…**, Alt+I); transcription and translation of the ticked ones start in the background.
4. Review, then **Generate**.

## Privacy

Video and audio never leave your computer. **Translate** sends the soundbite text to `translate.googleapis.com` (fallback: `api.mymemory.translated.net`). Nothing else goes online.

## License

[MIT](LICENSE) © 2026 Jaime Alekos. FFmpeg, whisper.cpp and the models keep their own licenses.
