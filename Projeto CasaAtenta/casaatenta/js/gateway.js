const CONFIG_PADRAO = {
  nightStart: '22:00', nightEnd: '07:00',
  luxThreshold: 10,
  lightBrightnessPct: 18,
  lightOffMin: 2,
  wcMaxMin: 45,
  bedEmptyMaxMin: 40,
  inactivityMin: 180,
  doorNightStart: '23:30', doorNightEnd: '06:30',
  awayNightMaxMin: 30,
  morningMarginMin: 90,
  morningDefault: '10:30',
  learningDays: 14,
  zThreshold: 3,
  offlineMin: 120,
  batteryLow: 15,
  pauseHours: 4,
  escalateMin: 10,
};

const ALERTAS_COMPORTAMENTO = ['wc_longo', 'cama_vazia', 'porta_noite', 'fora_noite', 'manha', 'inatividade', 'anomalia_baixa', 'anomalia_noite'];
const SUPRIMIR_POR_MODO = {
  normal: [],
  visita: ['porta_noite', 'fora_noite', 'manha', 'inatividade', 'cama_vazia', 'anomalia_baixa', 'anomalia_noite'],
  ausente: ALERTAS_COMPORTAMENTO,
  pausa: ALERTAS_COMPORTAMENTO,
};

class Gateway {
  constructor(lan, wan, clock, { casaId, installedAt }) {
    this.lan = lan; this.wan = wan; this.clock = clock;
    this.casaId = casaId;
    this.installedAt = installedAt;
    this.cfg = { ...CONFIG_PADRAO };
    this.cfgVersion = 0; this.modeVersion = 0;
    this.mode = 'normal'; this.pauseUntil = null;
    this.internet = true;
    this.buffer = [];
    this.alertSeq = 0;
    this.active = new Map();
    this.localLog = [];

    this.devices = {};
    for (const d of DISPOSITIVOS) this.devices[d.id] = { ...d, lastSeen: installedAt, battery: null, online: true };
    this.lux = { quarto: 0, corredor: 0, wc: 0, sala: 0 };
    this.lights = { luz_quarto: 'OFF', luz_corredor: 'OFF' };
    this.lastMotion = {}; this.lastMotionAny = installedAt;
    this.curRoom = 'quarto'; this.roomSince = installedAt;
    this.bedOcc = null; this.doorClosed = true; this.kettleOn = false;
    this.home = true; this.awayAt = null; this.doorEventAt = null;
    this.tripStart = null; this.tripLit = false; this.candidateWake = null;
    this.nightLightOn = false; this.lastPathMotion = 0;
    this.lastDoorAlert = -Infinity; this.lastAnomaly = -Infinity;
    this.morningDone = new Set();

    this.hist = { util: [], fds: [], todos: [] };
    for (let h = 0; h < 24; h++) { this.hist.util.push([]); this.hist.fds.push([]); this.hist.todos.push([]); }
    this.hourCount = 0; this.hourAway = 0;
    this.curHour = null; this.curDay = null;
    this.stats = {};
    this.wakeHistory = [];

    lan.subscribe('zigbee2mqtt/+', (topic, p) => this.onDevice(topic.split('/')[1], p));
    wan.subscribe(`casaatenta/${casaId}/config/set`, (t, p) => { if (this.internet) this.applyConfig(p); });
    wan.subscribe(`casaatenta/${casaId}/modo/set`, (t, p) => { if (this.internet) this.applyMode(p); });
  }

