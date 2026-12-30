# نبض النيون
3D platformer (three.js r170, no install). Open `dist/index.html`.
Edit `src/`, then `python build.py` rebuilds `dist/index.html`.
- `core.js` rules + levels, `gfx.js` pipeline (planar reflection, volumetric, bloom, grade), `world.js` city, `actors.js` robot/enemies, `audio.js`, `main.js` input/UI.
- Tests: `tests/bot.js` (node, finishes every level), `play.py`, `mouse.py`, `phone.py`, `memory.py` (server on port 5210).
