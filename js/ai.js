/**
 * @fileoverview AI player for Dots & Boxes
 * @module AIPlayer
 *
 * Three difficulty levels:
 *   Easy   – random legal move
 *   Medium – greedy completion + avoidance heuristic
 *   Hard   – chain theory + lookahead sacrifice strategy
 */
class AIPlayer {

  // ─── Public ────────────────────────────────────────────────────────────────

  /**
   * Pick and return the best move for the current board state.
   * @param {GameState} state
   * @param {string}    difficulty – 'easy'|'medium'|'hard'
   * @returns {{type:string,row:number,col:number}|null}
   */
  makeMove(state, difficulty) {
    const moves = state.getValidMoves();
    if (moves.length === 0) return null;

    switch (difficulty) {
      case 'easy':   return this._easyMove(state, moves);
      case 'hard':   return this._hardMove(state, moves);
      case 'medium':
      default:       return this._mediumMove(state, moves);
    }
  }

  // ─── Easy ──────────────────────────────────────────────────────────────────

  /** Randomly selects any legal move. */
  _easyMove(_state, moves) {
    return moves[Math.floor(Math.random() * moves.length)];
  }

  // ─── Medium ────────────────────────────────────────────────────────────────

  /**
   * 1. Complete any box with 3 sides already drawn.
   * 2. Prefer moves that do not give opponent an immediate box.
   * 3. If forced, give the opponent the fewest boxes possible.
   */
  _mediumMove(state, moves) {
    // Phase 1 – take any completable box
    const completing = moves.filter(m => this._completesCount(state, m) > 0);
    if (completing.length > 0) {
      completing.sort((a, b) => this._completesCount(state, b) - this._completesCount(state, a));
      return completing[0];
    }

    // Phase 2 – safe moves (don't create a 3-sided box for opponent)
    const safe = moves.filter(m => this._givesOpponentCount(state, m) === 0);
    if (safe.length > 0) {
      return safe[Math.floor(Math.random() * safe.length)];
    }

    // Phase 3 – minimise damage
    moves.sort((a, b) => this._givesOpponentCount(state, a) - this._givesOpponentCount(state, b));
    return moves[0];
  }

  // ─── Hard ──────────────────────────────────────────────────────────────────

  /**
   * Chain-aware strategy:
   * 1. Complete all immediately capturable boxes (chain grabs).
   * 2. Prefer moves that open no 2-sided boxes at all.
   * 3. Fall back to moves that give the fewest 2-sided boxes.
   * 4. When forced to sacrifice, give the shortest available chain.
   */
  _hardMove(state, moves) {
    // Phase 1 – capture
    const completing = moves.filter(m => this._completesCount(state, m) > 0);
    if (completing.length > 0) {
      completing.sort((a, b) => this._completesCount(state, b) - this._completesCount(state, a));
      return completing[0];
    }

    // Phase 2 – moves that don't hand over any box AND don't create a 2-sided box
    const ideal = moves.filter(
      m => this._givesOpponentCount(state, m) === 0 && this._creates2SideCount(state, m) === 0
    );
    if (ideal.length > 0) {
      return ideal[Math.floor(Math.random() * ideal.length)];
    }

    // Phase 3 – moves that don't hand over any box (but may create 2-sided)
    const decent = moves.filter(m => this._givesOpponentCount(state, m) === 0);
    if (decent.length > 0) {
      decent.sort((a, b) => this._creates2SideCount(state, a) - this._creates2SideCount(state, b));
      return decent[0];
    }

    // Phase 4 – sacrifice: open the shortest chain to minimise opponent's gain
    return this._sacrificeMove(state, moves);
  }

  // ─── Scoring helpers ───────────────────────────────────────────────────────

  /**
   * How many boxes does this move immediately complete?
   * @returns {number}
   */
  _completesCount(state, move) {
    return this._affectedBoxes(state, move)
      .filter(p => state.countBoxSides(p.r, p.c) === 3)
      .length;
  }

  /**
   * How many 3-sided boxes (immediately capturable by opponent) does this move create?
   * @returns {number}
   */
  _givesOpponentCount(state, move) {
    return this._affectedBoxes(state, move)
      .filter(p => state.countBoxSides(p.r, p.c) === 2)
      .length;
  }

  /**
   * How many 1-sided boxes (future threats) does this move create?
   * @returns {number}
   */
  _creates2SideCount(state, move) {
    return this._affectedBoxes(state, move)
      .filter(p => state.countBoxSides(p.r, p.c) === 1)
      .length;
  }

  /**
   * Boxes adjacent to a line (at most two).
   * Returns only unclaimed boxes.
   */
  _affectedBoxes(state, { type, row, col }) {
    const N = state.size;
    const result = [];
    if (type === 'h') {
      if (row > 0 && state.boxes[row - 1][col] === null) result.push({ r: row - 1, c: col });
      if (row < N && state.boxes[row][col]     === null) result.push({ r: row,     c: col });
    } else {
      if (col > 0 && state.boxes[row][col - 1] === null) result.push({ r: row, c: col - 1 });
      if (col < N && state.boxes[row][col]     === null) result.push({ r: row, c: col     });
    }
    return result;
  }

  // ─── Chain theory ──────────────────────────────────────────────────────────

  /**
   * Among all moves that hand opponent at least one box, pick the one that
   * opens the shortest chain (fewest boxes the opponent can capture in sequence).
   */
  _sacrificeMove(state, moves) {
    const dangerous = moves.filter(m => this._givesOpponentCount(state, m) > 0);
    if (dangerous.length === 0) return moves[0];

    let best = dangerous[0];
    let bestLen = Infinity;

    for (const move of dangerous) {
      const len = this._estimateChainLength(state, move);
      if (len < bestLen) {
        bestLen = len;
        best = move;
      }
    }
    return best;
  }

  /**
   * Estimate total chain length opened by a move.
   */
  _estimateChainLength(state, move) {
    const affected = this._affectedBoxes(state, move);
    const visited = new Set();
    let total = 0;
    for (const p of affected) {
      if (state.countBoxSides(p.r, p.c) === 2) {
        total += this._chainFrom(state, p.r, p.c, visited);
      }
    }
    return total;
  }

  /**
   * Flood-fill to count the length of the chain that contains box (r,c).
   * A chain is a sequence of 3-sided (or 2-sided) boxes connected through
   * shared open sides.
   */
  _chainFrom(state, r, c, visited) {
    const key = Utils.cellKey(r, c);
    if (visited.has(key)) return 0;
    if (state.boxes[r][c] !== null) return 0;
    const sides = state.countBoxSides(r, c);
    if (sides < 2) return 0;

    visited.add(key);
    let count = 1;
    const N = state.size;
    const dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];
    for (const [dr, dc] of dirs) {
      const nr = r + dr;
      const nc = c + dc;
      if (nr >= 0 && nr < N && nc >= 0 && nc < N && state.boxes[nr][nc] === null) {
        count += this._chainFrom(state, nr, nc, visited);
      }
    }
    return count;
  }
}
