# Change Log

All notable changes to the "quranradio" extension will be documented in this file.

Check [Keep a Changelog](http://keepachangelog.com/) for recommendations on how to structure this file.

## [v0.0.1] - 2022-9-3

- Initial release
  - can stream quran (tested on linux only).
  - can change vlc_path in settings.
  - reminds you to listen to quran.
  - supports multiple radio stations.
  - cannot play stream if there is no internet connection.
## [v0.0.1] - 2022-10-7
- Supporting more reciters.
- Choosing preferred surah to listen to.

## [v1.0.1] - 2026-12-17
- Fix: macOS was detected as Windows, so playback never started there.
- Fix: starting VS Code or pressing stop no longer kills VLC windows you opened yourself. Only the player started by Quran Radio is stopped.
- Fix: cancelling the radio or surah picker no longer restarts playback or fails.
- Fix: a clear error message when VLC can't be found, instead of silent failure.
- Fix: VLC installed with apt (`/usr/bin/vlc`) or the 64-bit Windows installer is found without setting `vlc_path`.
- Fix: the play button comes back when a surah finishes, and a changed `vlc_path` applies on the next play.
- Fix: play no longer hangs on a stalled network (5 s connection check timeout).
- Security: `vlc_path` can only be set in user settings, and VLC is started without a shell.
- Faster VS Code startup: the extension loads after startup finishes instead of blocking it.
- Changing `reminderInterval` takes effect immediately, no reload needed.