  now() { return this.clock.now(); }
  get minute() { return Utils.minuteOfDay(this.now()); }
  isLearning() { return this.now() - this.installedAt < this.cfg.learningDays * DIA; }
  learningDay() { return Math.floor((this.now() - this.installedAt) / DIA) + 1; }
  inNight(m = this.minute) { return Utils.inWindow(m, Utils.parseHM(this.cfg.nightStart), Utils.parseHM(this.cfg.nightEnd)); }
  inDoorNight(m) { return Utils.inWindow(m, Utils.parseHM(this.cfg.doorNightStart), Utils.parseHM(this.cfg.doorNightEnd)); }
  nightDate(t) { return Utils.dayKey(t + 12 * HORA); }
  stat(key) {
    return this.stats[key] ||= { nightTrips: 0, lightTrips: 0, sleepMin: 0, outings: 0, awayMin: 0, kettle: 0, activeMin: 0, wcVisits: 0, wakeMin: null, bedMin: null };
  }
  log(key, params = {}) {
    this.localLog.unshift({ t: this.now(), key, params });
    if (this.localLog.length > 40) this.localLog.pop();
  }

  send(sub, payload, retain = false) {
    if (this.mode === 'pausa' && ['eventos', 'resumo_hora', 'resumo_dia'].includes(sub)) return;
    const topic = `casaatenta/${this.casaId}/${sub}`;
    const body = { ...payload, ts: this.now() };
    if (this.internet) this.wan.publish(topic, body, { retain });
    else if (sub !== 'estado') {
      this.buffer.push({ topic, body, retain });
      Debug.log('gateway', `offline: ${sub} guardado na fila (${this.buffer.length})`);
      if (this.buffer.length > 10000) { this.buffer.shift(); Debug.aviso('gateway', 'fila local cheia, a mensagem mais antiga foi descartada'); }
    }
  }
  event(tipo, params = {}) { this.send('eventos', { tipo, params }); }

  setInternet(on) {
    this.internet = on;
    if (on) Debug.info('gateway', `Internet de volta, a reenviar ${this.buffer.length} mensagens da fila local`);
    else Debug.aviso('gateway', 'Internet em baixo: as mensagens para o servidor ficam em fila local');
    this.log(on ? 'log.internet_on' : 'log.internet_off', { n: this.buffer.length });
    if (on) {
      const queued = this.buffer; this.buffer = [];
      for (const m of queued) this.wan.publish(m.topic, m.body, { retain: m.retain });
      const c = this.wan.getRetained(`casaatenta/${this.casaId}/config/set`); if (c) this.applyConfig(c);
      const md = this.wan.getRetained(`casaatenta/${this.casaId}/modo/set`); if (md) this.applyMode(md);
      this.heartbeat();
    }
  }

  applyConfig(p) {
    if (!p || p.version <= this.cfgVersion) return;
    this.cfgVersion = p.version;
    this.cfg = { ...this.cfg, ...p.config };
    Debug.info('gateway', `nova configuração recebida do servidor (versão ${p.version})`, p.config);
    this.log('log.config', {});
    this.heartbeat();
  }
  applyMode(p) {
    if (!p || p.version <= this.modeVersion) return;
    this.modeVersion = p.version;
    this.setMode(p.modo, p.por);
  }
  setMode(mode, by = '') {
    Debug.info('gateway', `modo: ${this.mode} -> ${mode}${by ? ' (por ' + by + ')' : ''}`);
    this.mode = mode;
    this.pauseUntil =mode === 'pausa' ? this.now() + this.cfg.pauseHours * HORA : null;
    for (const [k, a] of [...this.active]) if (SUPRIMIR_POR_MODO[mode].includes(a.tipo)) this.clear(k, 'modo');
    this.log('log.mode', { modo: mode });
    this.event('modo', { modo: mode, por: by });
    this.heartbeat();
  }

