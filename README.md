<div align="center">

# 🧵 Threadle

**A daily path puzzle. One line. Every square. Numbers in order.**

[**▶ Play today's puzzle**](https://ambduu.github.io/threadle/)

</div>

---

Threadle is a free, open-source daily logic puzzle you can play in any browser — no app, no account, no ads.

```
Threadle #12 6×6
⚡ 0:27  ·  🔁 5-day streak
https://ambduu.github.io/threadle/
```

## How to play

1. Draw **one line** that passes through **every square** exactly once.
2. Start at **1** and visit the numbers **in order**.
3. Finish on the **highest number**.

Drag with your finger or mouse. Drag backwards (or tap a square on your line) to undo.

A new puzzle appears every day at midnight, your local time. Everyone in the world gets the same puzzle on the same date, so you can compare times with friends.

| Day | Grid |
|---|---|
| Mon – Tue | 5×5 |
| Wed – Fri | 6×6 |
| Sat – Sun | 7×7 |

## Features

- 📅 One shared puzzle per day, generated from the date (no server)
- 📤 Wordle-style spoiler-free share text
- 🔁 Streaks, max streak and best time per grid size (saved in your browser)
- 🌗 Light and dark mode, follows your system
- 📱 Works great on phones — touch dragging, no zoom jank
- 🪶 Zero dependencies, zero build step: ~10 KB of plain HTML, CSS and JS

## How puzzles are made

Every puzzle is generated in your browser from today's date:

1. The date is hashed into a seed for a small deterministic random number generator.
2. A random **Hamiltonian path** (a path through every square exactly once) is built using the
   *backbite* algorithm: start from a zig-zag path and apply thousands of random "backbite" moves,
   each of which keeps the path valid.
3. Numbered checkpoints are placed along that path — always on the first and last square, with the
   rest spread out with a little random jitter.

That guarantees every puzzle is solvable. See [`src/puzzle.js`](src/puzzle.js).

## Run locally

```bash
git clone https://github.com/ambduu/threadle
cd threadle
npx serve .        # or: python3 -m http.server
```

Then open the printed URL. (ES modules need a server — opening `index.html` as a file won't work.)

## Contributing

Ideas welcome! Some things that would be fun:

- Walls between squares (harder puzzles)
- An archive to play past days
- Hints
- Translations

Open an issue or a pull request. If you enjoy Threadle, a ⭐ helps other people find it.

## License

[MIT](LICENSE) © Amrit (ambduu)
