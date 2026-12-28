# Quran Radio

Listen to Quran radio and recitations without leaving VS Code, and get a verse every hour.


![logo](logo.png)
<div align="center">

[![CI](https://github.com/Mostafa-wael/Quran-Radio/actions/workflows/ci.yml/badge.svg?branch=master)](https://github.com/Mostafa-wael/Quran-Radio/actions/workflows/ci.yml)
[![Coverage](https://img.shields.io/endpoint?url=https%3A%2F%2Fraw.githubusercontent.com%2FMostafa-wael%2FQuran-Radio%2Fbadges%2Fcoverage.json)](https://github.com/Mostafa-wael/Quran-Radio/actions/workflows/coverage-badge.yml)
[![Marketplace version](https://badgen.net/vs-marketplace/v/MostafaWael.quranradio)](https://marketplace.visualstudio.com/items?itemName=MostafaWael.quranradio)
[![Installs](https://badgen.net/vs-marketplace/i/MostafaWael.quranradio)](https://marketplace.visualstudio.com/items?itemName=MostafaWael.quranradio)
[![Rating](https://badgen.net/vs-marketplace/rating/MostafaWael.quranradio)](https://marketplace.visualstudio.com/items?itemName=MostafaWael.quranradio&ssr=false#review-details)

[![GitHub contributors](https://img.shields.io/github/contributors/Mostafa-wael/Quran-Radio)](https://img.shields.io/github/contributors/Mostafa-wael/Quran-Radio)
[![GitHub issues](https://img.shields.io/github/issues/Mostafa-wael/Quran-Radio)](https://github.com/Mostafa-wael/Quran-Radio/issues)
[![GitHub forks](https://img.shields.io/github/forks/Mostafa-wael/Quran-Radio)](https://github.com/Mostafa-wael/Quran-Radio/network)
[![GitHub stars](https://img.shields.io/github/stars/Mostafa-wael/Quran-Radio)](https://github.com/Mostafa-wael/Quran-Radio/stargazers)

<img src="https://img.shields.io/github/languages/top/Mostafa-wael/Quran-Radio"> 

</div>

## Features

- Play live Quran radio stations, or pick a reciter and a surah.
- Start and stop from the Quran Radio button in the status bar. Its tooltip shows what is playing.
- Change the radio or reciter from the ▾ button next to it. Your pick is remembered after a restart.
- Get a verse as a notification every hour, in Arabic or English, either random or in order to read the whole Quran (khatma), where you can jump to any surah and ayah and keep your place. It works offline.
- Turn on an optional reminder to listen to the Quran. It stays quiet while the radio is playing and does not stack up if you ignore it.

## Requirements

You need a media player on your computer. The extension uses the first one it finds.

| Player | Install |
| ------ | ------- |
| VLC (recommended) | Linux: `sudo apt install vlc` or `snap install vlc`. Windows: [download VLC](https://www.videolan.org/vlc/download-windows.html). macOS: [download VLC](https://www.videolan.org/vlc/download-macosx.html). |
| mpv, ffplay or mpg123 | Install with your package manager. |

You also need an internet connection to play audio. Verses work offline.

## Install

Install **Quran Radio** from the [Visual Studio Marketplace](https://marketplace.visualstudio.com/items?itemName=MostafaWael.quranradio), or search for it in the Extensions view.

## Quick start

1. Click **Quran Radio** in the status bar to start the default radio.
2. Click it again to stop. Hover over it to see what is playing.
3. To choose another radio or a reciter and surah, click the ▾ button next to it, or open the Command Palette (<kbd>F1</kbd> or <kbd>Ctrl</kbd> + <kbd>Shift</kbd> + <kbd>P</kbd>) and run **Quran Radio: Change radio or reciter**. It first asks "Live radio" or "Recitations by reciter", then shows that list.

## Commands

Open the Command Palette and type **Quran Radio**.

| Command | What it does |
| ------- | ------------ |
| **Quran Radio: Play** | Plays the current radio or surah. |
| **Quran Radio: Stop** | Stops playback. |
| **Quran Radio: Change radio or reciter** | Asks "Live radio" or "Recitations by reciter" first, then lets you pick a live radio, or a reciter and a surah. |
| **Quran Radio: Show a verse** | Shows a verse now, in the current mode. |

## Verses

A verse appears as a notification every hour, starting an hour after VS Code opens. To see one now, run **Quran Radio: Show a verse**. The `quranradio.verseMode` setting picks how the verse is chosen. To turn verses off, set `quranradio.verseInterval` to 0.

VS Code does not show hover text on notification buttons, so the buttons are single icons and this table is the reference. The first button is drawn blue. Cursor draws it on the right, so the extension detects Cursor (by app name, URI scheme or install path) and there keeps the first button (✓ or ↻) first and reverses the others, which puts it at the far right and keeps the rest reading in the order listed here. In VS Code all buttons read in this order, from left to right:

| Button | Mode | What it does |
| ------ | ---- | ------------ |
| ↻ | random | Shows another verse. |
| 🔊 | both | Plays this verse, recited by Mashary Rashid Alafasy. If audio is already playing, it is paused and resumes afterwards. If it cannot be paused (Windows, or a confined snap VLC), you are asked first, because it would be stopped for good. |
| 📖 | random | Opens a popup that explains khatma mode (reading the whole Quran in order). Press "Switch to khatma" in it to switch and see your saved ayah at once; close it to change nothing. |
| ✓ | khatma | Done reading: marks this ayah as read and closes the notification. The next ayah comes at the next interval. |
| ◀ | khatma | Goes back to the previous ayah. On the first ayah it jumps to the last ayah of the Quran. |
| ▶ | khatma | Skips ahead to the next ayah and shows it now. Your saved position moves with it. After the last ayah it jumps to the first and shows "You finished the Quran". |
| ⤴ | khatma | Jumps to any surah and ayah. You choose the surah (the prompt shows where you are now), then the ayah from a list of its ayat with the start of each text (type a number or a word to filter), then it shows that ayah and keeps your progress from there. To start over, jump to Al-Fatihah 1. Cancelling changes nothing. |

Closing the notification with its X leaves your position unchanged, so the same ayah comes back at the next interval.

### Random mode

The default. Each notification shows a random verse.

### Khatma mode

Set `quranradio.verseMode` to `khatma` to read the whole Quran in order, one ayah at a time, starting from Al-Fatiha. The Basmalah is shown before the first ayah of each surah, except Al-Fatiha and At-Tawbah. After the last ayah, ✓ or ▶ shows "You finished the Quran" and starts again from the beginning.

Your position is saved for your user, and stays until you jump with ⤴, so it carries over between sessions and VS Code windows.

## Settings

Open **Settings** (<kbd>Ctrl</kbd> + <kbd>,</kbd>) and search for `quranradio`.

| Setting | Values | Default | What it does |
| ------- | ------ | ------- | ------------ |
| `quranradio.verseInterval` | minutes, such as `15`, `30`, `60`, `120`; minimum 1 when on; `0` is off | `60` | Time between verses, in both modes. |
| `quranradio.verseLanguage` | `arabic`, `english` | `arabic` | Language of the verse. |
| `quranradio.verseMode` | `random`, `khatma` | `random` | `random` shows a random verse. `khatma` shows the Quran in order, one ayah at a time. |
| `quranradio.reminderInterval` | hours, such as `1`, `2`, `4`; `0` is off | `0` | Time between reminders to listen to the Quran. No reminder while the radio is playing, and they do not stack up. |
| `quranradio.player` | `auto`, `vlc`, `mpv`, `ffplay`, `mpg123` | `auto` | Which player to use. `auto` picks the first one installed. |
| `quranradio.playerPath` | a file path | empty | Full path to the player, if it is not found automatically. |
| `quranradio.vlc_path` | a file path | empty | Older setting for the VLC path. It still works. Prefer `playerPath`. |

The two path settings can only be set in your user settings, not in a workspace, so a project cannot choose which program runs.

## Troubleshooting

### "No supported media player found"

Install VLC, mpv, ffplay or mpg123 (see [Requirements](#requirements)). If it is installed somewhere unusual, set `quranradio.playerPath` to its full path.

### "Can't reach ..."

The radio or surah did not answer. Check your connection and press play again, or pick another radio, surah or reciter with **Quran Radio: Change radio or reciter**. A surah can also be missing on the audio server.

### "Listen to this verse" does nothing or says it is not available

The verse audio comes from one server and has no backup. Check your connection and try again later. If a radio was playing, it carries on from where it was.

### No verse appears

Check that `quranradio.verseInterval` is not `0`, then run **Quran Radio: Show a verse**. Errors are logged under **View > Output**, in the **Quran Radio** channel.

## Demo

https://user-images.githubusercontent.com/56788883/188315090-716ea2e0-0e95-4324-afb8-d69203cab50a.mp4

## Credits

The MIT license covers the extension's code. The Quran data it bundles keeps the terms below, also listed in [data/NOTICE](data/NOTICE).


- The Arabic text of the Quran is from [Tanzil](https://tanzil.net), used verbatim under [Tanzil's terms](https://tanzil.net/docs/text_license).
- The English translation is Saheeh International, from [Tanzil](https://tanzil.net/trans/en.sahih), used for non-commercial purposes.
