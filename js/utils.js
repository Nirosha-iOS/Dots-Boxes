/**
 * @fileoverview Utility functions for Dots & Boxes
 * @module Utils
 */

const Utils = {
  /**
   * Creates a 2D array filled with a default value
   * @param {number} rows
   * @param {number} cols
   * @param {*} defaultVal
   * @returns {Array}
   */
  create2D(rows, cols, defaultVal = null) {
    return Array.from({ length: rows }, () => Array(cols).fill(defaultVal));
  },

  /**
   * Deep clone any JSON-serialisable object
   * @param {*} obj
   * @returns {*}
   */
  deepClone(obj) {
    return JSON.parse(JSON.stringify(obj));
  },

  /**
   * Format seconds to MM:SS string
   * @param {number} seconds
   * @returns {string}
   */
  formatTime(seconds) {
    const m = Math.floor(seconds / 60).toString().padStart(2, '0');
    const s = (seconds % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  },

  /**
   * Persist a value to localStorage
   * @param {string} key
   * @param {*} value
   */
  saveToStorage(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (_) { /* quota exceeded or private mode */ }
  },

  /**
   * Load a value from localStorage
   * @param {string} key
   * @param {*} defaultValue
   * @returns {*}
   */
  loadFromStorage(key, defaultValue = null) {
    try {
      const raw = localStorage.getItem(key);
      return raw !== null ? JSON.parse(raw) : defaultValue;
    } catch (_) {
      return defaultValue;
    }
  },

  /**
   * Fisher-Yates shuffle – returns a new array
   * @param {Array} arr
   * @returns {Array}
   */
  shuffle(arr) {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  },

  /**
   * Clamp a value within [min, max]
   * @param {number} val
   * @param {number} min
   * @param {number} max
   * @returns {number}
   */
  clamp(val, min, max) {
    return Math.max(min, Math.min(max, val));
  },

  /**
   * Random integer in [min, max] inclusive
   * @param {number} min
   * @param {number} max
   * @returns {number}
   */
  randInt(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  },

  /**
   * Debounce a function call
   * @param {Function} fn
   * @param {number} delay - milliseconds
   * @returns {Function}
   */
  debounce(fn, delay) {
    let timer;
    return (...args) => {
      clearTimeout(timer);
      timer = setTimeout(() => fn(...args), delay);
    };
  },

  /**
   * Produce a unique string key for a cell position
   * @param {number} r
   * @param {number} c
   * @returns {string}
   */
  cellKey(r, c) {
    return `${r},${c}`;
  }
};
