# Quran Radio (vscode-extension)

A simple vs code extension to listen to Quran recitation.


![logo](logo.png)
<div align="center">
  
[![GitHub contributors](https://img.shields.io/github/contributors/Mostafa-wael/Quran-Radio)](https://img.shields.io/github/contributors/Mostafa-wael/Quran-Radio)
[![GitHub issues](https://img.shields.io/github/issues/Mostafa-wael/Quran-Radio)](https://github.com/Mostafa-wael/Quran-Radio/issues)
[![GitHub forks](https://img.shields.io/github/forks/Mostafa-wael/Quran-Radio)](https://github.com/Mostafa-wael/Quran-Radio/network)
[![GitHub stars](https://img.shields.io/github/stars/Mostafa-wael/Quran-Radio)](https://github.com/Mostafa-wael/Quran-Radio/stargazers)

<img src="https://img.shields.io/github/languages/top/Mostafa-wael/Quran-Radio"> 

</div>

## Dependencies
- Install **vlc** as it is required for playing the audio.
  - Linux: `snap install vlc` or `sudo apt install vlc`
  - Windows: [Follow This link](https://www.videolan.org/vlc/download-windows.html)
- **mpv**, **ffplay** and **mpg123** work too, and the first one found is used. To pick one, set `quranradio.player` to `vlc`, `mpv`, `ffplay` or `mpg123`, and set `quranradio.playerPath` if it is not found automatically.
## Demo

https://user-images.githubusercontent.com/56788883/188315090-716ea2e0-0e95-4324-afb8-d69203cab50a.mp4

## How to install?
- Follow this [link](https://marketplace.visualstudio.com/items?itemName=MostafaWael.quranradio)

## How to use?
#### UI
- You can play and stop the radio from the **Quran Radio** button in the status bar.
#### Commands
- press <kbd>F1</kbd> **OR** <kbd>Ctrl</kbd> + <kbd>Shift</kbd> + <kbd>p</kbd> to open the command palette.
- Type **Quran Radio** and select the command you want to run.
  - play: play the radio.
  - stop: stop the radio.
  - changeRadio: change the radio station from a dropdown menu.

#### Random verse
- A random verse of the Quran appears as a notification every hour, and it works offline. The first one shows an hour after VS Code starts.
- The buttons on the notification are **Another verse**, **Listen to this surah** (plays that surah with Mashary Rashid Alafasy) and **Turn off**.
- To change how often it appears, set `quranradio.verseInterval` (in minutes). Set it to `0` to turn it off.
- To show an English translation under the verse, set `quranradio.verseTranslation` to `en.sahih`. The default is `none` (Arabic only).
- The command **Quran Radio: Show a random verse** shows one right away.

## Credits
- The Arabic text of the Quran is from [Tanzil](https://tanzil.net), used verbatim under [Tanzil's terms](https://tanzil.net/docs/text_license).
- The English translation is Saheeh International, from [Tanzil](https://tanzil.net/trans/en.sahih), used for non-commercial purposes.
