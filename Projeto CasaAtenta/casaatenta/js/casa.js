const DIVISOES = ['quarto', 'corredor', 'wc', 'sala'];

const DISPOSITIVOS = [
  { id: 'sensor_quarto',   type: 'motion',  room: 'quarto',   model: 'Aqara Motion P1' },
  { id: 'sensor_corredor', type: 'motion',  room: 'corredor', model: 'Aqara Motion P1' },
  { id: 'sensor_wc',       type: 'motion',  room: 'wc',       model: 'Aqara Motion P1' },
  { id: 'sensor_sala',     type: 'motion',  room: 'sala',     model: 'Aqara Motion P1' },
  { id: 'porta_entrada',   type: 'contact', room: 'corredor', model: 'Sensor de contacto Zigbee' },
  { id: 'tapete_cama',     type: 'bed',     room: 'quarto',   model: 'Tapete de presença Zigbee' },
  { id: 'luz_quarto',      type: 'light',   room: 'quarto',   model: 'Luz LED Zigbee (atuador)' },
  { id: 'luz_corredor',    type: 'light',   room: 'corredor', model: 'Luz LED Zigbee (atuador)' },
  { id: 'tomada_chaleira', type: 'plug',    room: 'sala',     model: 'Tomada Zigbee com medição (opcional)' },
];

class Casa {
  constructor(bus, clock, opts) {
    this.bus = bus;
    this.clock = clock;
    this.opts = opts;
    this.plans = new Map();
    this.overlay = new Map();
    this.forced = null;
    this.visitor = false;

    this.room = 'quarto';
    this.inBed = true;
    this.goalKey = 'quarto*';
    this.route = [];
    this.seg = { room: 'quarto', act: 'sleep' };
    this.doorCloseAt = null;

    const r = Utils.rng(opts.seed + 999);
    this.dev = {};
    for (const d of DISPOSITIVOS) {
      this.dev[d.id] = {
        ...d,
        alive: true,
        battery: ['light', 'plug'].includes(d.type) ? null : Math.round(65 + r() * 35),
        occupancy: false, lastMotion: -Infinity, lastReport: -Infinity,
        contact: true, state: 'OFF', brightness: 0, color_temp: 454, power: 0, energy: 0,
        lux: 0,
      };
    }
    this.dev.tapete_cama.occupancy = true;
    this.moved = new Set();

    bus.subscribe('zigbee2mqtt/+/set', (topic, p) => this.onSet(topic.split('/')[1], p));
  }

  dayIndex(t) { return Math.round((Utils.startOfDay(t) - Utils.startOfDay(this.opts.simStart)) / DIA); }

  planFor(t) {
    const key = Utils.dayKey(t);
    if (!this.plans.has(key)) {
      this.plans.set(key, this.genPlan(t));
      if (this.plans.size > 4) this.plans.delete(this.plans.keys().next().value);
    }
    return this.plans.get(key);
  }

  genPlan(t) {
    const di = this.dayIndex(t);
    const r = Utils.rng(this.opts.seed * 7919 + di * 104729);
    const ri = (a, b) => Math.round(a + r() * (b - a));
    const we = Utils.isWeekend(t);
    const decline = this.opts.declineFromDay != null && di >= this.opts.declineFromDay;

    const P = new Array(1440);
    const fill = (a, b, seg, keepOut = false) => {
      for (let m = Math.max(0, a); m < Math.min(1440, b); m++) {
        if (keepOut && P[m] && P[m].act === 'out') continue;
        P[m] = seg;
      }
    };
    const SLEEP = { room: 'quarto', act: 'sleep' };

    const perfil = this.opts.perfil || { acordar: 450, deitar: 1365, idasNoite: 0.9, saidas: 0.75 };
    const wake = perfil.acordar + ri(-25, 25) + (we ? 30 : 0) + (decline ? 20 : 0);
    const bed = perfil.deitar + ri(-25, 25);

    fill(0, wake, SLEEP);
    const lambda = decline ? perfil.idasNoite + 1.7 : perfil.idasNoite;
    let n = 0; { let L = Math.exp(-lambda), p = 1; do { n++; p *= r(); } while (p > L); n--; }
    for (let i = 0; i < n; i++) {
      const t0 = Math.round(50 + r() * (wake - 110));
      fill(t0, t0 + ri(4, 9), { room: 'wc', act: 'active', trip: true });
    }

    let m = wake;
    fill(m, m + 3, { room: 'quarto', act: 'active' }); m += 3;
    fill(m, m + 12, { room: 'wc', act: 'active' }); m += 12;
    fill(m, m + 3, { room: 'sala', act: 'active', kettle: true }); m += 3;
    fill(m, m + 25, { room: 'sala', act: 'active' }); m += 25;
    fill(m, 1440, { room: 'sala', act: 'still' });

    const outProb = (we ? perfil.saidas * 0.6 : perfil.saidas) * (decline ? 0.45 : 1);
    if (r() < outProb) { const s = ri(600, 650); fill(s, s + ri(60, 130), { room: 'fora', act: 'out' }); }

    const lunch = ri(735, 765);
    fill(lunch, lunch + ri(30, 45), { room: 'sala', act: 'active' }, true);
    if (!decline || r() < 0.5) {
      const tea = ri(940, 980);
      fill(tea, tea + 3, { room: 'sala', act: 'active', kettle: true }, true);
      fill(tea + 3, tea + 18, { room: 'sala', act: 'active' }, true);
    }
    const dinner = ri(1155, 1185);
    fill(dinner, dinner + ri(30, 40), { room: 'sala', act: 'active' }, true);

    for (let v = wake + ri(120, 170); v < bed - 60; v += ri(150, 220)) {
      fill(v, v + ri(4, 8), { room: 'wc', act: 'active' }, true);
    }

    fill(bed - 25, bed - 15, { room: 'wc', act: 'active' });
    fill(bed - 15, bed, { room: 'quarto', act: 'active' });
    fill(bed, 1440, SLEEP);
    return P;
  }

