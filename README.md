# THE TIDE VAULT

[![make.fun · best-escape-room-game-20261221-1600](https://make.fun/badge/best-escape-room-game-20261221-1600.svg)](https://make.fun/bounty/best-escape-room-game-20261221-1600?utm_source=github&utm_medium=readme&utm_campaign=best-escape-room-game-20261221-1600)
[![rank](https://make.fun/badge/best-escape-room-game-20261221-1600/HasanAsgap/the-tide-vault/rank.svg)](https://make.fun/bounty/best-escape-room-game-20261221-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-escape-room-game-20261221-1600)
[![reward](https://make.fun/badge/best-escape-room-game-20261221-1600/HasanAsgap/the-tide-vault/reward.svg)](https://make.fun/bounty/best-escape-room-game-20261221-1600?utm_source=github&utm_medium=readme&utm_campaign=best-escape-room-game-20261221-1600)

A one-room escape game in a single HTML file. You are the relief keeper,
locked in the circular lamp room at the top of a storm-lashed lighthouse
while the tide climbs the tower. Work twelve puzzles through three locks in order and turn the
exit wheel before the water takes the stairs.

**The chain:** screwdriver → radio panel → battery → UV torch → tide-chart
code **3814** → keypad safe → brass key + keeper's note → anchor chain →
crank → prism → window symbols ordered by their rivets (one, two, three,
visible from the first second) → three dial rings + exit wheel.
Items must be selected in the pockets, then used on the room; no hotspot
is ever highlighted as the next move — hints are the only guide.
The three big labelled locks anchor the room: **KEYPAD SAFE** (left),
**ANCHOR CHAIN** (centre), **DIAL DOOR** (right).

Wrong moves are always no-ops: an early click, a wrong keypad code or wrong
dial rings explain themselves and change nothing, so the room cannot
soft-lock. Three difficulties (Calm Sea 12:00, Storm 10:00, Flood 7:00),
pause/restart, a keeper's journal, three-level hints, a six-slot inventory,
HUD timer + tide percentage + 12 progress pips, WebAudio synth sound effects
(no audio files), mouse and full keyboard play (Tab/Enter, H/J/P/R, Esc,
keypad digits). Everything is inline SVG/CSS/JS — no network, no assets.

## Play

Open `game/index.html` in any desktop browser, or serve it:

```
node serve.ts            # http://localhost:8377/
```

## Build the entry

```
node main.ts             # writes $MAKEFUN_OUTPUT_DIR (or /output)
node main.ts out1        # or an explicit output directory
```

`main.ts` copies `game/` and `screenshots/` to the output directory and
writes `dossier.json` via the vendored `vendor/makefun-game.ts`
(byte-identical to the official kit) under caps
`text_max_bytes: 163840`, `screenshots: { max: 4, max_bytes: 262144 }`.

## Verified numbers (headless Chromium, this repo)

- `game/index.html`: 54,266 bytes, 961 lines, single file, zero external refs.
- `?auto=win` → `steps=12/12 state=victory wrong=0 errors=0`
- `?auto=lose` → `steps=2/12 state=lost wrong=0 errors=0`
- `?auto=wrong` → 8 wrong moves (early clicks, wrong codes, wrong rings)
  all held as no-ops, then `steps=12/12 state=victory errors=0 noop=held`
- `?auto=bfs` → BFS over lock states: `reachable=13/13 victory=yes softlocks=0`
- Screenshots (`?shot=cover|uv|prisma|victory`, deterministic poses,
  palette-quantized): 4 PNGs at 1280×480, sizes 139,827 / 84,191 / 95,418 /
  144,663 bytes — each under the 262,144-byte cap, all four distinct.
  Regenerate with `python3 tools/make-shots.py`.
- Dossier determinism: two runs (`node main.ts out1`, `node main.ts out2`)
  produced byte-identical output, `dossier.json` 676,868 bytes,
  sha256 `eaedc4901eb59e4e566243010aafa3d69e5733779d64e215cf78915bfdb2fe6c`.
- `vendor/makefun-game.ts` sha256
  `dc67187521b24025ff952f8c231485a6eb92d6d71d29edd2a08154ffb4376129`,
  unchanged from the kit.
- `serve.ts` smoke test: HTTP 200, 54,266 bytes for `/`.

## Layout

- `game/index.html` — the whole game
- `screenshots/` — 01 cover, 02 UV + keypad, 03 prism + dial, 04 victory
  (see `shots.json`)
- `main.ts` — entry builder; `serve.ts` — local static server
- `tools/make-shots.py` — screenshot renderer/quantizer
- `vendor/makefun-game.ts` — official make.fun library, unmodified

MIT licensed. Author: Hasan Asgap.
