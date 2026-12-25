# Camera Court

Eight webcam games on one dashboard. Double-click `start.bat` (needs Node.js), then allow the camera.

Tracking runs in the browser with MediaPipe. The library and models (about 4 to 8 MB each) load from the
internet when a game first needs them. Video never leaves the browser.

## Add a game
Copy a file in `js/games/`, then add it to the `GAMES` list in `js/app.js`. A game exports:
- `id, name, blurb, steps, frame, bg, fg` for the dashboard and instructions
- `tracker`: `pose`, `hands`, `face`, `objects`, or nothing for plain video
- `duration` (seconds) and/or `lives`
- `ready(input, S)`: a hint while the player is badly framed, `''` once ready
- `create(S)`: returns `{ update(dt, input), draw(g, input) }`; use `S.add()`, `S.loseLife()`, `S.end()`
- `art(g, w, h, t)`: the animated tile picture