  raise(key, tipo, gravidade, params = {}, oneShot = false) {
    if (this.active.has(key)) return;
    if (SUPRIMIR_POR_MODO[this.mode].includes(tipo)) return;
    const id = `${this.casaId}-${++this.alertSeq}`;
    if (!oneShot) this.active.set(key, { id, tipo, since: this.now() });
    const aprendizagem = this.isLearning() && gravidade !== 'critico';
    Debug.info('gateway', `ALERTA ${gravidade.toUpperCase()}: ${tipo}${aprendizagem ? ' (aprendizagem, sem notificação)' : ''}`, params);
    this.log('log.alert', { tipo, gravidade });
    this.send('alertas', { id, tipo, gravidade, params, aprendizagem });
  }
  clear(key, motivo) {
    const a = this.active.get(key);
    if (!a) return;
    this.active.delete(key);
    Debug.info('gateway', `alerta terminado: ${a.tipo} (motivo: ${motivo})`);
    this.send('alertas/fim', { id: a.id, motivo });
  }

  setLight(id, on) {
    const want = on ? 'ON' : 'OFF';
    if (this.lights[id] === want) return;
    const pct = this.cfg.lightBrightnessPct;
    const payload = on ? { state: 'ON', brightness: Math.round(254 * pct / 100), color_temp: 454, transition: 2 } : { state: 'OFF', transition: 3 };
    this.lights[id] = want;
    Debug.log('gateway', `comando luz ${id} -> ${want}`, payload);
    this.lan.publish(`zigbee2mqtt/${id}/set`, payload);
  }

  nightLight(room, t) {
    if (!['quarto', 'corredor', 'wc'].includes(room)) return;
    if (!this.inNight()) return;
    if (this.bedOcc) return;
    this.lastPathMotion = t;
    const luxRoom = room === 'wc' ? 'corredor' : room;
    if (!this.nightLightOn && this.lux[luxRoom] >= this.cfg.luxThreshold) {
      Debug.log('gateway', `luz noturna: não acende, ${luxRoom} tem ${this.lux[luxRoom]} lx (não está escuro)`);
      return;
    }
    const targets = room === 'quarto' ? ['luz_quarto'] : ['luz_quarto', 'luz_corredor'];
    let turnedOn = false;
    for (const id of targets) if (this.lights[id] !== 'ON') { this.setLight(id, true); turnedOn = true; }
    if (turnedOn) {
      this.nightLightOn = true;
      Debug.info('gateway', `luz noturna ACESA (${room}, ${this.lux[luxRoom]} lx, cama vazia)`);
      this.log('log.light_on', { room });
      if (!this.tripLit) { this.tripLit = true; this.event('luz_noturna', { divisao: room }); }
    }
  }

  nightLightOff(reason) {
    if (!this.nightLightOn) return;
    this.setLight('luz_quarto', false); this.setLight('luz_corredor', false);
    this.nightLightOn = false;
    Debug.info('gateway', `luz noturna apagada (${reason})`);
    this.log('log.light_off', { reason });
  }

  onDevice(id, p) {
    const t = this.now();
    const meta = this.devices[id];
    if (!meta) { Debug.aviso('gateway', `mensagem de dispositivo desconhecido: ${id}`); return; }
    this.ensurePeriods(t);
    meta.lastSeen = t; meta.online = true;
    if (p.linkquality != null) meta.linkquality = p.linkquality;
    if (this.active.has('offline:' + id)) this.clear('offline:' + id, 'voltou');
    if (p.battery != null) {
      meta.battery = p.battery;
      if (p.battery <= this.cfg.batteryLow) this.raise('bateria:' + id, 'bateria', 'aviso', { dispositivo: id, nivel: p.battery });
      else if (p.battery > this.cfg.batteryLow + 5) this.clear('bateria:' + id, 'substituida');
    }

    switch (meta.type) {
      case 'motion': {
        const room = meta.room;
        const ownLightOn = (room === 'quarto' && this.lights.luz_quarto === 'ON') || (room !== 'quarto' && room !== 'sala' && this.lights.luz_corredor === 'ON');
        if (p.illuminance != null && !ownLightOn) this.lux[room] = p.illuminance;
        if (p.occupancy) this.onMotion(room, t);
        break;
      }
      case 'bed':
        if (this.bedOcc === null) { this.bedOcc = p.occupancy; break; }
        if (p.occupancy !== this.bedOcc) this.onBed(p.occupancy, t);
        break;
      case 'contact':
        if (p.contact === false && this.doorClosed) this.onDoorOpen(t);
        this.doorClosed = p.contact;
        break;
      case 'plug':
        if (p.power > 500 && !this.kettleOn) { this.kettleOn = true; this.stat(Utils.dayKey(t)).kettle++; this.event('chaleira'); }
        else if (p.power <= 500) this.kettleOn = false;
        break;
      case 'light':
        this.lights[id] = p.state;
        break;
    }
  }

