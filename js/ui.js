/**
 * @fileoverview UI management – screen transitions, dialogs, toast notifications
 * @module UIManager
 */
class UIManager {
  constructor() {
    this._screens = {};
    this._dialogs = {};
    this._notifContainer = null;
    this._init();
  }

  // ─── Initialisation ────────────────────────────────────────────────────────

  _init() {
    this._screens = {
      home: document.getElementById('home-screen'),
      game: document.getElementById('game-screen')
    };
    this._dialogs = {
      winner: document.getElementById('winner-dialog'),
      rules:  document.getElementById('rules-dialog'),
      about:  document.getElementById('about-dialog'),
      stats:  document.getElementById('stats-dialog')
    };
    this._notifContainer = document.getElementById('notification-container');
  }

  // ─── Screens ───────────────────────────────────────────────────────────────

  /**
   * Display one screen and hide all others.
   * @param {'home'|'game'} name
   */
  showScreen(name) {
    Object.entries(this._screens).forEach(([key, el]) => {
      if (!el) return;
      if (key === name) {
        el.classList.add('active');
        el.removeAttribute('aria-hidden');
      } else {
        el.classList.remove('active');
        el.setAttribute('aria-hidden', 'true');
      }
    });
  }

  // ─── Dialogs ───────────────────────────────────────────────────────────────

  /**
   * Open a dialog overlay.
   * @param {'winner'|'rules'|'about'|'stats'} name
   */
  showDialog(name) {
    const d = this._dialogs[name];
    if (!d) return;
    d.classList.add('active');
    document.body.classList.add('dialog-open');
    // Focus first focusable element for accessibility
    const focusTarget = d.querySelector('button, [tabindex="0"]');
    if (focusTarget) setTimeout(() => focusTarget.focus(), 80);
  }

  /**
   * Close a specific dialog.
   * @param {string} name
   */
  hideDialog(name) {
    const d = this._dialogs[name];
    if (!d) return;
    d.classList.remove('active');
    this._syncBodyScroll();
  }

  /** Close all open dialogs. */
  hideAllDialogs() {
    Object.values(this._dialogs).forEach(d => d && d.classList.remove('active'));
    this._syncBodyScroll();
  }

  // ─── Game header ───────────────────────────────────────────────────────────

  /**
   * Refresh every header element to reflect the current game state.
   * @param {GameState} state
   * @param {number}    elapsed – seconds since game started
   */
  updateHeader(state, elapsed) {
    this._setText('game-timer',      Utils.formatTime(elapsed));
    this._setText('move-counter',    state.moveCount);
    this._setText('score-human',     state.scores.human);
    this._setText('score-ai',        state.scores.ai);
    this._setText('score-human-sb',  state.scores.human);
    this._setText('score-ai-sb',     state.scores.ai);
    this._setText('boxes-remaining', state.getRemainingBoxes());
    this._setText('moves-played',    state.moveCount);
    this._setText('completion-pct',    state.getCompletionPercent() + '%');
    this._setText('completion-pct-sb', state.getCompletionPercent() + '%');

    const badge = document.getElementById('current-turn');
    if (badge) {
      badge.textContent = state.currentPlayer === 'human' ? 'Your Turn' : 'AI Thinking…';
      badge.className   = `turn-badge ${state.currentPlayer}`;
    }
  }

  // ─── Winner dialog ─────────────────────────────────────────────────────────

  /**
   * Populate and show the post-game winner dialog.
   * @param {'human'|'ai'|'draw'} winner
   * @param {GameState}           state
   */
  showWinnerDialog(winner, state) {
    const d = this._dialogs.winner;
    if (!d) return;

    const cfg = {
      human: { emoji: '🎉', title: 'YOU WIN!',       sub: 'Congratulations!',      cls: 'winner-human' },
      ai:    { emoji: '🤖', title: 'SYSTEM WINS',    sub: 'Better luck next time!', cls: 'winner-ai'    },
      draw:  { emoji: '🤝', title: "IT'S A DRAW!",   sub: 'Well played by both!',  cls: 'winner-draw'  }
    };
    const c = cfg[winner] || cfg.draw;

    this._setText('wd-emoji',    c.emoji);
    this._setText('wd-title',    c.title);
    this._setText('wd-subtitle', c.sub);
    this._setText('wd-human',    state.scores.human);
    this._setText('wd-ai',       state.scores.ai);
    this._setText('wd-moves',    state.moveCount);

    d.className = `dialog winner-dialog ${c.cls}`;
    this.showDialog('winner');
  }

  // ─── Statistics panel ──────────────────────────────────────────────────────

  /**
   * Populate the statistics dialog with current data.
   * @param {object} stats – from ScoreManager.getStats()
   */
  updateStatsDisplay(stats) {
    this._setText('stat-played',  stats.gamesPlayed);
    this._setText('stat-won',     stats.gamesWon);
    this._setText('stat-lost',    stats.gamesLost);
    this._setText('stat-draws',   stats.draws);
    this._setText('stat-best',    stats.bestScore);
    this._setText('stat-fastest', stats.fastestWin !== null ? Utils.formatTime(stats.fastestWin) : '—');

    const wr = stats.gamesPlayed > 0
      ? Math.round((stats.gamesWon / stats.gamesPlayed) * 100) + '%'
      : '0%';
    this._setText('stat-winrate', wr);
  }

  // ─── Turn indicator bar ────────────────────────────────────────────────────

  /**
   * Update the full-width turn indicator bar below the header.
   * @param {'human'|'ai'} player
   * @param {boolean}       paused
   */
  updateTurnBar(player, paused = false) {
    const bar  = document.getElementById('turn-bar');
    const text = document.getElementById('turn-bar-text');
    if (!bar || !text) return;

    if (paused) {
      bar.className  = 'turn-bar turn-paused';
      text.textContent = '⏸  Game Paused';
      return;
    }

    if (player === 'human') {
      bar.className  = 'turn-bar turn-human';
      text.textContent = '🟢  Your Turn — Click between two dots to draw a line';
    } else {
      bar.className  = 'turn-bar turn-ai';
      text.textContent = '🟡  AI is thinking…';
    }
  }

  // ─── Toast notifications ───────────────────────────────────────────────────

  /**
   * Display a brief toast notification.
   * @param {string} message
   * @param {'info'|'success'|'warning'|'error'} type
   * @param {number} duration – ms before auto-dismiss
   */
  showNotification(message, type = 'info', duration = 2500) {
    const c = this._notifContainer;
    if (!c) return;

    const toast = document.createElement('div');
    toast.className = `notification notification-${type}`;
    toast.setAttribute('role', 'status');
    toast.setAttribute('aria-live', 'polite');
    toast.textContent = message;
    c.appendChild(toast);

    requestAnimationFrame(() => toast.classList.add('show'));

    setTimeout(() => {
      toast.classList.remove('show');
      toast.addEventListener('transitionend', () => toast.remove(), { once: true });
    }, duration);
  }

  // ─── Private helpers ───────────────────────────────────────────────────────

  _setText(id, value) {
    const el = document.getElementById(id);
    if (el) el.textContent = value;
  }

  _syncBodyScroll() {
    const anyOpen = Object.values(this._dialogs).some(d => d && d.classList.contains('active'));
    document.body.classList.toggle('dialog-open', anyOpen);
  }
}
