/**
 * @fileoverview Core game state and logic for Dots & Boxes
 * @module GameState
 *
 * Board model
 * -----------
 * An N×N board has (N+1)×(N+1) dots, N×(N+1) horizontal lines,
 * (N+1)×N vertical lines, and N×N boxes.
 *
 * hLines[r][c]  – horizontal line between dot(r,c) and dot(r,c+1)
 *                 r ∈ [0,N],  c ∈ [0,N-1]
 *
 * vLines[r][c]  – vertical line between dot(r,c) and dot(r+1,c)
 *                 r ∈ [0,N-1], c ∈ [0,N]
 *
 * boxes[r][c]   – owner of box whose top-left dot is (r,c)
 *                 r ∈ [0,N-1], c ∈ [0,N-1]
 *                 value: null | 'human' | 'ai'
 */
class GameState {
  constructor() {
    this.size = 5;
    this.difficulty = 'medium';
    this._initArrays();
  }

  // ─── Public API ────────────────────────────────────────────────────────────

  /**
   * Initialise (or re-initialise) the game.
   * @param {number} size       – number of boxes per side (5 / 10 / 15 / 20 / 25)
   * @param {string} difficulty – 'easy' | 'medium' | 'hard'
   */
  init(size, difficulty) {
    this.size = size;
    this.difficulty = difficulty;
    this._initArrays();
  }

  /**
   * Return every undrawn move as an array of {type,row,col} objects.
   * type is 'h' (horizontal) or 'v' (vertical).
   * @returns {{type:string,row:number,col:number}[]}
   */
  getValidMoves() {
    const moves = [];
    const N = this.size;
    for (let r = 0; r <= N; r++) {
      for (let c = 0; c < N; c++) {
        if (!this.hLines[r][c]) moves.push({ type: 'h', row: r, col: c });
      }
    }
    for (let r = 0; r < N; r++) {
      for (let c = 0; c <= N; c++) {
        if (!this.vLines[r][c]) moves.push({ type: 'v', row: r, col: c });
      }
    }
    return moves;
  }

  /**
   * Query whether a specific line is already drawn.
   * @param {string} type
   * @param {number} row
   * @param {number} col
   * @returns {boolean}
   */
  isLineDrawn(type, row, col) {
    return type === 'h' ? this.hLines[row][col] : this.vLines[row][col];
  }

  /**
   * Draw a line for the current player.
   * Returns the array of newly-completed box positions, or null on invalid input.
   * Side-effects: updates hLines/vLines/boxes/scores/currentPlayer/moveCount.
   *
   * @param {string} type – 'h' | 'v'
   * @param {number} row
   * @param {number} col
   * @returns {{row:number,col:number}[]|null}
   */
  placeLine(type, row, col) {
    if (this.gameOver) return null;
    if (this.isLineDrawn(type, row, col)) return null;

    // Save snapshot for undo
    this.moveHistory.push({
      type,
      row,
      col,
      player: this.currentPlayer,
      scoresSnapshot: { ...this.scores },
      completedBoxes: []   // filled in below
    });

    // Draw
    if (type === 'h') {
      this.hLines[row][col] = true;
      this.hLineOwner[row][col] = this.currentPlayer;
    } else {
      this.vLines[row][col] = true;
      this.vLineOwner[row][col] = this.currentPlayer;
    }
    this.moveCount++;

    // Detect newly-completed boxes
    const completed = this._findCompletedBoxes(type, row, col);
    this.moveHistory[this.moveHistory.length - 1].completedBoxes = completed;

    completed.forEach(pos => {
      this.boxes[pos.row][pos.col] = this.currentPlayer;
      this.scores[this.currentPlayer]++;
    });

    // Game over when every box is claimed
    if (this.scores.human + this.scores.ai === this.totalBoxes) {
      this.gameOver = true;
      return completed;
    }

    // Switch player only when no box was completed
    if (completed.length === 0) {
      this.currentPlayer = this.currentPlayer === 'human' ? 'ai' : 'human';
    }

    return completed;
  }

