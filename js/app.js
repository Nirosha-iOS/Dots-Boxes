/**
 * @fileoverview Main application controller – wires together all modules
 * @module DotsAndBoxesApp
 */
class DotsAndBoxesApp {
  constructor() {
    // Core modules
    this.game    = new GameState();
    this.board   = new BoardRenderer();
    this.ai      = new AIPlayer();
    this.scores  = new ScoreManager();
    this.anim    = new AnimationManager();
    this.ui      = new UIManager();

    // Runtime state
    this.selectedSize       = 5;
    this.selectedDifficulty = 'medium';
    this.isPaused           = false;
    this.aiThinking         = false;
    this.soundEnabled       = true;
    this.elapsedSeconds     = 0;
    this._timerHandle       = null;
    this._audioCtx          = null;
    this._aiHandle          = null;  // setTimeout handle for AI move – cleared on restart/home
    this._gameId            = 0;     // incremented each new game; stale AI callbacks check this

    this._init();
  }

  // ─── Bootstrap ─────────────────────────────────────────────────────────────

  _init() {
    this._bindHomeScreen();
    this._bindGameControls();
    this._bindDialogControls();
    this._bindGlobalKeys();
    this._bindResize();
    this.ui.showScreen('home');
  }

  // ─── Home screen bindings ──────────────────────────────────────────────────

  _bindHomeScreen() {
    // Board size selector
    document.querySelectorAll('.size-btn').forEach(btn => {
      btn.addEventListener('click', e => {
        if (btn.classList.contains('active')) return;
        this.anim.ripple(btn, e);
        document.querySelectorAll('.size-btn').forEach(b => { b.classList.remove('active'); b.setAttribute('aria-pressed', 'false'); });
        btn.classList.add('active');
        btn.setAttribute('aria-pressed', 'true');
        this.selectedSize = parseInt(btn.dataset.size, 10);
      });
    });

    // Difficulty selector
    document.querySelectorAll('.diff-btn').forEach(btn => {
      btn.addEventListener('click', e => {
        if (btn.classList.contains('active')) return;
        this.anim.ripple(btn, e);
        document.querySelectorAll('.diff-btn').forEach(b => { b.classList.remove('active'); b.setAttribute('aria-pressed', 'false'); });
        btn.classList.add('active');
        btn.setAttribute('aria-pressed', 'true');
        this.selectedDifficulty = btn.dataset.diff;
      });
    });

    this._onBtn('start-btn',  e => { this.anim.ripple(e.currentTarget, e); this.startGame(); });
    this._onBtn('rules-btn',  e => { this.anim.ripple(e.currentTarget, e); this.ui.showDialog('rules'); });
    this._onBtn('about-btn',  e => { this.anim.ripple(e.currentTarget, e); this.ui.showDialog('about'); });
    this._onBtn('stats-btn',  e => {
      this.anim.ripple(e.currentTarget, e);
      this.ui.updateStatsDisplay(this.scores.getStats());
      this.ui.showDialog('stats');
    });
  }

  // ─── In-game control bindings ──────────────────────────────────────────────

  _bindGameControls() {
    this._onBtn('undo-btn',     e => { this.anim.ripple(e.currentTarget, e); this._undoMove(); });
    this._onBtn('pause-btn',    e => { this.anim.ripple(e.currentTarget, e); this._togglePause(); });
    this._onBtn('restart-btn',  e => { this.anim.ripple(e.currentTarget, e); this._restartGame(); });
    this._onBtn('new-game-btn', e => { this.anim.ripple(e.currentTarget, e); this._goHome(); });
    this._onBtn('sound-btn',    e => { this.anim.ripple(e.currentTarget, e); this._toggleSound(); });
  }

  // ─── Dialog control bindings ───────────────────────────────────────────────

  _bindDialogControls() {
    // Generic close targets
    document.querySelectorAll('.dialog-close, .dialog-overlay').forEach(el => {
      el.addEventListener('click', () => this.ui.hideAllDialogs());
    });

    this._onBtn('play-again-btn',  () => { this.ui.hideAllDialogs(); this._restartGame(); });
    this._onBtn('winner-home-btn', () => { this.ui.hideAllDialogs(); this._goHome(); });
    this._onBtn('reset-stats-btn', () => {
      if (confirm('Reset all statistics? This cannot be undone.')) {
        this.scores.resetStats();
        this.ui.updateStatsDisplay(this.scores.getStats());
        this.ui.showNotification('Statistics reset.', 'info');
      }
    });
  }

  // ─── Global keyboard shortcuts ─────────────────────────────────────────────

