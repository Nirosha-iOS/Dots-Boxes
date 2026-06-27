# Dots & Boxes

A polished, production-quality browser implementation of the classic pencil-and-paper strategy game — Human vs AI.

## Features

- **Three AI difficulty levels** — Easy (random), Medium (greedy + avoidance), Hard (chain theory + sacrifice heuristic)
- **Four board sizes** — 5×5 · 10×10 · 15×15 · 20×20
- **Dark Glassmorphism UI** with animated gradient background
- **Responsive** — desktop, tablet, landscape/portrait mobile
- **Undo** — take back your last move and the AI's response
- **Pause / Resume** with timer
- **Web Audio API** sound effects (mutable)
- **Confetti** celebration on victory
- **Persistent statistics** via `localStorage`
- **Keyboard navigation** and ARIA labels for accessibility
- **Zero dependencies** — open `index.html` directly, no build step

---

## Folder Structure

```
DotsAndBoxes/
├── index.html          Main entry point
├── game-single.html    Self-contained single-file version
│
├── css/
│   ├── style.css       CSS variables, layout, home & game screens, dialogs
│   ├── board.css       SVG board element styles
│   ├── animation.css   Keyframes and animation classes
│   └── responsive.css  Media queries for all viewports
│
├── js/
│   ├── utils.js        Pure utility functions
│   ├── game.js         GameState – board model, move logic, undo
│   ├── ai.js           AIPlayer – Easy / Medium / Hard strategies
│   ├── board.js        BoardRenderer – SVG construction and updates
│   ├── score.js        ScoreManager – localStorage statistics
│   ├── animation.js    AnimationManager – confetti, ripple, floating labels
│   ├── ui.js           UIManager – screens, dialogs, toasts
│   └── app.js          DotsAndBoxesApp – main controller, wires everything
│
├── assets/
│   ├── background.svg  Background SVG blob
│   └── icons/          (reserved for future icon assets)
│
└── README.md
```

---

## How to Run

1. Unzip the archive (or clone the repository).
2. Open `index.html` in any modern browser (Chrome, Edge, Firefox, Safari).
3. No server, build tool, or internet connection required (fonts load from Google CDN if online; page still works offline with system fonts).

For the single-file version, open `game-single.html` instead.

---

## Game Rules

1. **Human always goes first.**
2. Click (or tap) the space between two adjacent dots to draw a line.
3. Only horizontal and vertical lines are legal — no diagonals.
4. An already-drawn line cannot be redrawn.
5. When you close the **fourth side** of a square, the box belongs to you (labelled **H**) and you earn a **bonus turn**.
6. When the AI closes a box, it is labelled **S** and the AI takes another turn.
7. The game ends once **every possible line** is drawn.
8. The player with the **most boxes** wins. Equal scores → Draw.

---

## AI Strategy

| Level  | Behaviour |
|--------|-----------|
| Easy   | Picks a random legal move every turn. |
| Medium | Always captures any 3-sided box; otherwise avoids moves that hand the opponent an immediate capture. |
| Hard   | Full chain-theory strategy: captures all available boxes, avoids creating 2-sided boxes, and when forced to sacrifice uses the "short chain" heuristic to minimise opponent's gain. |

---

## Keyboard Shortcuts

| Key        | Action              |
|------------|---------------------|
| `Escape`   | Close open dialog   |
| `P`        | Pause / Resume      |
| `Ctrl + Z` | Undo last move      |

---

## Browser Support

Chrome 90+, Edge 90+, Firefox 88+, Safari 14+, Chrome/Safari for Android/iOS.

---

## Future Enhancements

- Two-player (local) mode
- Online multiplayer
- Deeper minimax / alpha-beta AI for Hard
- Custom colour themes
- Replay viewer
- Time-attack mode