  /**
   * Undo the last human move (and the AI move that preceded it, if any).
   * @returns {boolean} true if anything was undone
   */
  undo() {
    if (this.moveHistory.length === 0) return false;

    // If AI moved last, undo that first, then the human move before it
    let undid = false;
    if (this.moveHistory[this.moveHistory.length - 1].player === 'ai') {
      this._undoOne();
      undid = true;
    }
    if (this.moveHistory.length > 0 &&
        this.moveHistory[this.moveHistory.length - 1].player === 'human') {
      this._undoOne();
      undid = true;
    }
    return undid;
  }

  /**
   * Count how many sides of box (r,c) are already drawn.
   * @param {number} r
   * @param {number} c
   * @returns {number} 0-4
   */
  countBoxSides(r, c) {
    let n = 0;
    if (this.hLines[r][c])     n++; // top
    if (this.hLines[r + 1][c]) n++; // bottom
    if (this.vLines[r][c])     n++; // left
    if (this.vLines[r][c + 1]) n++; // right
    return n;
  }

  /**
   * Return 'human' | 'ai' | 'draw' | null (game in progress).
   * @returns {string|null}
   */
  getWinner() {
    if (!this.gameOver) return null;
    if (this.scores.human > this.scores.ai) return 'human';
    if (this.scores.ai > this.scores.human) return 'ai';
    return 'draw';
  }

  /** @returns {number} boxes not yet claimed */
  getRemainingBoxes() {
    return this.totalBoxes - this.scores.human - this.scores.ai;
  }

  /**
   * Percentage of all lines that have been drawn.
   * @returns {number} 0-100
   */
  getCompletionPercent() {
    const totalLines = 2 * this.size * (this.size + 1);
    return totalLines === 0 ? 0 : Math.round((this.moveCount / totalLines) * 100);
  }

  // ─── Private helpers ───────────────────────────────────────────────────────

  _initArrays() {
    const N = this.size;
    this.hLines     = Utils.create2D(N + 1, N,     false);
    this.hLineOwner = Utils.create2D(N + 1, N,     null);
    this.vLines     = Utils.create2D(N,     N + 1, false);
    this.vLineOwner = Utils.create2D(N,     N + 1, null);
    this.boxes      = Utils.create2D(N,     N,     null);

    this.currentPlayer = 'human';
    this.scores        = { human: 0, ai: 0 };
    this.moveCount     = 0;
    this.gameOver      = false;
    this.totalBoxes    = N * N;
    this.moveHistory   = [];
    this.startTime     = Date.now();
  }

  /**
   * Find which boxes (if any) were completed by drawing the given line.
   * A box is identified by its top-left dot row/col.
   */
  _findCompletedBoxes(type, row, col) {
    const completed = [];
    const N = this.size;

    if (type === 'h') {
      // Row above: box (row-1, col)
      if (row > 0 && this._isBoxJustCompleted(row - 1, col)) {
        completed.push({ row: row - 1, col });
      }
      // Row below: box (row, col)
      if (row < N && this._isBoxJustCompleted(row, col)) {
        completed.push({ row, col });
      }
    } else {
      // Column left: box (row, col-1)
      if (col > 0 && this._isBoxJustCompleted(row, col - 1)) {
        completed.push({ row, col: col - 1 });
      }
      // Column right: box (row, col)
      if (col < N && this._isBoxJustCompleted(row, col)) {
        completed.push({ row, col });
      }
    }

    return completed;
  }

  /** True when all four sides of box (r,c) are drawn AND box is unclaimed. */
  _isBoxJustCompleted(r, c) {
    return (
      this.boxes[r][c] === null &&
      this.hLines[r][c] &&
      this.hLines[r + 1][c] &&
      this.vLines[r][c] &&
      this.vLines[r][c + 1]
    );
  }

  /** Reverse a single move entry from moveHistory. */
  _undoOne() {
    const last = this.moveHistory.pop();
    if (!last) return;

    if (last.type === 'h') {
      this.hLines[last.row][last.col]     = false;
      this.hLineOwner[last.row][last.col] = null;
    } else {
      this.vLines[last.row][last.col]     = false;
      this.vLineOwner[last.row][last.col] = null;
    }

    // Restore box ownership and scores
    this.scores = { ...last.scoresSnapshot };
    last.completedBoxes.forEach(pos => {
      this.boxes[pos.row][pos.col] = null;
    });

    this.currentPlayer = last.player;
    this.moveCount--;
    this.gameOver = false;
  }
}
