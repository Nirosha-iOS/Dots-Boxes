/**
 * @fileoverview Board rendering and interaction via inline SVG
 * @module BoardRenderer
 *
 * Rendering layers (SVG groups, back-to-front):
 *   1. boxes-group  – coloured fills for completed cells
 *   2. lines-group  – drawn / undrawn game lines
 *   3. hit-group    – invisible wide hit targets for clicks / keyboard
 *   4. dots-group   – foreground dot circles
 *   5. labels-group – "H" / "S" text inside completed boxes
 */
class BoardRenderer {
  constructor() {
    this.container   = null;
    this.svg         = null;
    this.size        = 5;
    this.cellSize    = 60;
    this.dotRadius   = 6;
    this.lineStroke  = 4;
    this.padding     = 28;
    this._els        = {};   // element cache keyed by 'h-r-c', 'v-r-c', 'box-r-c'
    this._groups     = {};
  }

  // ─── Public ────────────────────────────────────────────────────────────────

  /**
   * (Re)build the SVG for a game of size N × N.
   * Must be called after the container has a non-zero layout size.
   * @param {HTMLElement} container
   * @param {number}      size       – N
   */
  init(container, size) {
    this.container = container;
    this.size      = size;
    this._els      = {};
    this._groups   = {};
    this._calcCell();
    this._buildSVG();
  }