  _bindGlobalKeys() {
    document.addEventListener('keydown', e => {
      switch (e.key) {
        case 'Escape':
          this.ui.hideAllDialogs();
          break;
        case 'p': case 'P':
          if (this._isGameActive()) this._togglePause();
          break;
        case 'z':
          if (e.ctrlKey && this._isGameActive()) { e.preventDefault(); this._undoMove(); }
          break;
      }
    });
  }

  // ─── Window resize ─────────────────────────────────────────────────────────

  _bindResize() {
    const handler = Utils.debounce(() => {
      if (!this._isGameActive()) return;
      const container = document.getElementById('board-container');
      if (!container) return;
      // Rebuild board with current state
      this.board.init(container, this.game.size);
      this.board.attachEvents((t, r, c) => this._handleHumanMove(t, r, c));
      this._renderFullState();
      this.board.setInteractive(this.game.currentPlayer === 'human' && !this.game.gameOver && !this.isPaused);
    }, 250);
    window.addEventListener('resize', handler);
  }

  // ─── Game lifecycle ────────────────────────────────────────────────────────

  /**
   * Start a brand-new game with currently selected size and difficulty.
   */
  startGame() {
    this._stopTimer();
    this._cancelAI();                  // kill any pending AI callback from previous game
    this._gameId++;                    // invalidate stale AI closures
    this.board.setInteractive(false);  // block clicks on old board during RAF transition
    this.game.init(this.selectedSize, this.selectedDifficulty);
    this.elapsedSeconds = 0;
    this.isPaused       = false;
    this.aiThinking     = false;

    // Update static labels
    this._setText('game-difficulty', this._capitalize(this.selectedDifficulty));
    this._setText('game-size',       `${this.selectedSize}×${this.selectedSize}`);
    this._setText('total-boxes-lbl', this.game.totalBoxes);

    this.ui.showScreen('game');

    // Board must be built after the screen is visible (needs layout dimensions)
    requestAnimationFrame(() => {
      const container = document.getElementById('board-container');
      this.board.init(container, this.selectedSize);
      this.board.attachEvents((t, r, c) => this._handleHumanMove(t, r, c));
      this.board.setInteractive(true);
      this.ui.updateHeader(this.game, 0);
      this.ui.updateTurnBar('human', false);
    });

    this._startTimer();
  }

  // ─── Move handling ─────────────────────────────────────────────────────────

  /**
   * Process a human click / keypress on a line.
   */
  _handleHumanMove(type, row, col) {
    if (this.game.currentPlayer !== 'human') return;
    if (this.game.gameOver) return;
    if (this.isPaused || this.aiThinking) return;
    if (this.game.isLineDrawn(type, row, col)) {
      this.ui.showNotification('That line is already drawn!', 'warning', 1500);
      return;
    }

    this.board.setInteractive(false);
    const completed = this.game.placeLine(type, row, col);

    this.board.drawLine(type, row, col, 'human');
    this._playSound('line');

    if (completed && completed.length > 0) {
      completed.forEach(p => this.board.fillBox(p.row, p.col, 'human'));
      this._playSound('box');
      this.anim.scoreFlash(document.getElementById('score-human'));
      this.anim.floatingLabel(
        document.getElementById('score-human'),
        `+${completed.length}`,
        'var(--human-color)'
      );
    }

    this.ui.updateHeader(this.game, this.elapsedSeconds);

    if (this.game.gameOver) { this._endGame(); return; }

    if (this.game.currentPlayer === 'human') {
      // Extra turn earned
      this.board.setInteractive(true);
      this.ui.updateTurnBar('human', false);
      this.ui.showNotification('Box complete — take another turn!', 'success', 1800);
      this.anim.pulseTurnBadge(document.getElementById('current-turn'));
    } else {
      this._scheduleAI();
    }
  }

  /** Delay AI move slightly for UX realism, then execute. */
  _scheduleAI() {
    const delay  = { easy: 380, medium: 650, hard: 950 }[this.selectedDifficulty] || 600;
    const snapId = this._gameId;           // capture current game's ID
    this.aiThinking = true;
    this.ui.updateTurnBar('ai', false);
    this.anim.pulseTurnBadge(document.getElementById('current-turn'));

    this._aiHandle = setTimeout(() => {
      this._aiHandle = null;
      if (this._gameId !== snapId) return; // game was restarted – discard
      if (!this.game.gameOver && !this.isPaused) this._executeAI();
    }, delay);
  }