  segmentAt(t) {
    if (this.forced) return this.forced;
    const abs = Math.floor(t / MIN);
    if (this.overlay.has(abs)) return this.overlay.get(abs);
    return this.planFor(t)[Utils.minuteOfDay(t)];
  }

  planRoute(to, wantsBed) {
    const r = [];
    let cur = this.room;
    if (this.inBed && !(to === 'quarto' && wantsBed)) r.push('quarto');
    if (cur !== to) {
      if (cur === 'fora') { r.push('porta'); cur = 'corredor'; }
      else if (cur !== 'corredor') { r.push('corredor'); cur = 'corredor'; }
      if (to === 'fora') { r.push('porta'); r.push('fora'); }
      else if (to !== 'corredor') r.push(to);
    }
    if (wantsBed && !this.inBed) r.push('cama');
    return r;
  }

  step() {
    const t = this.clock.now();
    this.seg = this.segmentAt(t);
    const wantRoom = this.seg.act === 'out' ? 'fora' : this.seg.room;
    const wantsBed = this.seg.act === 'sleep';
    const goalKey = wantRoom + (wantsBed ? '*' : '');
    if (goalKey !== this.goalKey) { this.goalKey = goalKey; this.route = this.planRoute(wantRoom, wantsBed); }

    this.moved.clear();
    if (this.doorCloseAt && t >= this.doorCloseAt) { this.doorCloseAt = null; this.setContact(true); }

    if (this.route.length) {
      const tok = this.route.shift();
      if (tok === 'porta') { this.room = 'corredor'; this.setBed(false); this.setContact(false); this.doorCloseAt = t + MIN; this.moved.add('corredor'); }
      else if (tok === 'fora') { this.room = 'fora'; }
      else if (tok === 'cama') { this.room = 'quarto'; this.setBed(true); this.moved.add('quarto'); }
      else { this.room = tok; this.setBed(false); this.moved.add(tok); }
    } else if (this.room !== 'fora') {
      const prob = { active: 0.85, still: 0.3, sleep: 0.0, fallen: 0.0 }[this.seg.act] ?? 0.3;
      if (this.rand() < prob) this.moved.add(this.room);
    }
    if (this.visitor) {
      if (this.rand() < 0.7) this.moved.add('sala');
      if (this.rand() < 0.08) this.moved.add('corredor');
    }

    const kettleOn = !!this.seg.kettle && this.room === 'sala' && !this.route.length;
    const plug = this.dev.tomada_chaleira;
    const power = kettleOn ? 1850 + Math.round(this.rand() * 100) : 0;
    if ((power > 0) !== (plug.power > 0)) {
      plug.power = power;
      this.report(plug, { state: plug.state, power, energy: +plug.energy.toFixed(3) });
    }
    if (power) plug.energy += power / 60000;

    for (const id of ['sensor_quarto', 'sensor_corredor', 'sensor_wc', 'sensor_sala']) {
      const s = this.dev[id];
      s.lux = this.computeLux(s.room, t);
      if (!s.alive) { s.occupancy = false; continue; }
      if (this.moved.has(s.room)) {
        s.occupancy = true; s.lastMotion = t;
        this.report(s, this.motionPayload(s));
      } else if (s.occupancy && t - s.lastMotion >= 2 * MIN) {
        s.occupancy = false;
        this.report(s, this.motionPayload(s));
      }
    }

    for (const d of Object.values(this.dev)) {
      if (d.alive && t - d.lastReport >= 50 * MIN) this.report(d, this.fullPayload(d));
    }
  }

  rand() { this._r = this._r || Utils.rng(this.opts.seed + 12345); return this._r(); }

  daylight(t) {
    const m = Utils.minuteOfDay(t);
    const rise = 460, set = 1040, ramp = 40;
    if (m < rise - ramp || m > set + ramp) return 0;
    if (m < rise + ramp) return (m - (rise - ramp)) / (2 * ramp);
    if (m > set - ramp) return ((set + ramp) - m) / (2 * ramp);
    return 1;
  }

