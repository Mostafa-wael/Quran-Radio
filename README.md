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
- **mpv** and **ffplay** work too, and the first one found is used. To pick one, set `quranradio.player` to `vlc`, `mpv` or `ffplay`, and set `quranradio.playerPath` if it is not found automatically.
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
