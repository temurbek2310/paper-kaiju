# Paper Kaiju

A 3D action game that runs in the browser. You are one sheet of red paper, folded into a monster and let loose in a pop-up book. Tear down 90% of the page before bedtime.

**Play in your own browser:** serve this folder and open the address it prints. The game uses JavaScript modules, so opening `index.html` directly from disk will not work.

```bash
python3 -m http.server 8000
```

Then go to <http://localhost:8000>. There is no build step. Three.js 0.187.0 and the fonts load from the web, so you need to be online. Your browser needs WebGL 2.

## Controls

| | Keyboard and mouse | Touch | Controller |
|---|---|---|---|
| Move | WASD or arrows | Drag | Left stick |
| Leap, breathe fire or spin | Space or click (hold for fire and spin) | Red button | Bottom button |
| Refold into the dragon | E | Dragon | Top button |
| Refold into the turtle | Q | Turtle | Left button |
| Pause | Esc or P | Pause | Start |
| Sound on or off | M | In the pause menu | |

## How it works

- **Walking monster:** tears through buildings and leaps to knock out ground floors. Damage fills the Refold bar.
- **Dragon:** flies and breathes fire. Rain weakens it.
- **Turtle:** waterproof. Swims, spins through buildings and sends shots back.
- **Rain:** falls at a slant, so tall buildings leave dry patches. Soaked paper cannot leap or refold.
- **Page 1** is a city by day. **Page 2** is a harbour at night with a searching lighthouse. Tear down 50% of page 1 to unlock it.

## Files

| File | What it does |
|---|---|
| `index.html` | Page, menus and on-screen display |
| `src/main.js` | Game loop, input, rules and camera |
| `src/plans.js` | Street plan, timing and settings for each page |
| `src/city.js` | Buildings, tearing, toppling and fire |
| `src/kaiju.js` | The three creatures and the refold |
| `src/rain.js` | Showers, shelter and wet paper |
| `src/harbour.js` | Moon, stars and lighthouse beam |
| `src/fx.js` | Scraps, smoke, flames, townsfolk, tanks and boats |
| `src/world.js` | Desk, book, page turn and lights |
| `src/paper.js` | Paper textures and materials |
| `src/post.js` | Focus blur, colour and grain |
| `src/audio.js` | Synthesised sound and music |
