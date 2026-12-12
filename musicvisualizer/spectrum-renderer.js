/*
 * Display-only adaptation of drawSpectrum(), heldSpectrum() and
 * SPECTRUM_GUIDES in MaurizioPremici/BeatRenderStudio/spectrum.js:
 * https://github.com/MaurizioPremici/BeatRenderStudio/blob/003d1b7ee10979a4149b60f572e600bc1f54184e/spectrum.js
 *
 * BeatRender source reused for the repository owner's requested widget.
 * The supplied checkout has no separate license for this spectrum.js file;
 * PRISM's MIT notice applies to PRISM, not to this separate renderer.
 * No source from the README's audioMotion research reference is incorporated.
 *
 * Adaptation: caller-supplied {hz, db} points and seconds, per-instance peak
 * state, compact two-line band headings, input validation and responsive
 * Canvas2D backing storage. Original palette, logarithmic grid and filled
 * line style are retained. The 0.28 s hold / 45 dB per second decay now use
 * the full elapsed time, including long frames, instead of capping it at 1 s.
 * This class does not analyze audio, normalize levels or generate frequencies.
 */
(function (root) {
  'use strict';

  const MIN_HZ = 20;
  const MAX_HZ = 20000;
  const FLOOR_DB = -90;
  const LOG_RANGE = Math.log(MAX_HZ / MIN_HZ);
  const HOLD_SECONDS = 0.28;
  const FALL_DB_PER_SECOND = 45;
  const GUIDES = [
    [20, 60, 'SUB'], [60, 200, 'BASS'], [200, 500, 'LOW MID'],
    [500, 2000, 'MID'], [2000, 6000, 'HIGH MID'], [6000, 20000, 'HIGH']
  ];
  const GRID_HZ = [
    20, 30, 40, 50, 60, 70, 80, 90, 100,
    200, 300, 400, 500, 600, 700, 800, 900, 1000,
    2000, 3000, 4000, 5000, 6000, 7000, 8000, 9000, 10000, 20000
  ];
  const MAJOR_HZ = new Set([20, 100, 1000, 10000, 20000]);
  const DEFAULT_COLORS = Object.freeze({spectrumLineColor:'#c2cbd5',spectrumPeakColor:'#72a3cf',
    spectrumFillTopColor:'#a8b7c8',spectrumFillBottomColor:'#727b85'});
  const FONT = '-apple-system, BlinkMacSystemFont, system-ui, sans-serif';

  function displayPoints(input) {
    if (!Array.isArray(input)) return [];
    const points = [];
    let ordered = true;
    for (const point of input) {
      if (!point || !Number.isFinite(point.hz) || point.hz < MIN_HZ || point.hz > MAX_HZ) continue;
      const db = point.db === -Infinity ? FLOOR_DB : point.db;
      if (!Number.isFinite(db)) continue;
      if (points.length && point.hz < points[points.length - 1].hz) ordered = false;
      points.push({ hz: point.hz, db: Math.max(FLOOR_DB, Math.min(0, db)) });
    }
    if (!ordered) points.sort((a, b) => a.hz - b.hz);
    // Keep the strongest value at a repeated frequency without changing input.
    const unique = [];
    for (const point of points) {
      const previous = unique[unique.length - 1];
      if (previous && previous.hz === point.hz) previous.db = Math.max(previous.db, point.db);
      else unique.push(point);
    }
    return unique;
  }

  class BeatSpectrumRenderer {
    /**
     * The host supplies the canvas CSS width/height, independently of its
     * intrinsic pixel dimensions. No DOM nodes, timers or listeners are added.
     * @param {HTMLCanvasElement} canvas
     */
    constructor(canvas) {
      if (!canvas || typeof canvas.getContext !== 'function')
        throw new TypeError('BeatSpectrumRenderer: canvas non valido');
      const context = canvas.getContext('2d', { alpha: false });
      if (!context) throw new Error('Canvas2D non disponibile');
      this.canvas = canvas;
      this.context = context;
      this._peaks = [];
      this._peakClock = null;
      this.colors = {...DEFAULT_COLORS};
      this._current = [];
      this.reset();
    }

    configure(settings = {}) {
      let changed = false;
      for (const key of Object.keys(DEFAULT_COLORS)) {
        if (typeof settings[key] === 'string' && /^#[0-9a-f]{6}$/i.test(settings[key]) && settings[key] !== this.colors[key]) {
          this.colors[key] = settings[key]; changed = true;
        }
      }
      // Repaint immediately, but do not reset/advance peak hold or alter data.
      if (changed) this._paint(this._current);
      return this;
    }

    /**
     * Draw the current measured spectrum. timeSeconds is an absolute,
     * monotonic time in seconds, for example performance.now() / 1000.
     * Empty input, invalid time or active=false clears both traces immediately.
     * @param {Array<{hz:number, db:number}>} points
     * @param {number} timeSeconds
     * @param {boolean} active
     */
    draw(points, timeSeconds, active = true) {
      if (active === false || !Number.isFinite(timeSeconds)) return this.reset();
      const current = displayPoints(points);
      if (!current.length) return this.reset();
      if (this._peakClock !== null && timeSeconds < this._peakClock) {
        this._peaks = []; // A seek or restarted clock cannot inherit old peaks.
        this._peakClock = null;
      }
      const seconds = this._peakClock === null ? 0 : Math.max(0, timeSeconds - this._peakClock);
      const previous = this._peaks;
      this._peaks = current.map((point, index) => {
        const old = previous[index];
        if (!old || old.hz !== point.hz || point.db >= old.db)
          return { hz: point.hz, db: point.db, hold: HOLD_SECONDS };
        const hold = Math.max(0, old.hold - seconds);
        const fall = Math.max(0, seconds - old.hold) * FALL_DB_PER_SECOND;
        return { hz: point.hz, db: Math.max(point.db, old.db - fall), hold };
      });
      this._peakClock = timeSeconds;
      this._current = current;
      this._paint(current);
      return this;
    }

    /** Clear retained peaks and repaint the empty grid, without waiting a frame. */
    reset() {
      this._peaks = [];
      this._peakClock = null;
      this._current = [];
      this._paint([]);
      return this;
    }

    _paint(points) {
      const c = this.context;
      const width = this.canvas.clientWidth;
      const height = this.canvas.clientHeight;
      if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
        // A hidden canvas must not retain a stale visible trace when reopened.
        c.setTransform(1, 0, 0, 1, 0, 0);
        c.fillStyle = '#181818';
        c.fillRect(0, 0, this.canvas.width || 0, this.canvas.height || 0);
        return;
      }
      const reportedRatio = Number.isFinite(root.devicePixelRatio) ? root.devicePixelRatio : 1;
      const ratio = Math.min(2, Math.max(1, reportedRatio));
      const pixelWidth = Math.max(1, Math.round(width * ratio));
      const pixelHeight = Math.max(1, Math.round(height * ratio));
      if (this.canvas.width !== pixelWidth) this.canvas.width = pixelWidth;
      if (this.canvas.height !== pixelHeight) this.canvas.height = pixelHeight;
      c.setTransform(ratio, 0, 0, ratio, 0, 0);
      c.globalAlpha = 1;
      c.globalCompositeOperation = 'source-over';
      c.fillStyle = '#181818';
      c.fillRect(0, 0, width, height);
      c.textBaseline = 'middle';
      c.lineJoin = 'round';
      c.lineCap = 'butt';
      c.lineWidth = 1 / ratio;

      const x = 37;
      const plotWidth = Math.max(1, width - x - 12);
      const position = hz => x + plotWidth * Math.log(hz / MIN_HZ) / LOG_RANGE;
      const headingSize = width < 360 ? 9.5 : 10;
      c.font = headingSize + 'px ' + FONT;
      const headings = GUIDES.map(([low, high, name]) => {
        const left = position(low), right = position(high);
        const lines = name.includes(' ') && c.measureText(name).width > right - left - 6
          ? name.split(' ') : [name];
        return { left, right, lines };
      });
      const stacked = headings.some(heading => heading.lines.length > 1);
      const y = stacked ? 28 : 22;
      const plotHeight = Math.max(1, height - y - 24);
      const level = db => y + plotHeight * (-db / 90);

      c.fillStyle = '#858585';
      c.textAlign = 'center';
      for (const heading of headings) {
        const center = (heading.left + heading.right) / 2;
        heading.lines.forEach((text, index) => {
          const baseline = heading.lines.length > 1 ? 8 + 11 * index : (stacked ? 14 : 10);
          // Keep LOW/HIGH with MID even when the platform's fallback font is
          // wider. The small horizontal fit preserves the complete band name.
          c.fillText(text, center, baseline, Math.max(1, heading.right - heading.left - 4));
        });
      }
      c.font = '10px ' + FONT;
      c.textAlign = 'right';
      c.fillStyle = '#858585';
      c.fillText('dBFS', x - 5, stacked ? 14 : 10, x - 7);

      for (let db = FLOOR_DB; db <= 0; db += 15) {
        const yy = level(db);
        c.strokeStyle = '#ffffff18';
        c.beginPath();
        c.moveTo(x, yy);
        c.lineTo(x + plotWidth, yy);
        c.stroke();
        c.fillStyle = '#a5a5a5';
        c.textAlign = 'right';
        c.fillText(String(db), x - 5, yy);
      }
      for (const frequency of GRID_HZ) {
        const xx = position(frequency);
        c.strokeStyle = MAJOR_HZ.has(frequency) ? '#ffffff24' : '#ffffff09';
        c.beginPath();
        c.moveTo(xx, y);
        c.lineTo(xx, y + plotHeight);
        c.stroke();
      }
      const labels = width < 260 ? [20, 100, 1000, 20000]
        : width < 500 ? [20, 100, 500, 2000, 20000]
        : [20, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000];
      for (const frequency of labels) {
        c.textAlign = frequency === MAX_HZ ? 'right' : frequency === MIN_HZ ? 'left' : 'center';
        c.fillStyle = '#a5a5a5';
        c.fillText(frequency >= 1000 ? frequency / 1000 + 'k' : String(frequency),
          position(frequency), y + plotHeight + 12);
      }

      if (points.length) {
        c.save();
        c.beginPath();
        c.rect(x, y, plotWidth, plotHeight);
        c.clip();
        const trace = values => {
          values.forEach((point, index) => {
            if (index) c.lineTo(position(point.hz), level(point.db));
            else c.moveTo(position(point.hz), level(point.db));
          });
        };
        c.beginPath();
        trace(points);
        c.lineTo(position(points[points.length - 1].hz), y + plotHeight);
        c.lineTo(position(points[0].hz), y + plotHeight);
        c.closePath();
        const gradient = c.createLinearGradient(0, y, 0, y + plotHeight);
        gradient.addColorStop(0, this.colors.spectrumFillTopColor+'aa');
        gradient.addColorStop(1, this.colors.spectrumFillBottomColor+'20');
        c.fillStyle = gradient;
        c.fill();
        c.beginPath();
        trace(points);
        c.strokeStyle = this.colors.spectrumLineColor;
        c.lineWidth = 1.3;
        c.stroke();
        c.beginPath();
        trace(this._peaks);
        c.strokeStyle = this.colors.spectrumPeakColor+'88';
        c.lineWidth = 0.85;
        c.stroke();
        c.restore();
      }
      c.strokeStyle = '#444';
      c.lineWidth = 1;
      c.strokeRect(x, y, plotWidth, plotHeight);
    }
  }

  root.BeatSpectrumRenderer = BeatSpectrumRenderer;
  if (typeof module === 'object' && module.exports) module.exports = BeatSpectrumRenderer;
})(typeof globalThis !== 'undefined' ? globalThis : this);