  onMotion(room, t) {
    this.lastMotion[room] = t; this.lastMotionAny = t;
    this.hourCount++;
    this.stat(Utils.dayKey(t)).activeMin++;
    if (!this.home) {
      const min = Math.round((t - this.awayAt) / MIN);
      this.home = true; this.awayAt = null;
      this.event('regresso', { min });
      this.clear('fora_noite', 'regressou');
    }
    if (room !== this.curRoom) {
      if (room === 'wc') this.stat(Utils.dayKey(t)).wcVisits++;
      this.curRoom = room; this.roomSince = t;
      if (room !== 'wc') this.clear('wc_longo', 'movimento');
    }
    this.clear('inatividade', 'movimento');
    if (room !== 'quarto') this.clear('manha:' + Utils.dayKey(t), 'levantou');
    this.nightLight(room, t);
  }

  onBed(occ, t) {
    this.bedOcc = occ;
    Debug.log('gateway', occ ? 'tapete: pessoa deitou-se' : 'tapete: pessoa saiu da cama');
    const m = Utils.minuteOfDay(t);
    if (!occ) {
      if (this.inNight(m)) { this.tripStart = t; this.tripLit = false; this.event('levantou_noite'); }
      if (m >= 300 && m <= 780) this.candidateWake = t;
    } else {
      if (this.tripStart && t - this.tripStart <= 60 * MIN) {
        const s = this.stat(this.nightDate(this.tripStart));
        s.nightTrips++;
        if (this.tripLit) s.lightTrips++;
        this.event('voltou_cama', { min: Math.round((t - this.tripStart) / MIN) });
      }
      this.tripStart = null; this.candidateWake = null;
      this.clear('cama_vazia', 'voltou');
      const st = this.stat(Utils.dayKey(t));
      if (m >= 1140 && st.bedMin == null) { st.bedMin = m; this.event('deitou'); }
      this.nightLightOff('cama');
    }
  }

  onDoorOpen(t) {
    this.doorEventAt = t;
    Debug.log('gateway', `porta da rua aberta (${this.home ? 'pessoa estava em casa' : 'pessoa estava fora'})`);
    this.event('porta_aberta');
    if (this.mode === 'ausente') this.raise('porta_ausente:' + t, 'porta_ausente', 'aviso', {}, true);
    if (this.home && this.inDoorNight(Utils.minuteOfDay(t)) && t - this.lastDoorAlert > 30 * MIN) {
      this.lastDoorAlert = t;
      this.raise('porta_noite:' + t, 'porta_noite', 'aviso', { hora: Utils.fmtTime(t) }, true);
    }
  }

  ensurePeriods(t) {
    const hk = Math.floor(t / HORA);
    if (this.curHour === null) this.curHour = hk;
    if (hk !== this.curHour) { this.finalizeHour(this.curHour); this.curHour = hk; }
    const dk = Utils.dayKey(t);
    if (this.curDay === null) this.curDay = dk;
    if (dk !== this.curDay) { this.finalizeDay(this.curDay); this.curDay = dk; }
  }

  baseline(h, weekend) {
    const own = this.hist[weekend ? 'fds' : 'util'][h];
    const s = own.length >= 5 ? own : this.hist.todos[h];
    if (s.length < 5) return null;
    return { mean: Utils.mean(s), std: Utils.std(s), n: s.length };
  }

