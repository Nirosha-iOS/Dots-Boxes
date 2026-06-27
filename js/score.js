/**
 * @fileoverview Persistent statistics / score management
 * @module ScoreManager
 *
 * All data is stored in localStorage under a single key so it
 * survives page refreshes and browser restarts.
 */
class ScoreManager {
  static STORAGE_KEY = 'dab_stats_v1';

  constructor() {
    this.stats = this._load();
  }

  // ─── Public ────────────────────────────────────────────────────────────────

  /**
   * Record the outcome of a completed game.
   * @param {string} winner       – 'human'|'ai'|'draw'
   * @param {number} humanScore   – boxes claimed by the human
   * @param {number} moveCount    – total lines drawn
   * @param {number} elapsedSecs  – game duration in seconds
   */
  recordResult(winner, humanScore, moveCount, elapsedSecs) {
    this.stats.gamesPlayed++;
    this.stats.totalMoves += moveCount;

    if (winner === 'human') {
      this.stats.gamesWon++;
      if (humanScore > this.stats.bestScore) this.stats.bestScore = humanScore;
      if (this.stats.fastestWin === null || elapsedSecs < this.stats.fastestWin) {
        this.stats.fastestWin = elapsedSecs;
      }
    } else if (winner === 'ai') {
      this.stats.gamesLost++;
    } else {
      this.stats.draws++;
    }

    this._save();
  }

  /** @returns {object} A copy of the current stats object */
  getStats() {
    return { ...this.stats };
  }

  /** Wipe all accumulated statistics */
  resetStats() {
    this.stats = this._defaultStats();
    this._save();
  }

  // ─── Private ───────────────────────────────────────────────────────────────

  _defaultStats() {
    return {
      gamesPlayed: 0,
      gamesWon:    0,
      gamesLost:   0,
      draws:       0,
      bestScore:   0,
      fastestWin:  null,
      totalMoves:  0
    };
  }

  _load() {
    return Utils.loadFromStorage(ScoreManager.STORAGE_KEY, this._defaultStats());
  }

  _save() {
    Utils.saveToStorage(ScoreManager.STORAGE_KEY, this.stats);
  }
}
