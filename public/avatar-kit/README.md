# Avatars, live and as pictures

An avatar is **person x rank x suit x craft**.

| parameter | values |
|---|---|
| `person` | `smith rafe theo omar` (m), `iris noor sage amal` (f, amal wears a headscarf), or an object `{ face, skin, hairCol, hair, f, scarf }` for an own face (`src/photo.js` makes `face`, `skin` and `hairCol` from a photo, in the browser) |
| `rank` | 0-4 or `Explorer Builder Expert Leader Visionary`: size, amount of armour, size of the tool. 1 and 2 carry a tablet |
| `suit` | 0-4 or `Standard Rare Epic Legendary Mythic`: material and colour |
| `craft` | `code front server mobile site shop ai cloud test design art words search chart plan deal people money command office launch`. Anything else, or `null`: empty hands, same pose |

## Live

```js
import { createStage, PEOPLE, RANKS, SUITS, CRAFTS } from './kit/stage.js';
const stage = await createStage(canvas, { person: 'noor', rank: 1, suit: 2, craft: 'design', base /* url of assets/, optional */ });
await stage.set({ craft: 'code' });   // any of person, rank, suit, craft; what is left out stays; null empties the hands
stage.cheer();                        // lifts the tool and brings it back (stage.salute is the same function). A click or Enter does it too
stage.turnTo(Math.PI); stage.focus(1); const png = await stage.snapshot(960, 1200); stage.dispose();
```

The last four avatars stay in memory; the key is person, rank, suit and craft. Drawing drops to half the frames after 5 seconds without a touch and stops after 12; the pixel ratio is at most 1.5.

## Pictures (400 x 570 webp, transparent)

Two layers, laid exactly on top of each other:

1. `pics/<person>-<rank>-<suit>.webp`: the avatar with empty hands. `pics/<person>-h.webp`: the head, 132 x 132.
2. `gear/<craft>-<m|f>-<rank>-<suit>.webp`: tool and tablet, with whatever fingers and arms cover already cut away. It fits everybody of that sex.

For somebody with an own face take `stage.snapshot()`, or a snapshot with `craft: null` below a gear picture. The layers hold no shadow of the tool on the body; that is the only difference from one render.

## Where things are

- `stage.js` viewer, `motion.js` movement and cheer, `light.js` light
- `src/soldiers.js` ranks, suits, poses, people: `soldier(person, rank, suit, craft)`
- `src/crafts.js` the tools (`HEADS`), their colours per suit (`TOOL`), the tablet faces (`FACE`)
- `src/gear.js` cape, headband, skirt, collar; `src/plate.js` fitted plates; `src/hero.js` body; `src/engine.js` studio for the pictures

A new craft: one entry in `CRAFTS`, `HEADS` and `FACE`.

