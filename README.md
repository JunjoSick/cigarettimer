# Cigarettimer

A pixel-art Pomodoro timer. The cigarette burns down with the countdown. Each completed focus session adds a butt to the balcony ashtray. Tap the ashtray to see your statistics.

## Run locally

Open `index.html` for the basic timer. For offline caching and browser notifications, serve the folder on localhost or HTTPS. For example, run the following command and open [the local timer](http://localhost:8000).

```sh
python -m http.server 8000 --bind 127.0.0.1
```

No build step or external requests are needed. The timer, artwork, sounds, and fonts are bundled. On a static host, publish the contents at the root or in a subdirectory. Bump `CACHE_NAME` in `sw.js` when shipping changes to cached files.

## Controls

| Key | Action |
| --- | --- |
| Space | Start, pause, or resume |
| R | Reset the current phase |
| S | Skip to the next phase |
| Escape | Close a drawer or the keyboard shortcut list |

Select Focus, Short break, or Long break to switch phases. Changing phases discards the unfinished countdown. A skipped focus session earns no credit. Duration changes apply to the next countdown or when you reset the current one.

Tap the rooftop cat or its tail to pet it. The tail also flicks occasionally on its own. With reduced motion enabled, petting shows a still heart.

Statistics and preferences stay in your browser's local storage. Export a JSON copy from Statistics. The timer itself runs while the page is open. Reloading starts a fresh cycle.

## Future themes

Light mode shows the rooftop during the day. Dark mode shows it at night. The current scene is sunset.

## Fonts

DM Sans and Pixelify Sans are bundled under the SIL Open Font License. See the license files in `fonts/`.

*TOMATO <<< NICOTINE*