  /**
   * Attach click / keyboard / hover handlers to hit targets.
   * @param {Function} onMove – callback(type, row, col)
   */
  attachEvents(onMove) {
    const hg = this._groups.hit;
    if (!hg) return;

    const dispatch = (el) => {
      if (!el || !el.dataset.type) return;
      onMove(el.dataset.type, +el.dataset.row, +el.dataset.col);
    };

    hg.addEventListener('click', e => dispatch(e.target.closest('[data-type]')));
    hg.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        dispatch(e.target.closest('[data-type]'));
      }
    });
    hg.addEventListener('pointerover', e => {
      const t = e.target.closest('[data-type]');
      if (!t) return;
      const el = this._lineEl(t.dataset.type, +t.dataset.row, +t.dataset.col);
      if (el && el.classList.contains('undrawn')) el.classList.add('hover');
    });
    hg.addEventListener('pointerout', e => {
      const t = e.target.closest('[data-type]');
      if (!t) return;
      const el = this._lineEl(t.dataset.type, +t.dataset.row, +t.dataset.col);
      if (el) el.classList.remove('hover');
    });
  }

  /**
   * Mark a line as drawn and apply the correct player class.
   * @param {string} type   – 'h'|'v'
   * @param {number} row
   * @param {number} col
   * @param {string} player – 'human'|'ai'
   */
  drawLine(type, row, col, player) {
    const el = this._lineEl(type, row, col);
    if (!el) return;
    el.classList.remove('undrawn', 'hover');
    el.classList.add('drawn', `drawn-${player}`);
  }

  /**
   * Fill a box and display the owner label.
   * @param {number} row
   * @param {number} col
   * @param {string} owner – 'human'|'ai'
   */
  fillBox(row, col, owner) {
    const entry = this._els[`box-${row}-${col}`];
    if (!entry) return;
    const color = owner === 'human' ? 'var(--human-box)' : 'var(--ai-box)';
    entry.rect.setAttribute('fill', color);
    entry.rect.classList.add('box-filled', `box-${owner}`);
    entry.text.textContent = owner === 'human' ? 'U' : 'S';
    entry.text.setAttribute('fill', owner === 'human' ? 'var(--human-color)' : 'var(--ai-color)');
    entry.text.style.display = '';
  }

  /**
   * Enable or disable all hit targets.
   * @param {boolean} enabled
   */
  setInteractive(enabled) {
    const hg = this._groups.hit;
    if (!hg) return;
    hg.style.pointerEvents = enabled ? 'auto' : 'none';
    hg.style.cursor        = enabled ? 'pointer' : 'default';
  }

  /**
   * Recalculate dimensions and rebuild the board (call on window resize).
   */
  resize() {
    this._calcCell();
    this._buildSVG();
  }

  // ─── Private: dimension calc ───────────────────────────────────────────────

  _calcCell() {
    const N  = this.size;
    const cw = this.container.clientWidth  || 500;
    const ch = this.container.clientHeight || 500;
    const avail = Math.min(cw, ch) - this.padding * 2;
    this.cellSize   = Utils.clamp(Math.floor(avail / N), 18, 90);
    this.dotRadius  = Utils.clamp(Math.round(this.cellSize / 8), 3, 8);
    this.lineStroke = Utils.clamp(Math.round(this.cellSize / 14), 2, 6);
  }

  // ─── Private: SVG construction ─────────────────────────────────────────────

  _buildSVG() {
    const N     = this.size;
    const total = N * this.cellSize + this.padding * 2;

    this.container.innerHTML = '';

    this.svg = this._svgEl('svg');
    this.svg.setAttribute('width',   total);
    this.svg.setAttribute('height',  total);
    this.svg.setAttribute('viewBox', `0 0 ${total} ${total}`);
    this.svg.setAttribute('aria-label', 'Dots and Boxes game board');
    this.svg.style.maxWidth  = '100%';
    this.svg.style.maxHeight = '100%';
    this.svg.style.display   = 'block';
    this.svg.style.margin    = 'auto';

    // Layer order matters (painter's algorithm)
    this._groups.boxes  = this._addGroup('boxes-group');
    this._groups.lines  = this._addGroup('lines-group');
    this._groups.hit    = this._addGroup('hit-group');
    this._groups.dots   = this._addGroup('dots-group');
    this._groups.labels = this._addGroup('labels-group');

    this._buildBoxes();
    this._buildLines();
    this._buildDots();

    this.container.appendChild(this.svg);
  }

  _svgEl(tag) {
    return document.createElementNS('http://www.w3.org/2000/svg', tag);
  }

  _addGroup(id) {
    const g = this._svgEl('g');
    g.setAttribute('id', id);
    this.svg.appendChild(g);
    return g;
  }

  /** Pixel position of dot (r, c). */
  _pos(r, c) {
    return {
      x: this.padding + c * this.cellSize,
      y: this.padding + r * this.cellSize
    };
  }

  // ─── Build boxes ───────────────────────────────────────────────────────────

  _buildBoxes() {
    const N   = this.size;
    const cs  = this.cellSize;
    const fs  = Math.max(10, Math.round(cs * 0.38));

    for (let r = 0; r < N; r++) {
      for (let c = 0; c < N; c++) {
        const { x, y } = this._pos(r, c);

        const rect = this._svgEl('rect');
        rect.setAttribute('x',      x + 1);
        rect.setAttribute('y',      y + 1);
        rect.setAttribute('width',  cs - 2);
        rect.setAttribute('height', cs - 2);
        rect.setAttribute('fill',   'transparent');
        rect.setAttribute('class',  'box-cell');
        this._groups.boxes.appendChild(rect);

        const text = this._svgEl('text');
        text.setAttribute('x',                  x + cs / 2);
        text.setAttribute('y',                  y + cs / 2);
        text.setAttribute('text-anchor',         'middle');
        text.setAttribute('dominant-baseline',   'central');
        text.setAttribute('class',               'box-label');
        text.setAttribute('font-size',           fs);
        text.setAttribute('font-weight',         '700');
        text.style.display = 'none';
        this._groups.labels.appendChild(text);

        this._els[`box-${r}-${c}`] = { rect, text };
      }
    }
  }

  // ─── Build lines ───────────────────────────────────────────────────────────

  _buildLines() {
    const N   = this.size;
    const hp  = Math.max(10, Math.round(this.cellSize * 0.28)); // hit padding
    const sw  = this.lineStroke;

    // Horizontal lines: rows 0..N, cols 0..N-1
    for (let r = 0; r <= N; r++) {
      for (let c = 0; c < N; c++) {
        const p1 = this._pos(r, c);
        const p2 = this._pos(r, c + 1);

        const line = this._svgEl('line');
        line.setAttribute('x1',           p1.x);
        line.setAttribute('y1',           p1.y);
        line.setAttribute('x2',           p2.x);
        line.setAttribute('y2',           p2.y);
        line.setAttribute('stroke-width', sw);
        line.setAttribute('stroke-linecap', 'round');
        line.setAttribute('class',        'game-line undrawn');
        this._groups.lines.appendChild(line);

        const hit = this._svgEl('rect');
        hit.setAttribute('x',        p1.x);
        hit.setAttribute('y',        p1.y - hp / 2);
        hit.setAttribute('width',    p2.x - p1.x);
        hit.setAttribute('height',   hp);
        hit.setAttribute('fill',     'transparent');
        hit.setAttribute('data-type', 'h');
        hit.setAttribute('data-row',  r);
        hit.setAttribute('data-col',  c);
        hit.setAttribute('tabindex',  '0');
        hit.setAttribute('role',      'button');
        hit.setAttribute('aria-label', `horizontal line row ${r} col ${c}`);
        this._groups.hit.appendChild(hit);

        this._els[`h-${r}-${c}`] = line;
      }
    }

    // Vertical lines: rows 0..N-1, cols 0..N
    for (let r = 0; r < N; r++) {
      for (let c = 0; c <= N; c++) {
        const p1 = this._pos(r, c);
        const p2 = this._pos(r + 1, c);

        const line = this._svgEl('line');
        line.setAttribute('x1',           p1.x);
        line.setAttribute('y1',           p1.y);
        line.setAttribute('x2',           p2.x);
        line.setAttribute('y2',           p2.y);
        line.setAttribute('stroke-width', sw);
        line.setAttribute('stroke-linecap', 'round');
        line.setAttribute('class',        'game-line undrawn');
        this._groups.lines.appendChild(line);

        const hit = this._svgEl('rect');
        hit.setAttribute('x',        p1.x - hp / 2);
        hit.setAttribute('y',        p1.y);
        hit.setAttribute('width',    hp);
        hit.setAttribute('height',   p2.y - p1.y);
        hit.setAttribute('fill',     'transparent');
        hit.setAttribute('data-type', 'v');
        hit.setAttribute('data-row',  r);
        hit.setAttribute('data-col',  c);
        hit.setAttribute('tabindex',  '0');
        hit.setAttribute('role',      'button');
        hit.setAttribute('aria-label', `vertical line row ${r} col ${c}`);
        this._groups.hit.appendChild(hit);

        this._els[`v-${r}-${c}`] = line;
      }
    }
  }

  // ─── Build dots ────────────────────────────────────────────────────────────

  _buildDots() {
    const N = this.size;
    for (let r = 0; r <= N; r++) {
      for (let c = 0; c <= N; c++) {
        const { x, y } = this._pos(r, c);
        const circle = this._svgEl('circle');
        circle.setAttribute('cx',    x);
        circle.setAttribute('cy',    y);
        circle.setAttribute('r',     this.dotRadius);
        circle.setAttribute('class', 'dot');
        this._groups.dots.appendChild(circle);
      }
    }
  }

  // ─── Internal helpers ──────────────────────────────────────────────────────

  _lineEl(type, row, col) {
    return this._els[`${type}-${row}-${col}`] || null;
  }
}