  computeLux(room, t) {
    const max = { quarto: 180, corredor: 60, wc: 90, sala: 300 }[room];
    const dl = this.daylight(t);
    let lux = 1 + dl * max;
    const lamp = this.room === room && !this.inBed && !this.seg.trip && !['fallen', 'sleep'].includes(this.seg.act) && dl < 0.5;
    if (lamp) lux += 160;
    if (room === 'quarto' && this.dev.luz_quarto.state === 'ON') lux += this.dev.luz_quarto.brightness / 254 * 60;
    if (room === 'corredor' && this.dev.luz_corredor.state === 'ON') lux += this.dev.luz_corredor.brightness / 254 * 70;
    if (room === 'wc' && this.dev.luz_corredor.state === 'ON') lux += 6;
    return Math.round(lux);
  }

  motionPayload(s) {
    return { occupancy: s.occupancy, illuminance: s.lux, battery: Math.round(s.battery), linkquality: this.lq() };
  }

  fullPayload(d) {
    switch (d.type) {
      case 'motion': return this.motionPayload(d);
      case 'contact': return { contact: d.contact, battery: Math.round(d.battery), linkquality: this.lq() };
      case 'bed': return { occupancy: d.occupancy, battery: Math.round(d.battery), linkquality: this.lq() };
      case 'light': return { state: d.state, brightness: d.brightness, color_temp: d.color_temp, linkquality: this.lq() };
      case 'plug': return { state: d.state, power: d.power, energy: +d.energy.toFixed(3), linkquality: this.lq() };
    }
  }

  lq() { return 90 + Math.round(this.rand() * 120); }

  report(d, payload) {
    if (!d.alive) return;
    d.lastReport = this.clock.now();
    if (d.battery != null) d.battery = Math.max(0, d.battery - 0.00015);
    this.bus.publish(`zigbee2mqtt/${d.id}`, payload);
  }

  setBed(occ) {
    const b = this.dev.tapete_cama;
    if (this.inBed === occ) return;
    this.inBed = occ;
    b.occupancy = occ;
    this.report(b, this.fullPayload(b));
  }

  setContact(closed) {
    const d = this.dev.porta_entrada;
    d.contact = closed;
    this.report(d, this.fullPayload(d));
  }

  onSet(id, p) {
    const d = this.dev[id];
    if (!d || !d.alive) { Debug.aviso('casa', `comando para ${id} ignorado (dispositivo inexistente ou desligado)`); return; }
    Debug.log('casa', `${id} recebeu comando`, p);
    if (d.type === 'light') {
      if (p.state) d.state = p.state;
      if (p.brightness != null) d.brightness = p.brightness;
      if (p.color_temp != null) d.color_temp = p.color_temp;
      if (d.state === 'OFF') d.brightness = 0;
      this.report(d, this.fullPayload(d));
    }
  }

  scenarioNightTrip() {
    const abs = Math.floor(this.clock.now() / MIN);
    for (let i = 1; i <= 6; i++) this.overlay.set(abs + i, { room: 'wc', act: 'active', trip: true });
    Debug.info('casa', 'cenário: levantar de noite para ir à casa de banho');
  }

  scenarioFall() { this.forced = { room: 'wc', act: 'fallen' }; Debug.info('casa', 'cenário: queda na casa de banho'); }
  scenarioHelp() { this.forced = null; Debug.info('casa', 'cenário: ajuda chegou, a pessoa volta a mexer-se'); }

  scenarioWander(min = 50) {
    const abs = Math.floor(this.clock.now() / MIN);
    for (let i = 1; i <= min; i++) this.overlay.set(abs + i, { room: 'fora', act: 'out' });
    Debug.info('casa', `cenário: sai de casa durante ${min} min`);
  }

  scenarioStayInBed(fromMs) {
    const base = Math.floor(fromMs / MIN);
    for (let i = 0; i < 450; i++) this.overlay.set(base + i, { room: 'quarto', act: 'sleep' });
    Debug.info('casa', 'cenário: não se levanta de manhã (fica na cama até às 12:30)');
  }

  scenarioLowBattery(id = 'sensor_wc') {
    const d = this.dev[id];
    d.battery = 9;
    Debug.info('casa', `cenário: pilha fraca em ${id} (9%)`);
    this.report(d, this.fullPayload(d));
  }

  toggleDevice(id) {
    const d = this.dev[id];
    d.alive = !d.alive;
    Debug.info('casa', `cenário: ${id} ${d.alive ? 'ligado' : 'desligado (avaria simulada)'}`);
    if (d.alive) this.report(d, this.fullPayload(d));
  }
  toggleVisitor() { this.visitor = !this.visitor; Debug.info('casa', `cenário: visita ${this.visitor ? 'chegou' : 'saiu'}`); }
};
