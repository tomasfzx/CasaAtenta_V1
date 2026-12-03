const MIN = 60 * 1000;
const HORA = 60 * MIN;
const DIA = 24 * HORA;

class Relogio {
  constructor(startMs) { this.t = startMs; }
  now() { return this.t; }
  advance(ms) { this.t += ms; }
};

const Utils = {
  minuteOfDay(t) { const d = new Date(t); return d.getHours() * 60 + d.getMinutes(); },
  hour(t) { return new Date(t).getHours(); },
  pad(n) { return String(n).padStart(2, '0'); },
  dayKey(t) {
    const d = new Date(t);
    return `${d.getFullYear()}-${Utils.pad(d.getMonth() + 1)}-${Utils.pad(d.getDate())}`;
  },
  startOfDay(t) { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); },
  isWeekend(t) { const g = new Date(t).getDay(); return g === 0 || g === 6; },
  parseHM(s) { const [h, m] = s.split(':').map(Number); return h * 60 + m; },
  fmtHM(min) {
    if (min == null || isNaN(min)) return '—';
    min = Math.round(min);
    return `${Utils.pad(Math.floor(min / 60) % 24)}:${Utils.pad(min % 60)}`;
  },
  fmtTime(t) { return Utils.fmtHM(Utils.minuteOfDay(t)); },
  inWindow(min, start, end) { return start < end ? (min >= start && min < end) : (min >= start || min < end); },
  rng(seed) {
    let s = seed >>> 0;
    return () => {
      s = (s + 0x6D2B79F5) >>> 0;
      let r = Math.imul(s ^ (s >>> 15), 1 | s);
      r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
      return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
    };
  },
  mean(a) { return a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0; },
  std(a) {
    if (a.length < 2) return 0;
    const m = Utils.mean(a);
    return Math.sqrt(a.reduce((s, x) => s + (x - m) ** 2, 0) / (a.length - 1));
  },
  esc(s) {
    return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  },
};