  finalizeHour(hk) {
    const start = hk * HORA;
    const h = Utils.hour(start), we = Utils.isWeekend(start);
    const total = this.hourCount, away = this.hourAway;
    this.hourCount = 0; this.hourAway = 0;
    const b = this.baseline(h, we);
    if (b) Debug.log('gateway', `resumo ${h}h: ${total} min ativos (normal ${b.mean.toFixed(1)} ± ${b.std.toFixed(1)}, z=${((total - b.mean) / Math.max(b.std, 1.5)).toFixed(2)})`);
    else Debug.log('gateway', `resumo ${h}h: ${total} min ativos (ainda sem rotina aprendida)`);

    this.send('resumo_hora', {
      data: Utils.dayKey(start), hora: h, atividade: total,
      normal: b ? +b.mean.toFixed(1) : null, desvio: b ? +b.std.toFixed(1) : null,
    });

    if (b && !this.isLearning() && this.mode === 'normal' && start - this.lastAnomaly > 3 * HORA) {
      const z = (total - b.mean) / Math.max(b.std, 1.5);
      if (h >= 8 && h < 21 && away < 10 && z <= -this.cfg.zThreshold && b.mean >= 8) {
        this.lastAnomaly = start;
        this.raise('anom:' + hk, 'anomalia_baixa', 'aviso', { hora: h, atividade: total, normal: Math.round(b.mean) }, true);
      } else if ((h < 6 || h >= 23) && z >= this.cfg.zThreshold && total - b.mean >= 8) {
        this.lastAnomaly = start;
        this.raise('anom:' + hk, 'anomalia_noite', 'info', { hora: h, atividade: total, normal: Math.round(b.mean) }, true);
      }
    }

    if (away < 30) {
      for (const k of [we ? 'fds' : 'util', 'todos']) {
        const arr = this.hist[k][h];
        arr.push(total);
        if (arr.length > (k === 'todos' ? 28 : 20)) arr.shift();
      }
    }
  }

  finalizeDay(dk) {
    const s = this.stat(dk);
    Debug.info('gateway', `resumo do dia ${dk} enviado`, s);
    this.send('resumo_dia', { data: dk, ...s });
    const perfil = (we) => Array.from({ length: 24 }, (_, h) => {
      const b = this.baseline(h, we);
      return b ? [+b.mean.toFixed(1), +b.std.toFixed(1)] : null;
    });
    this.send('rotina', { util: perfil(false), fds: perfil(true), acordarMedio: this.wakeHistory.length ? Math.round(Utils.mean(this.wakeHistory)) : null }, true);
    const keys = Object.keys(this.stats).sort();
    while (keys.length > 10) delete this.stats[keys.shift()];
  }

  heartbeat() {
    this.send('estado', {
      modo: this.mode, pausaAte: this.pauseUntil,
      aprendizagem: this.isLearning(), diaAprendizagem: Math.min(this.learningDay(), this.cfg.learningDays),
      diasAprendizagem: this.cfg.learningDays, fila: this.buffer.length, cfgVersion: this.cfgVersion,
      acordarMedio: this.wakeHistory.length ? Math.round(Utils.mean(this.wakeHistory)) : null,
    }, true);
  }

  sendDevices() {
    this.send('dispositivos', {
      lista: Object.values(this.devices).map(d => ({ id: d.id, tipo: d.type, divisao: d.room, modelo: d.model, bateria: d.battery, ultimoContacto: d.lastSeen, online: d.online, lq: d.linkquality ?? null })),
    }, true);
  }