  _executeAI() {
    // Guard: ensure it's still AI's turn (prevents acting on stale callbacks)
    if (this.game.currentPlayer !== 'ai' || this.game.gameOver) {
      this.aiThinking = false;
      this.board.setInteractive(true);
      this.ui.updateTurnBar('human', this.isPaused);
      return;
    }

    const move = this.ai.makeMove(this.game, this.selectedDifficulty);
    if (!move) { this._endGame(); return; }

    const completed = this.game.placeLine(move.type, move.row, move.col);

    this.board.drawLine(move.type, move.row, move.col, 'ai');
    this._playSound('line');

    if (completed && completed.length > 0) {
      completed.forEach(p => this.board.fillBox(p.row, p.col, 'ai'));
      this._playSound('box');
      this.anim.scoreFlash(document.getElementById('score-ai'));
      this.anim.floatingLabel(
        document.getElementById('score-ai'),
        `+${completed.length}`,
        'var(--ai-color)'
      );
    }

    this.ui.updateHeader(this.game, this.elapsedSeconds);
    this.aiThinking = false;

    if (this.game.gameOver) { this._endGame(); return; }

    if (this.game.currentPlayer === 'ai') {
      // AI earned an extra turn
      this._scheduleAI();
    } else {
      this.board.setInteractive(true);
      this.ui.updateTurnBar('human', this.isPaused);
      this.anim.pulseTurnBadge(document.getElementById('current-turn'));
    }
  }

  // ─── End-game ──────────────────────────────────────────────────────────────

  _endGame() {
    this._stopTimer();
    this._cancelAI();
    this.board.setInteractive(false);
    this.aiThinking = false;

    const winner = this.game.getWinner();
    this.scores.recordResult(winner, this.game.scores.human, this.game.moveCount, this.elapsedSeconds);

    this._playSound(winner === 'human' ? 'win' : (winner === 'ai' ? 'lose' : 'draw'));

    const dialogDelay = winner === 'human' ? 1600 : 900;
    if (winner === 'human') this.anim.showConfetti();

    setTimeout(() => this.ui.showWinnerDialog(winner, this.game), dialogDelay);
  }

  // ─── Game actions ──────────────────────────────────────────────────────────

  _restartGame() {
    this._stopTimer();
    this._cancelAI();
    this._gameId++;
    this.board.setInteractive(false);
    this.ui.hideAllDialogs();
    this.aiThinking = false;
    this.isPaused   = false;
    this.game.init(this.selectedSize, this.selectedDifficulty);
    this.elapsedSeconds = 0;

    const pauseBtn = document.getElementById('pause-btn');
    if (pauseBtn) pauseBtn.textContent = '⏸ Pause';

    requestAnimationFrame(() => {
      const container = document.getElementById('board-container');
      this.board.init(container, this.selectedSize);
      this.board.attachEvents((t, r, c) => this._handleHumanMove(t, r, c));
      this.board.setInteractive(true);
      this.ui.updateHeader(this.game, 0);
      this.ui.updateTurnBar('human', false);
    });

    this._startTimer();
  }

  _goHome() {
    this._stopTimer();
    this._cancelAI();
    this._gameId++;
    this.board.setInteractive(false);
    this.ui.hideAllDialogs();
    this.aiThinking = false;
    this.isPaused   = false;
    this.ui.showScreen('home');
  }

  _togglePause() {
    this.isPaused = !this.isPaused;
    const btn = document.getElementById('pause-btn');

    if (this.isPaused) {
      this._stopTimer();
      this.board.setInteractive(false);
      if (btn) btn.textContent = '▶ Resume';
      this.ui.updateTurnBar(this.game.currentPlayer, true);
      this.ui.showNotification('Game paused', 'info');
    } else {
      this._startTimer();
      if (btn) btn.textContent = '⏸ Pause';
      this.ui.updateTurnBar(this.game.currentPlayer, false);
      if (this.game.currentPlayer === 'human' && !this.game.gameOver) {
        this.board.setInteractive(true);
      } else if (this.game.currentPlayer === 'ai' && !this.game.gameOver) {
        this._scheduleAI();
      }
      this.ui.showNotification('Game resumed', 'info');
    }
  }

  _undoMove() {
    if (this.game.gameOver || this.aiThinking) return;
    if (this.game.moveHistory.length === 0) {
      this.ui.showNotification('Nothing to undo!', 'warning');
      return;
    }

    const didUndo = this.game.undo();
    if (!didUndo) return;

    // Rebuild board from current state
    const container = document.getElementById('board-container');
    this.board.init(container, this.game.size);
    this.board.attachEvents((t, r, c) => this._handleHumanMove(t, r, c));
    this._renderFullState();
    this.board.setInteractive(this.game.currentPlayer === 'human');
    this.ui.updateHeader(this.game, this.elapsedSeconds);
    this.ui.updateTurnBar(this.game.currentPlayer, this.isPaused);
    this.ui.showNotification('Move undone', 'info');
  }

