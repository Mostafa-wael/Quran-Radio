# Changelog

All notable changes to Quran Radio are listed here, newest first.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow [Semantic Versioning](https://semver.org/). See [RELEASING.md](RELEASING.md) for how versions are chosen.

## [Unreleased]

## [1.5.2] - 2026-12-28

### Fixed

- The surah name under a verse in the random and khatma notifications is now in Arabic when the verse language is Arabic (English keeps the English name).
- A verse interval below 1 minute (such as 0.01) now counts as 1 minute, so notifications cannot flood the screen.
- The reminder interval can no longer be set below 0 in the settings UI.
- Dismissing an older verse notification no longer lets a new one stack on top of a newer one that is still open.
- Play no longer checks a third-party website first. It checks the radio or surah itself, so a live radio that is down now shows a clear message instead of failing silently.
- Play shows "Quran Radio: connecting" in the status bar while it starts, and Stop now cancels a start that is still connecting. Pressing Play again replaces the pending start instead of starting twice.
- Checking a stream no longer downloads the whole file when a server ignores the request for the first byte.

### Changed

- The radio or reciter you pick is remembered after a restart.

## [1.5.1] - 2026-12-28

### Fixed

- In Cursor the highlighted (blue) button on the verse notification is now the main one, the tick (✓) in khatma mode and ↻ in random mode, instead of the last button. In Cursor the tick now sits at the far right, and the other buttons keep their order.

## [1.5.0] - 2026-12-21

### Added

- New reciter: Idrees Abkar.

## [1.4.1] - 2026-12-21

### Fixed

- In Cursor the verse notification buttons are now shown in the documented order instead of mirrored.

## [1.4.0] - 2026-12-20

### Changed

- The khatma restart button (↺) is now a jump button (⤴). Choose any surah, then an ayah from a list, to move there and keep your progress, instead of going back to Al-Fatiha. To start over, jump to Al-Fatihah 1.

## [1.3.0] - 2026-12-20

### Added

- A ▾ button next to the status bar play button opens "Change radio or reciter". The play button's tooltip now names the current radio or recitation.
- The random verse notification has a 📖 button. It opens a popup that explains khatma mode and offers "Switch to khatma", which sets "quranradio.verseMode" to "khatma" and shows your saved ayah.
- Khatma mode: set "quranradio.verseMode" to "khatma" to read the Quran in order, one ayah at a time, from Al-Fatiha. Your position is saved between sessions and windows.
- The khatma notification has buttons to mark the ayah as read, go to the previous or next one, listen to it, and restart from Al-Fatiha (after you confirm).
- The Basmalah is shown before the first ayah of each surah, except Al-Fatiha and At-Tawbah. After the last ayah you see "You finished the Quran" and the reading starts again.
- The setting "quranradio.verseMode" chooses between "random" (the default) and "khatma". Both use "quranradio.verseInterval".

### Changed

- "Change radio or reciter" first asks "Live radio" or "Recitations by reciter", then shows only that list (live radios, or reciters followed by surahs).
- The 🔕 button is removed from the random verse notification. To turn verses off, set "quranradio.verseInterval" to 0.
- In khatma mode the check button now means "done reading": it marks the ayah as read and closes the notification, and the next ayah comes at the next interval. The new next button shows the following ayah right away.
- The command "Quran Radio: Show a random verse" is now "Quran Radio: Show a verse", because it follows the verse mode.
- The buttons on the random verse notification are now icons: another verse, listen to this verse, and a book button that explains khatma mode. The README explains each one.

### Fixed

- Very large "reminderInterval" values (about 600 hours or more) no longer show the reminder over and over.
- Reminders no longer pile up: while a reminder is still open the next ones are skipped, and an unanswered one is replaced after three intervals.
- No reminder is shown while the radio is playing.
- Stop now ends VLC even when the system refuses the signal, as snap VLC can when VS Code was started from the file manager. Before, the log showed "kill EACCES" and the audio kept playing.
- The Basmalah was glued to the first ayah of Al-Tin and Al-Qadr in the verse notification.

## [1.2.0] - 2026-12-19

### Added

- A random verse of the Quran appears every hour, and it works offline. Press "Listen to this verse" on it to hear that verse, "Another verse" for a different one, or "Turn off" to stop the notifications.
- Settings for the verse: "quranradio.verseInterval" sets the minutes between verses (0 turns them off), and "quranradio.verseLanguage" switches between Arabic and English.
- The command "Quran Radio: Show a random verse" shows one right away.
- "Listen to this verse" pauses what is playing and resumes it afterwards. Where playback cannot be paused, you are asked before it is stopped.

### Changed

- Commands have clearer names in the Command Palette: "Quran Radio: Play", "Quran Radio: Stop" and "Quran Radio: Change radio or reciter".
- Settings have plainer descriptions that list the values they accept, and the README now covers requirements, settings and troubleshooting.

## [1.1.0] - 2026-12-17

### Added

- Choose your media player: VLC, mpv, ffplay or mpg123, with the new "quranradio.player" and "quranradio.playerPath" settings. By default the first installed one is used, and an existing "vlc_path" keeps working.

## [1.0.2] - 2026-12-17

### Added

- A "Quran Radio" output channel (View > Output) logs what's playing and any errors, which helps when reporting a problem.

### Fixed

- Surahs missing on the main audio server now play from mp3quran.net when it has the same recitation. This affected 24 of Bandar Balila's surahs.
- When a recitation can't be played from any source, a clear error appears instead of silence.

## [1.0.1] - 2026-12-17

### Fixed

- Playback works on macOS. It was detected as Windows, so it never started.
- Starting VS Code or pressing stop no longer closes VLC windows you opened yourself. Only the player started by Quran Radio stops.
- Cancelling the radio or surah picker does nothing, instead of restarting playback or failing.
- A clear error appears when VLC can't be found, instead of a silent failure.
- VLC installed with apt (`/usr/bin/vlc`) or the 64-bit Windows installer is found without setting `vlc_path`.
- The play button comes back when a surah finishes.
- A changed `vlc_path` applies on the next play, without a reload.
- Play no longer hangs on a stalled network. The connection check gives up after 5 seconds.

### Changed

- VS Code starts faster. The extension loads after startup finishes instead of during it.
- Changing `reminderInterval` takes effect immediately, without a reload.

### Security

- `vlc_path` can only be set in your user settings. A workspace's `.vscode/settings.json` can no longer point it at another program.
- VLC starts without a shell, so the path and stream URL can't be read as commands.

## [1.0.0] - 2022-10-07

### Added

- More reciters, including recitations hosted on mp3quran.net.
- Pick the surah you want to hear.

## [0.0.1] - 2022-09-03

### Added

- Stream Quran recitation from the status bar or the command palette.
- Choose between several radio stations.
- Set a custom VLC path with `vlc_path`.
- Optional reminder to listen to Quran, set with `reminderInterval`.
- Playback is skipped with a message when there is no internet connection.