  tick() {
    const t = this.now();
    this.ensurePeriods(t);
    const m = Utils.minuteOfDay(t);
    const cfg = this.cfg;
    const today = Utils.dayKey(t);

    if (this.mode === 'pausa' && this.pauseUntil && t >= this.pauseUntil) this.setMode('normal', 'auto');

    if (this.nightLightOn && t - this.lastPathMotion >= cfg.lightOffMin * MIN) this.nightLightOff('sem_movimento');

    if (this.doorEventAt) {
      if (this.lastMotionAny >= this.doorEventAt + MIN) this.doorEventAt = null;
      else if (t - this.doorEventAt >= 10 * MIN) {
        this.home = false; this.awayAt = this.doorEventAt; this.doorEventAt = null;
        this.stat(Utils.dayKey(this.awayAt)).outings++;
        this.event('saiu', { hora: Utils.fmtTime(this.awayAt) });
        this.clear('wc_longo', 'saiu'); this.clear('inatividade', 'saiu'); this.clear('cama_vazia', 'saiu');
        this.tripStart = null;
      }
    }
    if (!this.home) { this.stat(today).awayMin++; this.hourAway++; }
    if (this.bedOcc) this.stat(this.nightDate(t)).sleepMin++;

    if (this.candidateWake && !this.bedOcc && t - this.candidateWake >= 45 * MIN) {
      const wm = Utils.minuteOfDay(this.candidateWake);
      const st = this.stat(Utils.dayKey(this.candidateWake));
      if (st.wakeMin == null) {
        st.wakeMin = wm;
        this.wakeHistory.push(wm); if (this.wakeHistory.length > 14) this.wakeHistory.shift();
        this.event('acordou', { hora: Utils.fmtHM(wm) });
      }
      this.candidateWake = null; this.tripStart = null;
      this.clear('manha:' + today, 'levantou');
    }

    if (this.home) {
      if (this.curRoom === 'wc' && !this.bedOcc && t - this.roomSince > cfg.wcMaxMin * MIN)
        this.raise('wc_longo', 'wc_longo', 'critico', { min: Math.round((t - this.roomSince) / MIN), desde: Utils.fmtTime(this.roomSince) });

      if (this.tripStart && !this.bedOcc && this.inNight(m) && t - this.tripStart > cfg.bedEmptyMaxMin * MIN && !this.active.has('wc_longo'))
        this.raise('cama_vazia', 'cama_vazia', 'aviso', { hora: Utils.fmtTime(this.tripStart), min: Math.round((t - this.tripStart) / MIN) });

      const learned = this.wakeHistory.length >= 5;
      const thr = learned ? Math.min(690, Math.max(480, Utils.mean(this.wakeHistory) + cfg.morningMarginMin)) : Utils.parseHM(cfg.morningDefault);
      const recentlyUp = this.candidateWake || (this.lastMotion.sala && t - this.lastMotion.sala < 60 * MIN);
      if (m >= thr && m < 900 && this.stat(today).wakeMin == null && !recentlyUp && !this.morningDone.has(today)) {
        this.morningDone.add(today);
        this.raise('manha:' + today, 'manha', 'critico', { hora: Utils.fmtHM(thr), aprendido: learned });
      }

      if (m >= 480 && m < 1320 && !this.bedOcc && t - this.lastMotionAny > cfg.inactivityMin * MIN)
        this.raise('inatividade', 'inatividade', 'critico', { min: Math.round((t - this.lastMotionAny) / MIN), desde: Utils.fmtTime(this.lastMotionAny) });
    } else {
      if (this.inDoorNight(Utils.minuteOfDay(this.awayAt)) && t - this.awayAt > cfg.awayNightMaxMin * MIN)
        this.raise('fora_noite', 'fora_noite', 'critico', { hora: Utils.fmtTime(this.awayAt), min: Math.round((t - this.awayAt) / MIN) });
    }

    if (m % 10 === 0) {
      for (const d of Object.values(this.devices)) {
        if (t - d.lastSeen > cfg.offlineMin * MIN) {
          d.online = false;
          this.raise('offline:' + d.id, 'offline', 'aviso', { dispositivo: d.id, desde: Utils.fmtTime(d.lastSeen) });
        }
      }
    }
    if (m % 5 === 0) this.heartbeat();
    if (m % 30 === 0) this.sendDevices();
  }
};
