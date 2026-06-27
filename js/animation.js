/**
 * @fileoverview Visual effect & animation helpers
 * @module AnimationManager
 *
 * All animations are CSS-class-based where possible so the browser
 * can use its compositor thread (no forced layout / reflow).
 */
class AnimationManager {
  constructor() {
    this._confettiEl = this._makeConfettiEl();
  }

  // ─── Confetti ──────────────────────────────────────────────────────────────

  /**
   * Burst a rain of confetti pieces across the screen for ~4 seconds.
   */
  showConfetti() {
    const el = this._confettiEl;
    el.innerHTML = '';

    const palette = [
      '#22c55e', '#facc15', '#3b82f6', '#ef4444',
      '#a855f7', '#f97316', '#06b6d4', '#ec4899'
    ];
    const shapes = ['square', 'circle', 'ribbon'];

    for (let i = 0; i < 130; i++) {
      const p = document.createElement('div');
      p.className = `confetti-piece ${shapes[i % shapes.length]}`;
      p.style.cssText = [
        `left:${Math.random() * 100}vw`,
        `animation-delay:${(Math.random() * 2).toFixed(2)}s`,
        `animation-duration:${(Math.random() * 2 + 2.5).toFixed(2)}s`,
        `background:${palette[i % palette.length]}`,
        `transform:rotate(${Math.random() * 360}deg) scale(${0.6 + Math.random() * 0.8})`
      ].join(';');
      el.appendChild(p);
    }

    el.style.display = 'block';
    setTimeout(() => { el.style.display = 'none'; el.innerHTML = ''; }, 5000);
  }

  // ─── Score bump ────────────────────────────────────────────────────────────

  /**
   * Briefly scale-pulse a score element.
   * @param {HTMLElement} el
   */
  scoreFlash(el) {
    if (!el) return;
    el.classList.remove('score-bump');
    // Force reflow so the animation restarts if called quickly
    void el.offsetWidth;
    el.classList.add('score-bump');
    const cleanup = () => el.classList.remove('score-bump');
    el.addEventListener('animationend', cleanup, { once: true });
  }

  // ─── Button ripple ─────────────────────────────────────────────────────────

  /**
   * Ink-ripple effect originating from the click point.
   * @param {HTMLElement} button
   * @param {MouseEvent}  event
   */
  ripple(button, event) {
    const span = document.createElement('span');
    span.className = 'ripple';
    const rect = button.getBoundingClientRect();
    span.style.left = `${event.clientX - rect.left}px`;
    span.style.top  = `${event.clientY - rect.top}px`;
    button.appendChild(span);
    span.addEventListener('animationend', () => span.remove(), { once: true });
  }

  // ─── Turn indicator ────────────────────────────────────────────────────────

  /**
   * Pulse the turn indicator badge when the active player changes.
   * @param {HTMLElement} el
   */
  pulseTurnBadge(el) {
    if (!el) return;
    el.classList.remove('turn-pulse');
    void el.offsetWidth;
    el.classList.add('turn-pulse');
    el.addEventListener('animationend', () => el.classList.remove('turn-pulse'), { once: true });
  }

  // ─── Floating "+1" score pop ───────────────────────────────────────────────

  /**
   * Show a floating "+N" label that drifts upward and fades out.
   * @param {HTMLElement} anchor  – element to float above
   * @param {string}      label   – text to display e.g. "+2"
   * @param {string}      color   – CSS colour string
   */
  floatingLabel(anchor, label, color) {
    if (!anchor) return;
    const rect = anchor.getBoundingClientRect();
    const el   = document.createElement('div');
    el.className = 'floating-label';
    el.textContent = label;
    el.style.cssText = `
      left:${rect.left + rect.width / 2}px;
      top:${rect.top}px;
      color:${color};
    `;
    document.body.appendChild(el);
    el.addEventListener('animationend', () => el.remove(), { once: true });
  }

  // ─── Private ───────────────────────────────────────────────────────────────

  _makeConfettiEl() {
    const el = document.createElement('div');
    el.id = 'confetti-container';
    el.style.display = 'none';
    el.setAttribute('aria-hidden', 'true');
    document.body.appendChild(el);
    return el;
  }
}
