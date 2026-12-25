[![Paper Kaiju: an origami dragon breathing fire over a pop-up paper city](docs/banner.jpg)](https://temurbek2310.github.io/paper-kaiju/)

# Paper Kaiju

### [▶ Play now in your browser](https://temurbek2310.github.io/paper-kaiju/)

Free, with nothing to install. Works with keyboard and mouse, touch or a controller.

**You are one sheet of red paper, folded into a monster and let loose in a pop-up book.** Tear buildings apart panel by panel, topple them like dominoes, then refold yourself into something worse. You have until bedtime.

Paper Kaiju is a 3D action game that runs in the browser. It uses plain JavaScript and Three.js, with no build step. The game loads no image, model or sound files: the paper, the city, the creatures and the music are all made in code.

![Gameplay: the book opens, the monster leaps, a dragon burns the city and a turtle spins through a harbour](docs/gameplay.gif)

## Run it yourself

To play, just use the [live version](https://temurbek2310.github.io/paper-kaiju/). To work on the code, serve the folder and open it in a browser that supports WebGL 2:

```bash
git clone https://github.com/temurbek2310/paper-kaiju.git
```

```bash
cd paper-kaiju && python3 -m http.server 8000
```

Then go to <http://localhost:8000>. You need to be online, because Three.js and the fonts load from the web. Opening `index.html` straight from disk will not work, because browsers block JavaScript modules there.

## Three shapes, one sheet of paper

Wrecking things fills the Refold bar. When it is full, choose what to become.

| | Shape | What it does |
|---|---|---|
| <img src="docs/leap.jpg" width="300" alt="The red paper monster landing a leap beside a park"> | **Monster** | Tears through walls on foot. Leaps to knock out the ground floors around it. |
| <img src="docs/dragon.jpg" width="300" alt="The paper dragon breathing fire on a rooftop"> | **Dragon** | Flies over everything and sets it alight. Fire spreads, but rain puts it out. |
| <img src="docs/turtle.jpg" width="300" alt="The paper turtle swimming across printed waves"> | **Turtle** | Waxed paper, so water cannot hurt it. Spins like a top and knocks shots back at whoever fired them. |

## Two pages to flatten

| Page 1: the city | Page 2: the harbour |
|---|---|
| ![The city in the rain, with dotted dry patches beside the buildings](docs/rain.jpg) | ![The harbour at night, with a Ferris wheel, cranes and a lighthouse](docs/harbour.jpg) |
| Rain falls at a slant, so tall buildings keep a dry patch beside them. Soaked paper cannot leap or refold, and your shelter is the thing you came to knock down. | A lighthouse beam hunts for you and calls in the guns. Outrun it, or bring the tower down. Wading makes you soggy. |

Tear down half of the city and you can turn the page, wreckage and all.

![The page turning over, carrying the ruined city with it](docs/page-turn.jpg)

## Then the Scissors arrive

Tear down half of the harbour and you reach the last page, where the maker's own scissors come to take the book back. They are steel, you are paper, and each phase calls for a different shape.

| | |
|---|---|
| ![The turtle spinning towards a volley of drawing pins](docs/boss-pins.jpg) | ![The dragon heating the giant scissors until they glow red](docs/boss.jpg) |

1. **The cut.** They slice along a dotted line, then get stuck. Leap on them.
2. **The pins.** They throw drawing pins. Spin as the turtle to knock them back.
3. **The stab.** They take to the air and dive. Melt the steel as the dragon.

## Controls

| | Keyboard and mouse | Touch | Controller |
|---|---|---|---|
| **Move** | WASD or arrow keys | Drag | Left stick |
| **Leap, breathe fire or spin** | Space or click; hold for fire and spin | Red button | Bottom button |
| **Refold into the dragon** | E | Dragon | Top button |
| **Refold into the turtle** | Q | Turtle | Left button |
| **Pause** | Esc or P | Pause | Start |
| **Sound on or off** | M | Pause menu | Pause menu |

## How it is made

- **A city of cards.** Each building is made of separate paper cards for its walls, floors and roof. A whole page is drawn as one instanced mesh, so thousands of loose pieces stay cheap to draw.
- **Buildings that know when to fall.** Each floor counts its remaining walls. Lose too many and everything above topples, hits its neighbour, and may start a chain.
- **Real folds.** The creatures are built from flat triangles with worn creases. Refolding folds them down to a bare sheet and back out again.
- **Rain with a shadow.** Standing buildings are projected along the wind onto a map of the page. The same map hides raindrops, wets the paper and marks where you can shelter.
- **A page that bends.** The turning page is a curved sheet printed on both sides, and the rubble rides along its surface.
- **A desk-lamp look.** Shallow focus, soft shadows and paper grain make it feel like a small thing on a table.
- **Sound from scratch.** Every rip, thump and tune is synthesised with the Web Audio API.
- **Adjusts to your device.** The game lowers its resolution when frames run slow and raises it again when there is room.

<details>
<summary><strong>Source guide</strong></summary>

| File | What it does |
|---|---|
| `index.html` | Page, menus and on-screen display |
| `src/main.js` | Game loop, input, rules and camera |
| `src/plans.js` | Street plan, timing and settings for each page |
| `src/city.js` | Buildings, tearing, toppling and fire |
| `src/kaiju.js` | The three creatures and the refold |
| `src/boss.js` | The Scissors: attacks, phases and defeat |
| `src/rain.js` | Showers, shelter and wet paper |
| `src/harbour.js` | Moon, stars and lighthouse beam |
| `src/fx.js` | Scraps, smoke, flames, townsfolk, tanks and boats |
| `src/world.js` | Desk, book, page turn and lights |
| `src/paper.js` | Paper textures and materials |
| `src/post.js` | Focus blur, colour and grain |
| `src/audio.js` | Synthesised sound and music |

</details>

## Feedback

Found a bug, or have an idea for another page? [Open an issue](https://github.com/temurbek2310/paper-kaiju/issues). For bugs, please include your device and browser.

## Credits

Built with [Three.js](https://threejs.org). Typefaces: [Dela Gothic One](https://fonts.google.com/specimen/Dela+Gothic+One) and [Zen Maru Gothic](https://fonts.google.com/specimen/Zen+Maru+Gothic).
