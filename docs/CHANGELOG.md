# Changelog

Format: [Keep a Changelog](https://keepachangelog.com/en/1.1.0/). Versioning: [SemVer](https://semver.org/).

## [2.1.0] - 2026-12-27

### Changed
- Repository: the program now lives in `app/`.

### Added
- Mac version for Apple silicon, with transcription included. Experimental and not signed by Apple.
- On a Mac, `⌥+Space` plays and pauses while typing (`⌘+Space` opens Spotlight).

## [2.0.1] - 2026-12-26

### Changed
- New tagline in the About window.

### Fixed
- Annotations written just before loading another file or closing the app are no longer lost.
- Loading another XML keeps the annotations of the cuts it does not contain; they come back with the original one.
- A damaged draft is reported and kept aside instead of being silently replaced. Failed autosaves are reported too.
- Cuts with transitions and fades start and end where the XML says. Disabled video tracks are ignored.
- Loading another video while transcribing, translating or generating no longer mixes the two reports.
- Background transcription never replaces text or a language you typed in the meantime. "Try again" keeps the chosen language.
- Transcription works when the app is in a folder with accents in its name.
- The player no longer rounds to the next frame near a cut.
- Arrow keys on the thumbnails move to the right shot; `Space` also plays from the ruler and the thumbnails.
- Keyboard focus stays inside dialogs, and shortcuts do nothing behind them.
- Dropping the video and the XML together on a drop zone loads both.

## [2.0.0] - 2026-12-26

### Changed
- Dopesheet Writer is now **Dispatch**, with a new icon. Settings and drafts are kept.
- New interface: paper and vermilion palette (single theme, the dark one is gone), Geist typeface, square edges.
- The timeline spans the whole window: time ruler, shots drawn to scale and a text lane that fills up as you write. With many cuts it scrolls sideways.
- Shot size and camera movement are one-click buttons; clicking the chosen movement again clears it.
- The wordmark comes alive on hover and opens an About window.
- The description box is shorter and the shotlist lines around the current shot are always visible below it, next to the report header and the length of the images.

## [1.1.1] - 2026-12-12

### Added
- A second lane under the player timeline marks the cuts already annotated: description and shot size for image shots; name, gender and language for interviews. It stays invisible until there is something to mark and updates on every edit.

### Fixed
- Dragging the playhead could start a native drag, show the “drop to replace the video or XML” overlay and leave the video paused. The timeline is no longer selectable and only drags that carry files activate the drop targets.

## [1.1.0] - 2026-11-15

### Added
- Interview picker: a chart of every cut (length, share of speech), draggable image/interview boundary, per-interview transcribe checkbox and language, thumbnail on hover, click to listen, All/None.
- Interview detection also uses speech (Silero VAD): long cuts without speech are not taken for interviews.
- Warnings when the detection is unclear, and an estimate of the transcription time.
- **Interviews…** button (Alt+I) to reopen the picker at any time.
- Filmstrip mark on interviews that were not transcribed.

## [1.0.0] - 2026-10-31

First public release.

### Added
- Shots from xmeml v4 (V1), thumbnails, player with stop at end of shot.
- Shot size, movement, description; progress and next pending.
- Interviews: automatic detection, soundbite fields, copy from previous.
- Local transcription (whisper.cpp large-v3 + Silero VAD) with language detection.
- Retranscription after a manual language change, queued in the background.
- Translation Spanish ⇄ English; Translate all.
- Live preview, autosaved drafts, agency `.txt` output.

[2.0.1]: https://github.com/jaimealekos/dispatch/releases/tag/v2.0.1
[2.0.0]: https://github.com/jaimealekos/dispatch/releases/tag/v2.0.0
[1.1.1]: https://github.com/jaimealekos/dispatch/releases/tag/v1.1.1
[1.1.0]: https://github.com/jaimealekos/dispatch/releases/tag/v1.1.0
[1.0.0]: https://github.com/jaimealekos/dispatch/releases/tag/v1.0.0
