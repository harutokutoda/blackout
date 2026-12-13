# ⚡ BLACKOUT

**Keep the city alive.** A daily strategy game about running a city's power grid with less electricity than it needs. It plays in the browser, on phone or desktop.

## The game

You have 24 hours. Each hour, choose which streets of houses and which services get power, when to burn diesel and when to let the battery carry the load. Cut the same district too long and the city turns on you.

- **Daily challenge:** everyone gets the same city, with a new one at 00:00 UTC
- **Practice mode:** a different city each time, without affecting your record
- **Streaks and history:** saved in your browser, no account needed

## Run it locally

No build step or dependencies. Open `index.html`, or serve the folder:

```sh
python3 -m http.server
```

## Project layout

```text
index.html, game.html, how-to-play.html, statistics.html, about.html
css/   style.css (site), game.css (game screen)
js/    daily.js (date-seeded challenge), power.js (grid rules),
       main.js (stats, skyline), game.js (game screen)
```