  // ─── State → board sync ────────────────────────────────────────────────────

  /**
   * Re-draw every drawn line and filled box from the current game state.
   * Called after undo or resize.
   */
  _renderFullState() {
    const N = this.game.size;

    for (let r = 0; r <= N; r++) {
      for (let c = 0; c < N; c++) {
        if (this.game.hLines[r][c]) {
          this.board.drawLine('h', r, c, this.game.hLineOwner[r][c] || 'human');
        }
      }
    }
    for (let r = 0; r < N; r++) {
      for (let c = 0; c <= N; c++) {
        if (this.game.vLines[r][c]) {
          this.board.drawLine('v', r, c, this.game.vLineOwner[r][c] || 'human');
        }
      }
    }
    for (let r = 0; r < N; r++) {
      for (let c = 0; c < N; c++) {
        if (this.game.boxes[r][c]) {
          this.board.fillBox(r, c, this.game.boxes[r][c]);
        }
      }
    }
  }

  // ─── Timer ─────────────────────────────────────────────────────────────────

  _startTimer() {
    this._stopTimer();
    this._timerHandle = setInterval(() => {
      if (!this.isPaused) {
        this.elapsedSeconds++;
        this._setText('game-timer', Utils.formatTime(this.elapsedSeconds));
      }
    }, 1000);
  }

  _stopTimer() {
    if (this._timerHandle) {
      clearInterval(this._timerHandle);
      this._timerHandle = null;
    }
  }

  /** Cancel any pending AI setTimeout to prevent stale callbacks on restart. */
  _cancelAI() {
    if (this._aiHandle) {
      clearTimeout(this._aiHandle);
      this._aiHandle = null;
    }
    this.aiThinking = false;
  }

  // ─── Sound ─────────────────────────────────────────────────────────────────

  _playSound(type) {
    if (!this.soundEnabled) return;
    try {
      if (!this._audioCtx) {
        this._audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      }
      const ctx = this._audioCtx;
      const presets = {
        line: [{ f: 520, t: 0.08, g: 0.12, w: 'sine'     }],
        box:  [{ f: 660, t: 0.06, g: 0.14, w: 'square'   },
               { f: 880, t: 0.12, g: 0.10, w: 'sine'     }],
        win:  [{ f: 523, t: 0.12, g: 0.12, w: 'sine'     },
               { f: 659, t: 0.12, g: 0.12, w: 'sine', d: 0.12 },
               { f: 784, t: 0.25, g: 0.12, w: 'sine', d: 0.24 }],
        lose: [{ f: 330, t: 0.18, g: 0.12, w: 'sawtooth' },
               { f: 220, t: 0.30, g: 0.10, w: 'sawtooth', d: 0.18 }],
        draw: [{ f: 440, t: 0.20, g: 0.10, w: 'triangle' }]
      };
      const notes = presets[type] || presets.line;
      notes.forEach(({ f, t, g, w, d = 0 }) => {
        const osc  = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.type = w;
        osc.frequency.value = f;
        const start = ctx.currentTime + d;
        gain.gain.setValueAtTime(g, start);
        gain.gain.exponentialRampToValueAtTime(0.001, start + t);
        osc.start(start);
        osc.stop(start + t + 0.01);
      });
    } catch (_) { /* AudioContext not available */ }
  }

  _toggleSound() {
    this.soundEnabled = !this.soundEnabled;
    const btn = document.getElementById('sound-btn');
    if (btn) {
      btn.textContent = this.soundEnabled ? '🔊' : '🔇';
      btn.setAttribute('aria-label', this.soundEnabled ? 'Mute sound' : 'Unmute sound');
      btn.setAttribute('aria-pressed', !this.soundEnabled);
    }
    this.ui.showNotification(this.soundEnabled ? 'Sound on' : 'Sound off', 'info', 1200);
  }

  // ─── Helpers ───────────────────────────────────────────────────────────────

  _isGameActive() {
    const gs = document.getElementById('game-screen');
    return gs && gs.classList.contains('active');
  }

  _onBtn(id, handler) {
    const el = document.getElementById(id);
    if (el) el.addEventListener('click', handler);
  }

  _setText(id, value) {
    const el = document.getElementById(id);
    if (el) el.textContent = value;
  }

  _capitalize(str) {
    return str.charAt(0).toUpperCase() + str.slice(1);
  }
}

// ─── Entry point ───────────────────────────────────────────────────────────────

document.addEventListener('DOMContentLoaded', () => {
  window.app = new DotsAndBoxesApp();
});
