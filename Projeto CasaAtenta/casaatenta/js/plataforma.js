let sessao = null;
const U = Utils;
const T = (k, p) => Textos.t(k, p);
const esc = U.esc;
const $ = (id) => document.getElementById(id);

class Simulacao {
  constructor(preset, casa) {
    const agora = new Date(2026, 10, 30, 21, 0, 0).getTime();
    let inicio;
    if (casa.demo) {
      inicio = preset === 'novo'
        ? new Date(2026, 10, 30, 18, 0, 0).getTime()
        : new Date(2026, 10, 16, 0, 0, 0).getTime();
    } else {
      const dias = Math.min(14, Casas.diasDesdeInstalacao(casa));
      inicio = agora - dias * DIA - 3 * HORA;
      Debug.info('simulacao', `casa ${casa.id} instalada há ${dias} dia(s)`);
    }
    this.liveStart = agora;
    this.clock = new Relogio(inicio);
    this.lan = new BrokerMQTT('LAN');
    this.wan = new BrokerMQTT('WAN');
    this.dados = new Dados(this.wan, this.clock, { casaId: casa.id, casa, contactos: casa.contactos });
    this.gateway = new Gateway(this.lan, this.wan, this.clock, { casaId: casa.id, installedAt: inicio });
    this.house = new Casa(this.lan, this.clock, { seed: casa.seed, simStart: inicio, perfil: casa.perfil, declineFromDay: casa.demo && preset === 'declinio' ? 7 : null });
  }
  step() { this.clock.advance(MIN); this.house.step(); this.gateway.tick(); this.dados.tick(); }
  warmup() { while (this.clock.now() < this.liveStart) this.step(); }
  runUntil(condicao, max = 3000) { for (let i = 0; i < max; i++) { this.step(); if (condicao()) return true; } return false; }
}

const VELOCIDADES = [0, 1, 5, 30, 120];
const SEPARADORES = ['hoje', 'alertas', 'semana', 'definicoes'];
const SEPARADORES_FIXOS = ['definicoes'];
const SUB_DEFINICOES = ['circulo', 'dispositivos', 'regras', 'privacidade'];
const DEFINICOES = [
  ['nightStart', 'time'], ['nightEnd', 'time'], ['luxThreshold', 'number'], ['lightBrightnessPct', 'number'],
  ['lightOffMin', 'number'], ['wcMaxMin', 'number'], ['bedEmptyMaxMin', 'number'], ['inactivityMin', 'number'],
  ['morningMarginMin', 'number'], ['awayNightMaxMin', 'number'], ['escalateMin', 'number'],
];

const Plataforma = {
  sim: null, speedIdx: 2, acc: 0, preset: 'normal',
  tab: 'hoje', sub: 'circulo', userId: 1, alertFilter: 'open', simAberto: false,
  mqtt: [], mqttFilter: 'all', mqttPaused: false, mqttDirty: true,
  warming: false, pointerDown: false,
  casas: [], casaAtual: null,
  assistente: null,

  async init() {
    Debug.info('plataforma', `a iniciar para ${sessao.email}`);
    document.addEventListener('pointerdown', () => { this.pointerDown = true; });
    document.addEventListener('pointerup', () => { setTimeout(() => { this.pointerDown = false; }, 50); });

    $('speeds').addEventListener('click', e => { const b = e.target.closest('button'); if (b) this.setSpeed(+b.dataset.i); });
    $('lang').addEventListener('click', e => { const b = e.target.closest('button'); if (b) this.setLang(b.dataset.lang); });
    $('restart').addEventListener('click', () => this.start($('preset').value));
    $('sair').addEventListener('click', async () => { await Contas.sair(); location.href = 'index.html'; });
    $('userBotao').addEventListener('click', (e) => { e.stopPropagation(); $('userLista').hidden = !$('userLista').hidden; });
    document.addEventListener('click', (e) => { if (!e.target.closest('.menu-user')) $('userLista').hidden = true; });
    $('abrirSim').addEventListener('click', () => this.abrirSimulador(!this.simAberto));
    $('fecharSim').addEventListener('click', () => this.abrirSimulador(false));
    this.abrirSimulador(localStorage.getItem('casaatenta_simulador') === '1');
    $('scenarios').addEventListener('click', e => { const b = e.target.closest('[data-scn]'); if (b) this.scenario(b.dataset.scn); });
    $('mqttFilter').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { this.mqttFilter = b.dataset.f; this.mqttDirty = true; this.renderMqttControls(); } });
    $('mqttPause').addEventListener('click', () => { this.mqttPaused = !this.mqttPaused; this.renderMqttControls(); });
    $('tabs').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { this.tab = b.dataset.tab; Debug.log('plataforma', `separador: ${this.tab}`); this.renderFamily(true); } });
    $('view').addEventListener('click', e => this.onViewClick(e));
    $('view').addEventListener('change', e => this.onViewChange(e));
    $('view').addEventListener('submit', e => this.onViewSubmit(e));
    $('seletorCasa').addEventListener('click', e => this.onSeletorClick(e));
    document.addEventListener('click', (e) => { if (!e.target.closest('.seletor-casa')) $('listaCasas').hidden = true; });
    $('debugCard').hidden = !Debug.ativo;

    this.applyStatic();
    this.casas = await Casas.doUtilizador();
    if (!this.casas.length) {
      Debug.info('plataforma', 'conta sem casas, a abrir o assistente "Adicionar pessoa"');
      this.abrirAssistente();
    } else {
      const guardada = localStorage.getItem('casaatenta_casa_' + sessao.email);
      this.casaAtual = this.casas.find(c => c.id === guardada) || this.casas[0];
      this.start('normal');
    }
    setInterval(() => this.frame(), 100);
  },

  mudarCasa(id) {
    const casa = this.casas.find(c => c.id === id);
    if (!casa) { Debug.aviso('plataforma', `casa ${id} não pertence a esta conta`); return; }
    Debug.info('plataforma', `a mudar para a casa ${id} (${casa.tratamento})`);
    this.casaAtual = casa;
    localStorage.setItem('casaatenta_casa_' + sessao.email, id);
    this.assistente = null;
    this.tab = 'hoje';
    this.start('normal');
  },

  start(preset) {
    this.preset = preset;
    const casa = this.casaAtual;
    Debug.info('plataforma', `a iniciar simulação da casa ${casa.id}: ${casa.demo ? preset : 'casa nova'}`);
    $('overlayText').textContent = casa.demo ? T('warming', { n: preset === 'novo' ? 0 : 14 }) : T('warming.casa', { nome: casa.tratamento });
    $('overlay').classList.add('show');
    this.sim = null;
    setTimeout(() => {
      const t0 = performance.now();
      this.sim = new Simulacao(preset, casa);
      Debug.relogio = this.sim.clock;
      this.mqtt = [];
      const observar = (bus, topic, raw) => {
        if (this.warming || this.mqttPaused) return;
        this.mqtt.push({ t: this.sim.clock.now(), bus, topic, raw });
        if (this.mqtt.length > 300) this.mqtt.shift();
        this.mqttDirty = true;
      };
      this.sim.lan.tap(observar); this.sim.wan.tap(observar);
      this.ligarUtilizador();

      this.warming = true; Debug.silencio = true;
      this.sim.warmup();
      this.warming = false; Debug.silencio = false;
      Debug.info('plataforma', `simulação pronta em ${Math.round(performance.now() - t0)} ms (${this.sim.lan.contador} mensagens LAN, ${this.sim.wan.contador} WAN)`);

      this.sim.dados.sincronizar();
      this.sim.dados.carregarRegisto();

      this.acc = 0;
      this.buildPlan();
      this.renderSeletor();
      this.applyStatic();
      this.renderAll(true);
      $('overlay').classList.remove('show');
    }, 40);
  },

  ligarUtilizador() {
    const c = this.sim.dados;
    const contacto = c.contactos.find(x => x.email === sessao.email);
    if (!contacto) {
      Debug.erro('plataforma', `${sessao.email} não é contacto da casa ${c.casaId}`);
      this.userId = null;
      return;
    }
    this.userId = contacto.id;
  },

  depoisDeContactos(r, mensagemOk) {
    if (!r.ok) { this.toast(T(r.erro) || r.erro); return; }
    this.casaAtual.contactos = this.sim.dados.contactos.map(c => ({ ...c }));
    if (mensagemOk) this.toast(mensagemOk);
    this.renderFamily(true);
  },

  renderSeletor() {
    const atual = this.casaAtual;
    $('seletorCasa').hidden = false;
    $('casaBotao').innerHTML = atual
      ? `<span class="casa-inicial">${esc(atual.tratamento.replace(/^(D\.|Sr\.|Sra\.)\s*/, '').charAt(0))}</span>${esc(atual.tratamento)} ▾`
      : `${esc(T('casa.nenhuma'))} ▾`;
    $('listaCasas').innerHTML = this.casas.map(c => `
      <button data-casa="${esc(c.id)}" class="${atual && c.id === atual.id ? 'on' : ''}">
        <b>${esc(c.tratamento)}</b><small>${esc(c.localidade)}${c.demo ? ' · ' + esc(T('casa.demo')) : ''}</small></button>`).join('')
      + `<button data-nova="1" class="nova">+ ${esc(T('casa.adicionar'))}</button>`;
  },

  onSeletorClick(e) {
    if (e.target.closest('#casaBotao')) { $('listaCasas').hidden = !$('listaCasas').hidden; return; }
    const b = e.target.closest('button');
    if (!b) return;
    $('listaCasas').hidden = true;
    if (b.dataset.casa) this.mudarCasa(b.dataset.casa);
    else if (b.dataset.nova) this.abrirAssistente();
  },

  abrirAssistente() {
    Debug.info('plataforma', 'assistente "Adicionar pessoa": passo 1');
    this.assistente = { passo: 1, dados: {} };
    $('tabs').hidden = true;
    $('abrirSim').hidden = true;
    this.abrirSimulador(false);
    this.renderSeletor();
    this.renderAssistente();
  },

  fecharAssistente() {
    Debug.log('plataforma', 'assistente cancelado');
    this.assistente = null;
    $('tabs').hidden = false;
    $('abrirSim').hidden = false;
    this.renderFamily(true);
  },

  renderAssistente(erro = '') {
    const a = this.assistente, d = a.dados;
    const passos = [1, 2, 3].map(n => `<li class="${n === a.passo ? 'on' : n < a.passo ? 'feito' : ''}"><span>${n < a.passo ? '✓' : n}</span>${esc(T('assist.passo' + n))}</li>`).join('');
    const relacoes = ['rel.filho_a', 'rel.neto_a', 'rel.familiar', 'rel.cuidador', 'rel.ipss'];
    const cancelar = this.casas.length ? `<button type="button" class="btn" data-assist="cancelar">${esc(T('assist.cancelar'))}</button>` : '';
    let corpo = '';
    if (a.passo === 1) {
      corpo = `
        <h2>${esc(T('assist.p1.titulo'))}</h2><p class="sub">${esc(T('assist.p1.sub'))}</p>
        <form data-form="passo1" novalidate>
          <div class="campo"><label for="aNome">${esc(T('assist.nome'))}</label><input id="aNome" value="${esc(d.nome || '')}" required></div>
          <div class="grelha-2">
            <div class="campo"><label for="aTrat">${esc(T('assist.tratamento'))}</label><input id="aTrat" placeholder="${esc(T('assist.tratamento.ex'))}" value="${esc(d.tratamento || '')}"></div>
            <div class="campo"><label for="aIdade">${esc(T('assist.idade'))}</label><input id="aIdade" type="number" min="50" max="115" value="${esc(d.idade || '')}"></div>
          </div>
          <div class="grelha-2">
            <div class="campo"><label for="aLocal">${esc(T('assist.localidade'))}</label><input id="aLocal" value="${esc(d.localidade || '')}"></div>
            <div class="campo"><label for="aRel">${esc(T('assist.relacao'))}</label>
              <select id="aRel">${relacoes.map(r => `<option value="${r}" ${d.relacao === r ? 'selected' : ''}>${esc(T(r))}</option>`).join('')}</select></div>
          </div>
          <div class="assist-botoes">${cancelar}<button class="btn escuro" type="submit">${esc(T('assist.continuar'))}</button></div>
        </form>`;
    } else if (a.passo === 2) {
      corpo = `
        <h2>${esc(T('assist.p2.titulo'))}</h2><p class="sub">${esc(T('assist.p2.sub'))}</p>
        <div class="etiqueta-kit"><img src="img/logo-icone.svg" alt=""><div><small>CasaAtenta Gateway</small><b>CA-XXXX-00</b></div></div>
        <form data-form="passo2" novalidate>
          <div class="campo"><label for="aKit">${esc(T('assist.codigo'))}</label><input id="aKit" placeholder="CA-7F3K-21" value="${esc(d.codigoKit || '')}" style="text-transform:uppercase;letter-spacing:1px"></div>
          <p class="hint">${esc(T('assist.codigo.demo'))} <button type="button" class="link" data-assist="gerar">${esc(T('assist.gerar'))}</button></p>
          <div class="assist-botoes"><button type="button" class="btn" data-assist="voltar">${esc(T('assist.voltar'))}</button><button class="btn escuro" type="submit">${esc(T('assist.continuar'))}</button></div>
        </form>`;
    } else {
      corpo = `
        <h2>${esc(T('assist.p3.titulo'))}</h2><p class="sub">${esc(T('assist.p3.sub'))}</p>
        <div class="resumo-casa">
          <div><small>${esc(T('assist.nome'))}</small><b>${esc(d.nome)}</b></div>
          <div><small>${esc(T('assist.tratamento'))}</small><b>${esc(d.tratamento)}</b></div>
          <div><small>${esc(T('assist.localidade'))}</small><b>${esc(d.localidade || '—')}</b></div>
          <div><small>${esc(T('assist.codigo'))}</small><b>${esc(d.codigoKit)}</b></div>
        </div>
        <form data-form="passo3" novalidate>
          <label class="check"><input type="checkbox" id="aCons1"> ${esc(T('assist.cons1', { nome: d.tratamento }))}</label>
          <label class="check"><input type="checkbox" id="aCons2"> ${esc(T('assist.cons2'))}</label>
          <p class="hint">${esc(T('assist.p3.nota'))}</p>
          <div class="assist-botoes"><button type="button" class="btn" data-assist="voltar">${esc(T('assist.voltar'))}</button><button class="btn principal" type="submit">${esc(T('assist.ativar'))}</button></div>
        </form>`;
    }
    const view = $('view');
    view._html = null; view.dataset.tab = 'assistente';
    view.innerHTML = `
      <div class="assistente">
        <ol class="passos-assist">${passos}</ol>
        <div class="cartao">${erro ? `<div class="erro-msg">${esc(erro)}</div>` : ''}${corpo}</div>
      </div>`;
    const primeiro = view.querySelector('input');
    if (primeiro) primeiro.focus();
  },

  async onViewSubmit(e) {
    e.preventDefault();
    const form = e.target.dataset.form;
    const v = (id) => (document.getElementById(id)?.value || '').trim();

    if (form === 'passo1') {
      const nome = v('aNome'), idade = Number(v('aIdade'));
      if (nome.split(' ').length < 2) return this.renderAssistente(T('assist.erro.nome'));
      if (v('aIdade') && (idade < 50 || idade > 115)) return this.renderAssistente(T('assist.erro.idade'));
      Object.assign(this.assistente.dados, {
        nome, idade: idade || null, localidade: v('aLocal'), relacao: v('aRel'),
        tratamento: v('aTrat') || nome.split(' ')[0],
      });
      this.assistente.passo = 2;
      Debug.log('plataforma', 'assistente: passo 2', this.assistente.dados);
      this.renderAssistente();
    } else if (form === 'passo2') {
      const r = Casas.validarCodigo(v('aKit'));
      if (!r.ok) { Debug.aviso('plataforma', `código de kit inválido: ${v('aKit')}`); return this.renderAssistente(T(r.erro)); }
      this.assistente.dados.codigoKit = r.codigo;
      this.assistente.passo = 3;
      Debug.log('plataforma', `assistente: passo 3 (kit ${r.codigo})`);
      this.renderAssistente();
    } else if (form === 'passo3') {
      if (!$('aCons1').checked || !$('aCons2').checked) return this.renderAssistente(T('assist.erro.cons'));
      const r = await Casas.criar(this.assistente.dados);
      if (!r.ok) {
        if (r.erro === 'kit.usado' || r.erro === 'kit.formato') this.assistente.passo = 2;
        return this.renderAssistente(T(r.erro));
      }
      const tratamento = this.assistente.dados.tratamento;
      this.casas = await Casas.doUtilizador();
      $('tabs').hidden = false; $('abrirSim').hidden = false;
      this.mudarCasa(r.id);
      this.toast(T('assist.feito', { nome: tratamento }));
    } else if (form === 'convite') {
      const nome = v('cvNome'), email = v('cvEmail').toLowerCase();
      if (nome.length < 2 || !Contas.validarEmail(email)) { this.toast(T('circle.erro')); return; }
      const canais = ['push', 'sms', 'email'].filter(ch => document.getElementById('cv_' + ch).checked);
      const r = await this.sim.dados.addContact({ nome, email, relacao: v('cvRel'), nivel: Number(v('cvNivel')), permissao: v('cvPerm'), canais: canais.length ? canais : ['email'] }, this.user().nome);
      if (r.ok) Debug.info('plataforma', `contacto convidado: ${email}`);
      this.depoisDeContactos(r, T('circle.convidado', { nome }));
    }
  },

  frame() {
    if (!this.sim || this.warming) return;
    try {
      this.acc += VELOCIDADES[this.speedIdx] / 10;
      let n = Math.min(Math.floor(this.acc), 600);
      this.acc -= Math.floor(this.acc);
      while (n-- > 0) this.sim.step();
      this.renderAll(false);
    } catch (e) {
      Debug.erro('plataforma', 'erro no ciclo da simulação: ' + e.message, e);
      this.setSpeed(0);
    }
  },

  abrirSimulador(abrir) {
    this.simAberto = abrir;
    document.body.classList.toggle('sim-aberto', abrir);
    $('gaveta').setAttribute('aria-hidden', String(!abrir));
    localStorage.setItem('casaatenta_simulador', abrir ? '1' : '0');
    Debug.log('plataforma', `simulador ${abrir ? 'aberto' : 'fechado'}`);
    if (abrir && this.sim) { this.mqttDirty = true; this.renderAll(true); }
  },

  setSpeed(i) { this.speedIdx = i; Debug.log('plataforma', `velocidade: ${VELOCIDADES[i]} min/s`); this.renderSpeeds(); },

  setLang(l) {
    Textos.lang = l;
    localStorage.setItem('casaatenta_lingua', l);
    document.documentElement.lang = l;
    Debug.log('plataforma', `idioma: ${l}`);
    this.applyStatic();
    if (this.casaAtual || this.casas.length) this.renderSeletor();
    if (this.assistente) this.renderAssistente();
    if (this.sim) { this.buildPlan(); this.renderAll(true); }
  },

  user() { return this.sim.dados.contactos.find(c => c.id === this.userId); },

  toast(msg) {
    const el = $('toast');
    el.textContent = msg; el.classList.add('show');
    clearTimeout(this._tt); this._tt = setTimeout(() => el.classList.remove('show'), 5200);
  },

  setHTML(el, html) {
    if (el._html === html) return;
    const scrolls = {};
    el.querySelectorAll('[data-scroll]').forEach(s => { scrolls[s.dataset.scroll] = s.scrollTop; });
    el.innerHTML = html; el._html = html;
    el.querySelectorAll('[data-scroll]').forEach(s => { if (scrolls[s.dataset.scroll] != null) s.scrollTop = scrolls[s.dataset.scroll]; });
  },

  applyStatic() {
    document.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = T(el.dataset.i18n); });
    $('preset').innerHTML = ['normal', 'declinio', 'novo'].map(p => `<option value="${p}" ${p === this.preset ? 'selected' : ''}>${esc(T('preset.' + p))}</option>`).join('');
    $('preset').hidden = !(this.casaAtual && this.casaAtual.demo);
    $('lang').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.lang === Textos.lang));
    $('avatar').textContent = sessao.nome.split(' ').map(p => p[0]).slice(0, 2).join('');
    $('userNome').textContent = sessao.nome.split(' ')[0];
    this.renderSpeeds();
    this.renderMqttControls();
    $('legend').innerHTML = `
      <span><i style="background:var(--navy)"></i>${esc(T('legend.person'))}</span>
      <span><i style="background:var(--teal)"></i>${esc(T('legend.sensor'))}</span>
      <span><i style="background:var(--amber)"></i>${esc(T('legend.light'))}</span>
      <span><i style="background:var(--green)"></i>${esc(T('legend.door'))}</span>`;
  },

  renderSpeeds() {
    const labels = [T('speed.pause'), '1 min/s', '5 min/s', '30 min/s', '2 h/s'];
    $('speeds').innerHTML = labels.map((l, i) => `<button data-i="${i}" class="${i === this.speedIdx ? 'on' : ''}">${esc(l)}</button>`).join('');
  },

  renderClock() {
    const t = this.sim.clock.now();
    const date = new Date(t).toLocaleDateString(Textos.locale(), { weekday: 'long', day: 'numeric', month: 'long' });
    const night = this.sim.house.daylight(t) < 0.5;
    this.setHTML($('clock'), `<div class="time">${night ? '☾' : '☀'} ${U.fmtTime(t)}</div><div class="date">${esc(date)}</div>`);
  },

  renderAll(force) {
    if (this.simAberto) {
      this.renderClock();
      this.renderPlan();
      this.renderGateway();
      this.renderScenarios();
      this.renderMqtt();
      this.renderDebug();
    }
    this.renderFamily(force);
  },

  renderDebug() {
    if (!Debug.ativo) return;
    const linhas = Debug.historico.slice(0, 80).map(l => `<span class="dbg-${l.nivel}">[${l.hora}] [${esc(l.modulo)}] ${esc(l.mensagem)}</span>`).join('\n');
    this.setHTML($('debugLog'), linhas);
  },

  buildPlan() {
    const L = (k) => esc(T(k));
    const sensor = (id, x, y) => `
      <circle class="sensor-ring" id="ring_${id}" cx="${x}" cy="${y}" r="5"/>
      <circle class="sensor-dot" id="dot_${id}" cx="${x}" cy="${y}" r="5"/>
      <text class="lux" id="lux_${id}" x="${x}" y="${y + 17}" text-anchor="middle"></text>`;
    $('plan').innerHTML = `
    <svg viewBox="0 0 560 362" role="img" aria-label="${L('plan.title')}">
      <defs>
        <radialGradient id="glow"><stop offset="0" stop-color="#ffd27a" stop-opacity=".95"/><stop offset="1" stop-color="#ffd27a" stop-opacity="0"/></radialGradient>
      </defs>
      <rect class="room-fill" x="10" y="10" width="200" height="170"/>
      <rect class="room-fill" x="10" y="180" width="200" height="140"/>
      <rect class="room-fill" x="210" y="10" width="90" height="310"/>
      <rect class="room-fill" x="300" y="10" width="250" height="310"/>
      <rect class="furn" id="bed" x="30" y="34" width="84" height="122" rx="6"/>
      <rect class="furn" x="38" y="40" width="68" height="20" rx="4"/>
      <rect class="furn" x="130" y="34" width="32" height="28" rx="3"/>
      <ellipse class="furn" cx="52" cy="290" rx="16" ry="20"/>
      <rect class="furn" x="120" y="200" width="78" height="42" rx="10"/>
      <rect class="furn" x="24" y="196" width="46" height="26" rx="4"/>
      <rect class="furn" x="330" y="236" width="150" height="42" rx="8"/>
      <rect class="furn" x="400" y="110" width="86" height="58" rx="6"/>
      <rect class="furn" x="468" y="20" width="72" height="40" rx="3"/>
      <circle class="furn" id="kettle" cx="506" cy="40" r="9"/>
      <text class="lux" x="506" y="74" text-anchor="middle">${L('plan.kettle')}</text>
      <rect id="night" x="10" y="10" width="540" height="310" fill="#0b1a24" opacity="0" pointer-events="none"/>
      <circle id="glow_luz_quarto" cx="150" cy="130" r="80" fill="url(#glow)" opacity="0"/>
      <circle id="glow_luz_corredor" cx="255" cy="175" r="95" fill="url(#glow)" opacity="0"/>
      <circle id="bulb_luz_quarto" cx="150" cy="130" r="5" fill="#c3ccd7"/>
      <circle id="bulb_luz_corredor" cx="255" cy="175" r="5" fill="#c3ccd7"/>
      <text class="room-label" x="120" y="172" text-anchor="middle">${L('room.quarto')}</text>
      <text class="room-label" x="120" y="312" text-anchor="middle">${L('room.wc')}</text>
      <text class="room-label" x="255" y="24" text-anchor="middle" font-size="11">${L('room.corredor')}</text>
      <text class="room-label" x="425" y="312" text-anchor="middle">${L('room.sala')}</text>
      <text class="room-label" x="380" y="350" text-anchor="middle" opacity=".7">${L('room.fora')} ↓</text>
      <rect class="door" id="door" x="230" y="315" width="50" height="10" rx="2" fill="var(--green)"/>
      ${sensor('sensor_quarto', 192, 28)}
      ${sensor('sensor_corredor', 285, 60)}
      ${sensor('sensor_wc', 192, 262)}
      ${sensor('sensor_sala', 318, 28)}
      <g id="visitor" style="display:none" transform="translate(452,205)"><circle r="9" fill="#9aa7b6" stroke="#fff" stroke-width="2"/><text class="lux" y="22" text-anchor="middle">${L('plan.visitor')}</text></g>
      <g class="person" id="person" transform="translate(70,100)"><circle r="10"/></g>
    </svg>`;
  },

  renderPlan() {
    const h = this.sim.house, t = this.sim.clock.now();
    const night = 1 - h.daylight(t);
    $('night').setAttribute('opacity', (night * 0.42).toFixed(2));
    for (const id of ['luz_quarto', 'luz_corredor']) {
      const on = h.dev[id].state === 'ON';
      $('glow_' + id).setAttribute('opacity', on ? 0.9 : 0);
      $('bulb_' + id).setAttribute('fill', on ? '#f2a62a' : '#c3ccd7');
    }
    for (const id of ['sensor_quarto', 'sensor_corredor', 'sensor_wc', 'sensor_sala']) {
      const s = h.dev[id];
      $('dot_' + id).setAttribute('class', 'sensor-dot' + (!s.alive ? ' sensor-dead' : s.occupancy ? ' on' : ''));
      $('ring_' + id).setAttribute('class', 'sensor-ring' + (s.alive && s.occupancy ? ' on' : ''));
      $('lux_' + id).textContent = s.alive ? `${s.lux} lx` : '✕';
    }
    $('bed').setAttribute('class', 'furn' + (h.dev.tapete_cama.occupancy ? ' bed-on' : ''));
    $('door').setAttribute('fill', h.dev.porta_entrada.contact ? 'var(--green)' : 'var(--red)');
    $('kettle').style.fill = h.dev.tomada_chaleira.power > 0 ? '#f2a62a' : '';
    $('visitor').style.display = h.visitor ? '' : 'none';

    const pos = {
      quarto: h.inBed ? [72, 104] : [160, 92], corredor: [255, 130], wc: [92, 250], sala: [395, 190], fora: [255, 345],
    }[h.room] || [255, 130];
    if (h.room === 'corredor' && !h.dev.porta_entrada.contact) pos[1] = 298;
    const p = $('person');
    p.setAttribute('transform', `translate(${pos[0]},${pos[1]})`);
    p.style.transform = `translate(${pos[0]}px,${pos[1]}px)`;
    p.setAttribute('class', 'person' + (h.seg.act === 'fallen' ? ' fallen' : '') + (h.room === 'fora' ? ' out' : ''));
  },

  renderGateway() {
    const g = this.sim.gateway, cfg = g.cfg;
    const ld = Math.min(g.learningDay(), cfg.learningDays);
    const learning = g.isLearning();
    const active = [...g.active.values()].map(a => esc(T('alert.' + a.tipo)));
    const logs = g.localLog.slice(0, 14).map(l => {
      const p = { ...l.params };
      if (p.room) p.room = T('room.' + p.room);
      if (p.reason) p.reason = T('reason.' + p.reason);
      if (p.tipo) p.tipo = T('alert.' + p.tipo);
      if (p.gravidade) p.gravidade = T('sev.' + p.gravidade);
      if (p.modo) p.modo = T('mode.' + p.modo);
      return `<li><time>${U.fmtTime(l.t)}</time>${esc(T(l.key, p))}</li>`;
    }).join('');
    const modePill = { normal: 'green', visita: 'amber', ausente: 'grey', pausa: 'grey' }[g.mode];
    this.setHTML($('gateway'), `
      <h3>${esc(T('gw.title'))} · Raspberry Pi 4</h3>
      <dl class="kv">
        <dt>${esc(T('gw.mode'))}</dt><dd><span class="pill ${modePill}">${esc(T('mode.' + g.mode))}</span></dd>
        <dt>${esc(T('gw.learning'))}</dt><dd>${learning ? esc(T('gw.learning.day', { d: ld, n: cfg.learningDays })) : '✓ ' + esc(T('gw.learning.done'))}
          <div class="bar"><span style="width:${Math.round(ld / cfg.learningDays * 100)}%"></span></div></dd>
        <dt>${esc(T('gw.internet'))}</dt><dd><span class="pill ${g.internet ? 'green' : 'red'}">${esc(T(g.internet ? 'gw.internet.on' : 'gw.internet.off'))}</span>
          &nbsp;<span class="hint">${esc(T('gw.queue'))}: ${esc(T('gw.queue.msgs', { n: g.buffer.length }))}</span></dd>
        <dt>${esc(T('gw.light'))}</dt><dd>${g.nightLightOn ? `<span class="pill amber">${esc(T('gw.light.on', { p: cfg.lightBrightnessPct }))}</span>` : esc(T('gw.light.off'))}</dd>
        <dt>${esc(T('gw.presence'))}</dt><dd>${esc(T(g.home ? 'gw.home' : 'gw.away'))}</dd>
        <dt>${esc(T('gw.room'))}</dt><dd>${esc(T('room.' + g.curRoom))} <span class="hint">(${esc(T('gw.local_only'))})</span></dd>
        <dt>${esc(T('gw.lux'))}</dt><dd>${g.lux.quarto} lx <span class="hint">(&lt; ${cfg.luxThreshold} lx)</span></dd>
        <dt>${esc(T('gw.active'))}</dt><dd>${active.length ? active.join(', ') : `<span class="hint">${esc(T('gw.none'))}</span>`}</dd>
      </dl>
      <div class="sub-h">${esc(T('gw.log'))}</div>
      <ul class="log" data-scroll="gwlog">${logs}</ul>`);
  },

  renderScenarios() {
    const h = this.sim.house, g = this.sim.gateway;
    const n = g.cfg.wcMaxMin;
    const items = [
      ['nightTrip', T('scn.nightTrip'), T('scn.nightTrip.d')],
      ['fall', T('scn.fall'), T('scn.fall.d', { n })],
      ['help', T('scn.help'), T('scn.help.d'), !!h.forced],
      ['wander', T('scn.wander'), T('scn.wander.d')],
      ['stayInBed', T('scn.stayInBed'), T('scn.stayInBed.d')],
      ['battery', T('scn.battery'), T('scn.battery.d')],
      ['sensor', T(h.dev.sensor_sala.alive ? 'scn.sensor' : 'scn.sensorOn'), T('scn.sensor.d'), !h.dev.sensor_sala.alive],
      ['visitor', T(h.visitor ? 'scn.visitorOff' : 'scn.visitor'), T('scn.visitor.d'), h.visitor],
      ['internet', T(g.internet ? 'scn.internet' : 'scn.internetOn'), T('scn.internet.d'), !g.internet],
    ];
    this.setHTML($('scenarios'), items.map(([k, title, d, on]) =>
      `<button class="scn ${on ? 'toggled' : ''}" data-scn="${k}"><b>${esc(title)}</b><span>${esc(d)}</span></button>`).join(''));
  },

  scenario(name) {
    const s = this.sim, h = s.house, g = s.gateway;
    Debug.info('plataforma', `cenário escolhido: ${name}`);
    const minute = () => U.minuteOfDay(s.clock.now());
    const sleepingAt = (a, b) => () => minute() >= a && minute() < b && h.inBed && h.seg.act === 'sleep' && !h.route.length;
    switch (name) {
      case 'nightTrip':
        if (!(sleepingAt(0, 330)() || (sleepingAt(1320, 1440)() && g.inNight()))) s.runUntil(sleepingAt(175, 330));
        h.scenarioNightTrip();
        this.setSpeed(1);
        this.toast(T('toast.nightTrip', { hora: U.fmtTime(s.clock.now()) }));
        break;
      case 'fall':
        h.scenarioFall(); this.setSpeed(2);
        this.toast(T('toast.fall', { n: g.cfg.wcMaxMin }));
        break;
      case 'help':
        h.scenarioHelp(); this.toast(T('toast.help'));
        break;
      case 'wander':
        if (!sleepingAt(200, 300)()) s.runUntil(sleepingAt(200, 300));
        h.scenarioWander(50); this.setSpeed(2);
        this.toast(T('toast.wander'));
        break;
      case 'stayInBed': {
        const now = s.clock.now();
        let cinco = U.startOfDay(now) + 5 * HORA;
        if (now >= cinco) cinco += DIA;
        h.scenarioStayInBed(cinco);
        s.runUntil(() => s.clock.now() > cinco && minute() === 450);
        this.setSpeed(2);
        this.toast(T('toast.stayInBed'));
        break;
      }
      case 'battery': h.scenarioLowBattery(); this.toast(T('toast.battery')); break;
      case 'sensor': h.toggleDevice('sensor_sala'); break;
      case 'visitor': h.toggleVisitor(); break;
      case 'internet':
        g.setInternet(!g.internet);
        this.toast(T(g.internet ? 'toast.internetOn' : 'toast.internetOff'));
        break;
      default:
        Debug.aviso('plataforma', `cenário desconhecido: ${name}`);
    }
    this.renderAll(true);
  },

  renderMqttControls() {
    $('mqttFilter').innerHTML = [['all', 'mqtt.all'], ['LAN', 'mqtt.lan'], ['WAN', 'mqtt.wan']]
      .map(([f, k]) => `<button data-f="${f}" class="${this.mqttFilter === f ? 'on' : ''}">${esc(T(k))}</button>`).join('');
    $('mqttPause').textContent = T(this.mqttPaused ? 'mqtt.resume' : 'mqtt.pause');
  },

  renderMqtt() {
    if (!this.mqttDirty) return;
    this.mqttDirty = false;
    const rows = this.mqtt.filter(m => this.mqttFilter === 'all' || m.bus === this.mqttFilter).slice(-120).reverse();
    $('mqtt').innerHTML = rows.map(m =>
      `<span class="tm">${U.fmtTime(m.t)}</span> <span class="${m.bus.toLowerCase()}">${m.bus}</span> ${esc(m.topic)} ${esc(m.raw.length > 150 ? m.raw.slice(0, 150) + '…' : m.raw)}`).join('\n');
  },

  renderFamily(force) {
    if (this.assistente || !this.sim) return;
    const c = this.sim.dados;
    const u = this.user();
    if (!u) return;
    const allowed = u.permissao === 'tudo' ? SEPARADORES : ['alertas'];
    if (!allowed.includes(this.tab)) this.tab = allowed[0];

    $('userPapel').textContent = `${sessao.nome} · ${T(u.relacao)} · ${T('perm.' + u.permissao)}`;
    const open = c.openAlerts().length;
    this.setHTML($('tabs'), allowed.map(k => `<button data-tab="${k}" class="${k === this.tab ? 'on' : ''}">${esc(T('tab.' + k))}${k === 'alertas' && open ? `<span class="badge">${open}</span>` : ''}</button>`).join(''));

    const view = $('view');
    if (SEPARADORES_FIXOS.includes(this.tab)) {
      if (force || view.dataset.tab !== this.tab) { view.dataset.tab = this.tab; view._html = null; view.innerHTML = this['view_' + this.tab](); }
      if ($('cfgStatus')) this.setHTML($('cfgStatus'), this.cfgStatus());
      return;
    }
    if (this.pointerDown && !force) return;
    view.dataset.tab = this.tab;
    this.setHTML(view, this['view_' + this.tab]());
  },

  ago(ts) {
    const m = Math.max(0, Math.round((this.sim.clock.now() - ts) / MIN));
    return m < 120 ? T('ago.min', { n: m }) : T('ago.h', { n: Math.round(m / 60) });
  },
  when(ts) {
    const now = this.sim.clock.now();
    if (U.dayKey(ts) === U.dayKey(now)) return U.fmtTime(ts);
    return new Date(ts).toLocaleDateString(Textos.locale(), { weekday: 'short', day: '2-digit', month: '2-digit' }) + ' ' + U.fmtTime(ts);
  },
  alertParams(a) {
    const p = { ...(a.params || {}) };
    if (p.dispositivo) p.dispositivo = T('dev.' + p.dispositivo);
    return p;
  },

  view_hoje() {
    const c = this.sim.dados, now = this.sim.clock.now();
    const overall = c.overall();
    const est = c.estado || {};
    const hbMin = c.lastHeartbeat ? Math.round((now - c.lastHeartbeat) / MIN) : null;
    const ligado = hbMin != null && hbMin <= 6;
    const sod = U.startOfDay(now);
    const minute = U.minuteOfDay(now);
    const hoje = c.eventos.filter(e => e.ts >= sod);
    const noite = c.eventos.filter(e => e.ts >= sod - 6 * HORA && e.ts < sod + 12 * HORA);
    const idas = noite.filter(e => e.tipo === 'voltou_cama').length;
    const luz = noite.filter(e => e.tipo === 'luz_noturna').length;
    const ultimo = (tipo) => { const e = hoje.filter(x => x.tipo === tipo).pop(); return e ? (e.params.hora || U.fmtTime(e.ts)) : '—'; };
    const modo = est.modo || 'normal';
    const abertos = c.openAlerts();

    const saudacao = minute >= 300 && minute < 720 ? 'greet.morning' : minute >= 720 && minute < 1200 ? 'greet.afternoon' : 'greet.evening';
    const icone = overall === 'ok' ? '✓' : '!';
    const linhaEstado = ligado ? T('today.updated', { hora: U.fmtTime(c.lastHeartbeat) }) : T('overall.gw', { min: hbMin ?? '—' });
    const botaoAlertas = abertos.length
      ? `<button class="btn ${overall === 'alerta' ? 'escuro' : ''} acao" data-irpara="alertas">${esc(T('today.seeAlerts', { n: abertos.length }))}</button>` : '';

    const modos = ['normal', 'visita', 'ausente', 'pausa'].map(m =>
      `<button data-mode="${m}" class="${m === modo ? 'on' : ''}" title="${esc(T('mode.' + m + '.d', { h: c.cfg.pauseHours }))}">${esc(T('mode.' + m))}</button>`).join('');

    const eventos = hoje.slice().reverse().slice(0, 8).map(e => {
      const p = { ...e.params }; if (p.modo) p.modo = T('mode.' + p.modo);
      return `<li><time>${U.fmtTime(e.ts)}</time><span>${esc(T('ev.' + e.tipo, p))}</span></li>`;
    }).join('');

    return `
      <p class="saudacao">${esc(T(saudacao, { nome: sessao.nome.split(' ')[0] }))}</p>
      <div class="estado ${overall}">
        <span class="icone-estado">${icone}</span>
        <div><b>${esc(T('overall.' + overall, { nome: c.casa.tratamento }))}</b><small>${esc(linhaEstado)}</small></div>
        ${botaoAlertas}
      </div>
      ${est.aprendizagem ? `<div class="banner">${esc(T('learning.banner', { d: est.diaAprendizagem, n: est.diasAprendizagem }))}</div>` : ''}

      <div class="stats">
        <div class="stat"><small>${esc(T('today.woke'))}</small><b>${esc(ultimo('acordou'))}</b></div>
        <div class="stat"><small>${esc(T(minute < 720 ? 'today.night' : 'today.lastnight'))}</small><b>${idas}</b><em>${esc(T('today.trips'))} · ${esc(T('today.lit', { n: luz }))}</em></div>
        <div class="stat"><small>${esc(T('today.kettle'))}</small><b>${hoje.filter(e => e.tipo === 'chaleira').length}</b><em>${esc(T('today.kettle.d'))}</em></div>
        <div class="stat"><small>${esc(T('today.outings'))}</small><b>${hoje.filter(e => e.tipo === 'saiu').length}</b></div>
      </div>

      <div class="duas-col">
        <div class="cartao">
          <h3>${esc(T('today.chart'))}</h3><p class="sub">${esc(T('today.chart.unit'))}</p>
          <div class="chart">${this.activityChart()}</div>
          <div class="chart-legend"><span><i style="background:var(--navy)"></i>${esc(T('today.chart.legend.today'))}</span><span><i style="background:#f5dcae"></i>${esc(T('today.chart.legend.normal'))}</span></div>
        </div>
        <div class="cartao">
          <h3>${esc(T('today.recent'))}</h3><p class="sub">${esc(T('today.recent.d'))}</p>
          ${eventos ? `<ul class="timeline">${eventos}</ul>` : `<p class="hint">${esc(T('today.empty'))}</p>`}
        </div>
      </div>

      <div class="cartao modo-linha">
        <div><h3>${esc(T('today.mode'))}</h3>
          <p class="sub" style="margin:0">${esc(T('mode.' + modo + '.d', { h: c.cfg.pauseHours }))}${c.pendingMode ? ' · ' + esc(T('today.mode.pending')) : ''}</p></div>
        <div class="modos" style="margin-left:auto">${modos}</div>
      </div>`;
  },

  activityChart() {
    const c = this.sim.dados, now = this.sim.clock.now();
    const data = c.resumoHora[U.dayKey(now)] || [];
    const prof = c.rotina ? c.rotina[U.isWeekend(now) ? 'fds' : 'util'] : null;
    const W = 600, H = 170, L = 30, B = 22, top = 8;
    const vals = [];
    for (let h = 0; h < 24; h++) {
      if (data[h]) vals.push(data[h].atividade);
      if (prof && prof[h]) vals.push(prof[h][0] + prof[h][1]);
    }
    const maxY = Math.max(30, Math.ceil(Math.max(0, ...vals) / 10) * 10);
    const x = h => L + (W - L - 4) * h / 24;
    const y = v => H - B - (H - B - top) * v / maxY;
    const bw = (W - L - 4) / 24;
    let s = `<svg viewBox="0 0 ${W} ${H}">`;
    for (let v = 0; v <= maxY; v += maxY / 3) s += `<line x1="${L}" x2="${W}" y1="${y(v)}" y2="${y(v)}" stroke="#efebe3"/><text x="${L - 5}" y="${y(v) + 3}" text-anchor="end">${Math.round(v)}</text>`;
    if (prof) {
      const up = [], dn = [], mid = [];
      for (let h = 0; h < 24; h++) if (prof[h]) {
        const cx = x(h) + bw / 2;
        up.push(`${cx},${y(prof[h][0] + prof[h][1])}`);
        dn.unshift(`${cx},${y(Math.max(0, prof[h][0] - prof[h][1]))}`);
        mid.push(`${cx},${y(prof[h][0])}`);
      }
      if (up.length) s += `<polygon points="${up.concat(dn).join(' ')}" fill="#f5dcae" opacity=".75"/><polyline points="${mid.join(' ')}" fill="none" stroke="#d48a12" stroke-width="1.5" stroke-dasharray="4 3"/>`;
    }
    for (let h = 0; h < 24; h++) {
      if (data[h]) {
        const v = data[h].atividade;
        s += `<rect x="${x(h) + 2}" y="${y(v)}" width="${bw - 4}" height="${Math.max(0, H - B - y(v))}" rx="2" fill="var(--navy)"><title>${h}h: ${v} min</title></rect>`;
      }
      if (h % 3 === 0) s += `<text x="${x(h) + bw / 2}" y="${H - 6}" text-anchor="middle">${h}h</text>`;
    }
    const ch = U.hour(now);
    s += `<rect x="${x(ch) + 1}" y="${top}" width="${bw - 2}" height="${H - B - top}" fill="none" stroke="#f2a62a" stroke-dasharray="3 2" rx="2"/>`;
    return s + '</svg>';
  },

  view_alertas() {
    const c = this.sim.dados;
    const lista = c.alertas.filter(a => this.alertFilter === 'all' || a.estado !== 'resolvido').slice(0, 60);
    const items = lista.map(a => {
      const p = this.alertParams(a);
      const meta = [];
      if (a.aprendizagem) meta.push(T('alert.learning'));
      if (a.nivel) {
        const escalado = a.historico.filter(h => h.acao === 'escalado').pop();
        meta.push(escalado ? T('alert.escalated', { n: escalado.nivel }) : T('alert.level', { n: a.nivel }));
      }
      if (a.normalizado) meta.push(T('alert.normalized', { hora: U.fmtTime(a.normalizadoEm), motivo: T('motivo.' + a.motivoFim) }));
      if (a.vistoPor) meta.push(T('alert.seenBy', { user: a.vistoPor, hora: U.fmtTime(a.vistoEm) }));
      if (a.resolvidoPor) meta.push(T('alert.resolvedBy', { user: a.resolvidoPor, hora: U.fmtTime(a.resolvidoEm) }));
      const corEstado = { novo: 'red', visto: 'amber', resolvido: 'green' }[a.estado];
      const corGravidade = { critico: 'red', aviso: 'amber', info: '' }[a.gravidade];
      return `
        <div class="alert ${a.gravidade} ${a.estado === 'resolvido' ? 'done' : ''}">
          <span class="barra"></span>
          <div class="corpo">
            <div class="alert-top"><b>${esc(T('alert.' + a.tipo))}</b><span class="hint">${esc(this.when(a.ts))}</span></div>
            <p>${esc(T('alert.' + a.tipo + '.d', p))}</p>
            <div class="meta"><span class="pill ${corGravidade}">${esc(T('sev.' + a.gravidade))}</span> <span class="pill ${corEstado}">${esc(T('st.' + a.estado))}</span>
              ${meta.length ? ' · ' + meta.map(esc).join(' · ') : ''}</div>
            ${a.estado !== 'resolvido' ? `<div class="actions">
              ${a.estado === 'novo' ? `<button class="btn small escuro" data-ack="${esc(a.id)}">${esc(T('btn.ack'))}</button>` : ''}
              <button class="btn small" data-resolve="${esc(a.id)}">${esc(T('btn.resolve'))}</button></div>` : ''}
          </div>
        </div>`;
    }).join('');
    const notifs = c.notificacoes.slice(0, 40).map(n =>
      `<li><b>${U.fmtTime(n.ts)}</b> · ${esc(T('chan.' + n.canal))} → ${esc(n.para)} <span class="hint">(${esc(T('circle.level', { n: n.nivel }))})</span>: ${esc(T('alert.' + n.tipo))}</li>`).join('');
    return `
      <div class="filtro">
        <button data-afilter="open" class="${this.alertFilter === 'open' ? 'on' : ''}">${esc(T('alerts.filter.open'))}</button>
        <button data-afilter="all" class="${this.alertFilter === 'all' ? 'on' : ''}">${esc(T('alerts.filter.all'))}</button>
      </div>
      ${items || `<div class="cartao vazio"><span>✓</span>${esc(T('alerts.empty'))}</div>`}
      <details class="historico">
        <summary>${esc(T('alerts.notifs'))} (${c.notificacoes.length})</summary>
        ${notifs ? `<ul class="notifs">${notifs}</ul>` : `<p class="hint">${esc(T('alerts.notifs.empty'))}</p>`}
      </details>`;
  },

  view_semana() {
    const w = this.sim.dados.weekly();
    const topo = this.topoRelatorio();
    const cabecalho = `<div class="cartao"><h3>${esc(T('week.title'))}</h3><p class="sub">${esc(T('week.sub'))}</p>`;
    if (w.nCur < 3 || w.nPrev < 3) return `${topo}${cabecalho}<p class="hint">${esc(T('week.nodata'))}</p></div>${this.weekChart(w)}`;
    const linhas = this.linhasRelatorio(w).map(l =>
      `<tr><td>${esc(l.nome)}</td><td class="num"><b>${esc(l.cur)}</b></td><td class="num">${esc(l.prev)}</td><td class="num ${l.cls}">${esc(l.chg)}</td></tr>`).join('');
    const avisos = w.flags.length ? `<ul class="flags">${w.flags.map(f => `<li>${esc(T(f))}</li>`).join('')}</ul>` : `<p class="hint">${esc(T('week.noflags'))}</p>`;
    return `${topo}
      <div class="cartao"><h3>${esc(T('week.flags'))}</h3><p class="sub">${esc(T('week.sub'))}</p>${avisos}</div>
      ${this.weekChart(w)}
      <div class="cartao"><h3>${esc(T('week.title'))}</h3>
        <table class="tbl"><thead><tr><th>${esc(T('week.metric'))}</th><th>${esc(T('week.cur'))}</th><th>${esc(T('week.prev'))}</th><th>${esc(T('week.change'))}</th></tr></thead><tbody>${linhas}</tbody></table>
      </div>
      <p class="so-impressao nota-pdf">${esc(T('week.pdf.nota'))}</p>`;
  },

  periodoRelatorio() {
    const hoje = new Date(this.sim.clock.now()); hoje.setHours(0, 0, 0, 0);
    const fim = new Date(hoje.getTime() - 864e5), inicio = new Date(hoje.getTime() - 7 * 864e5);
    const f = d => d.toLocaleDateString(Textos.locale(), { day: 'numeric', month: 'long' });
    return { inicio, fim, texto: `${f(inicio)} – ${f(fim)} ${fim.getFullYear()}` };
  },

  topoRelatorio() {
    const casa = this.casaAtual, p = this.periodoRelatorio();
    const gerado = new Date(this.sim.clock.now()).toLocaleString(Textos.locale(), { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' });
    return `
      <div class="acoes-relatorio"><span class="hint">${esc(p.texto)}</span>
        <button class="btn small escuro" data-pdf="1">⬇ ${esc(T('week.pdf'))}</button></div>
      <div class="so-impressao cabecalho-pdf">
        <img src="img/logotipo.jpg" alt="CasaAtenta">
        <div><h2>${esc(T('week.title'))} · ${esc(casa.tratamento)}</h2>
          <p>${esc(casa.localidade || '')}${casa.localidade ? ' · ' : ''}${esc(T('week.pdf.periodo', { periodo: p.texto }))}</p>
          <p class="hint">${esc(T('week.pdf.gerado', { data: gerado, nome: this.user().nome }))}</p></div>
      </div>`;
  },

  linhasRelatorio(w) {
    const fmt = (v, f) => v == null ? '—' : f === 'hm' ? U.fmtHM(v) : f === 'hours' ? v.toFixed(1) + ' h' : f === 'int' ? String(Math.round(v)) : v.toFixed(1);
    return w.metrics.map(m => {
      let chg = '—', cls = 'neutral';
      if (m.key === 'wake' && m.cur != null && m.prev != null) {
        const d = Math.round(m.cur - m.prev);
        chg = (d > 0 ? '+' : '') + d + ' min'; cls = Math.abs(d) >= 20 ? 'down' : 'neutral';
      } else if (m.change != null) {
        const pct = Math.round(m.change * 100);
        chg = (pct > 0 ? '▲ +' : pct < 0 ? '▼ ' : '') + pct + '%';
        if (Math.abs(m.change) >= 0.1 && m.betterWhen !== 'none') cls = (m.change > 0) === (m.betterWhen === 'up') ? 'up' : 'down';
      }
      return { nome: T('m.' + m.key), cur: fmt(m.cur, m.fmt), prev: fmt(m.prev, m.fmt), chg, cls };
    });
  },

  async descarregarPDF() {
    const casa = this.casaAtual, p = this.periodoRelatorio(), w = this.sim.dados.weekly();
    const gerado = new Date(this.sim.clock.now()).toLocaleString(Textos.locale(), { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' });
    const dados = {
      titulo: `${T('week.title')} · ${casa.tratamento}`,
      info: `${casa.localidade ? casa.localidade + ' · ' : ''}${T('week.pdf.periodo', { periodo: p.texto })}`,
      gerado: T('week.pdf.gerado', { data: gerado, nome: this.user().nome }),
      sub: T('week.sub'),
      semDados: w.nCur < 3 || w.nPrev < 3 ? T('week.nodata') : null,
      flagsTitulo: T('week.flags'), flags: w.flags.map(f => T(f)), semFlags: T('week.noflags'),
      graficoTitulo: T('week.chart'), graficoSub: T('week.chart.d'),
      legenda: [T('m.nightTrips'), T('week.chart.lit')],
      serie: w.series.map(s => {
        const d = new Date(s.data + 'T12:00:00');
        return { rotulo: `${d.getDate()}/${d.getMonth() + 1}`, noites: s.d ? s.d.nightTrips : null, luz: s.d ? s.d.lightTrips : null };
      }),
      tabelaTitulo: T('week.title'),
      cabecalhos: [T('week.metric'), T('week.cur'), T('week.prev'), T('week.change')],
      linhas: this.linhasRelatorio(w),
      nota: T('week.pdf.nota'),
    };
    const nomeFicheiro = `CasaAtenta-relatorio-${casa.tratamento.replace(/[^A-Za-zÀ-ÿ0-9]+/g, '')}-${U.dayKey(p.fim.getTime())}`;
    try {
      await RelatorioPDF.descarregar(dados, nomeFicheiro);
      this.toast(T('week.pdf.ok'));
    } catch (e) {
      Debug.erro('pdf', 'não foi possível gerar o PDF', e);
      this.toast(T('week.pdf.erro'));
    }
  },

  weekChart(w) {
    const W = 600, H = 150, L = 24, B = 24, top = 10;
    const max = Math.max(4, ...w.series.map(s => s.d ? s.d.nightTrips : 0));
    const bw = (W - L) / 14;
    const y = v => H - B - (H - B - top) * v / max;
    let s = `<svg viewBox="0 0 ${W} ${H}">`;
    for (let v = 0; v <= max; v++) s += `<line x1="${L}" x2="${W}" y1="${y(v)}" y2="${y(v)}" stroke="#efebe3"/>${v % 2 === 0 ? `<text x="${L - 5}" y="${y(v) + 3}" text-anchor="end">${v}</text>` : ''}`;
    w.series.forEach((sr, i) => {
      const x0 = L + i * bw;
      if (sr.d) {
        s += `<rect x="${x0 + 4}" y="${y(sr.d.nightTrips)}" width="${bw - 8}" height="${H - B - y(sr.d.nightTrips)}" rx="3" fill="var(--navy)"/>`;
        s += `<rect x="${x0 + 4}" y="${y(sr.d.lightTrips)}" width="${(bw - 8) / 2.5}" height="${H - B - y(sr.d.lightTrips)}" rx="1" fill="#f2a62a"/>`;
      }
      const d = new Date(sr.data + 'T12:00:00');
      s += `<text x="${x0 + bw / 2}" y="${H - 8}" text-anchor="middle">${d.getDate()}/${d.getMonth() + 1}</text>`;
    });
    s += '</svg>';
    return `<div class="cartao"><h3>${esc(T('week.chart'))}</h3><p class="sub">${esc(T('week.chart.d'))}</p><div class="chart">${s}</div>
      <div class="chart-legend"><span><i style="background:var(--navy)"></i>${esc(T('m.nightTrips'))}</span><span><i style="background:#f2a62a"></i>${esc(T('week.chart.lit'))}</span></div></div>`;
  },

  view_definicoes() {
    const subnav = SUB_DEFINICOES.map(s => `<button data-sub="${s}" class="${s === this.sub ? 'on' : ''}">${esc(T('sub.' + s))}</button>`).join('');
    return `<div class="subnav">${subnav}</div>${this['sub_' + this.sub]()}`;
  },

  sub_dispositivos() {
    const c = this.sim.dados;
    const ordem = DISPOSITIVOS.map(d => d.id);
    const linhas = c.dispositivos.slice().sort((a, b) => ordem.indexOf(a.id) - ordem.indexOf(b.id)).map(d => {
      const bateria = d.bateria == null ? `<span class="hint">${esc(T('dev.mains'))}</span>`
        : `<span class="batt ${d.bateria <= 15 ? 'low' : ''}"><span style="width:${d.bateria}%"></span></span>${d.bateria}%`;
      return `<tr><td><b>${esc(T('dev.' + d.id))}</b><br><span class="hint">${esc(T('room.' + d.divisao))}</span></td>
        <td class="num">${bateria}</td><td>${esc(this.ago(d.ultimoContacto))}</td>
        <td><span class="pill ${d.online ? 'green' : 'red'}">${esc(T(d.online ? 'dev.online' : 'dev.offline'))}</span></td></tr>`;
    }).join('');
    return `<div class="cartao"><h3>${esc(T('sub.dispositivos'))}</h3><p class="sub">${esc(T('dev.note'))}</p>
      <table class="tbl"><thead><tr><th>${esc(T('dev.name'))}</th><th>${esc(T('dev.battery'))}</th><th>${esc(T('dev.last'))}</th><th>${esc(T('dev.status'))}</th></tr></thead><tbody>${linhas}</tbody></table></div>`;
  },

  sub_circulo() {
    const c = this.sim.dados;
    const items = c.contactos.map(x => `
      <div class="contact">
        <div class="lvl">${esc(T('circle.level', { n: x.nivel }))}</div>
        <div class="info"><b>${esc(x.nome)}</b>${x.id === this.userId ? ` <span class="pill">${esc(T('circle.you'))}</span>` : ''}<br>
          <span class="hint">${esc(T(x.relacao))} · ${x.canais.map(ch => esc(T('chan.' + ch))).join(', ')}</span></div>
        <select data-perm="${x.id}" aria-label="${esc(T('circle.perm'))}">
          <option value="tudo" ${x.permissao === 'tudo' ? 'selected' : ''}>${esc(T('perm.tudo'))}</option>
          <option value="alertas" ${x.permissao === 'alertas' ? 'selected' : ''}>${esc(T('perm.alertas'))}</option>
        </select>
        <label class="hint"><input type="checkbox" data-active="${x.id}" ${x.ativo ? 'checked' : ''}> ${esc(T('circle.active'))}</label>
        ${x.id !== this.userId ? `<button class="btn small danger" data-remover="${x.id}" title="${esc(T('circle.remover'))}">✕</button>` : ''}
      </div>`).join('');
    const relacoes = ['rel.filho_a', 'rel.neto_a', 'rel.familiar', 'rel.vizinho', 'rel.cuidador', 'rel.ipss'];
    const proximoNivel = Math.min(3, Math.max(...c.contactos.map(x => x.nivel)) + 1);
    const convite = `
      <form class="convite" data-form="convite" novalidate>
        <h3>${esc(T('circle.convidar'))}</h3><p class="sub">${esc(T('circle.convidar.d'))}</p>
        <div class="grelha-3">
          <div class="campo"><label for="cvNome">${esc(T('assist.nome'))}</label><input id="cvNome"></div>
          <div class="campo"><label for="cvEmail">E-mail</label><input id="cvEmail" type="email"></div>
          <div class="campo"><label for="cvRel">${esc(T('assist.relacao'))}</label><select id="cvRel">${relacoes.map(r => `<option value="${r}">${esc(T(r))}</option>`).join('')}</select></div>
          <div class="campo"><label for="cvNivel">${esc(T('circle.nivel'))}</label><select id="cvNivel">${[1, 2, 3].map(n => `<option value="${n}" ${n === proximoNivel ? 'selected' : ''}>${esc(T('circle.level', { n }))}</option>`).join('')}</select></div>
          <div class="campo"><label for="cvPerm">${esc(T('circle.perm'))}</label><select id="cvPerm"><option value="alertas">${esc(T('perm.alertas'))}</option><option value="tudo">${esc(T('perm.tudo'))}</option></select></div>
          <div class="campo"><label>${esc(T('circle.channels'))}</label><div class="canais">${['push', 'sms', 'email'].map(ch => `<label><input type="checkbox" id="cv_${ch}" ${ch !== 'email' ? 'checked' : ''}> ${esc(T('chan.' + ch))}</label>`).join('')}</div></div>
        </div>
        <button class="btn escuro" type="submit">${esc(T('circle.enviar'))}</button>
      </form>`;
    return `<div class="cartao"><h3>${esc(T('sub.circulo'))}</h3><p class="sub">${esc(T('circle.intro', { n: c.cfg.escalateMin }))}</p>${items}</div>
      <div class="cartao">${convite}</div>`;
  },

  cfgStatus() {
    const c = this.sim.dados;
    if (!c.cfgVersion) return '';
    const ok = c.estado && c.estado.cfgVersion === c.cfgVersion;
    return `<span class="pill ${ok ? 'green' : 'amber'}">${esc(ok ? T('set.applied', { v: c.cfgVersion }) : T('set.pending'))}</span>`;
  },

  sub_regras() {
    const c = this.sim.dados;
    const campos = DEFINICOES.map(([k, tipo]) =>
      `<label for="cfg_${k}">${esc(T('set.' + k))}</label><input id="cfg_${k}" data-cfg="${k}" type="${tipo}" value="${esc(c.cfg[k])}" ${tipo === 'number' ? 'min="0"' : ''}>`).join('');
    return `<div class="cartao"><h3>${esc(T('set.title'))}</h3><p class="sub">${esc(T('set.note'))}</p>
      <div class="form">${campos}</div>
      <div style="display:flex;gap:10px;align-items:center"><button class="btn escuro" data-save="1">${esc(T('set.save'))}</button><span id="cfgStatus">${this.cfgStatus()}</span></div></div>`;
  },

  sub_privacidade() {
    const c = this.sim.dados;
    const detalhe = (a) => {
      if (!a.detalhe) return '';
      if (a.acao === 'audit.mode') return T('mode.' + a.detalhe);
      if (a.acao === 'audit.ack' || a.acao === 'audit.resolve') return T('alert.' + a.detalhe);
      return a.detalhe;
    };
    const registo = c.auditoria.slice(0, 30).map(a => `<li><time>${esc(this.when(a.ts))}</time> <b>${esc(a.user)}</b> ${esc(T(a.acao))}${a.detalhe ? ' (' + esc(detalhe(a)) + ')' : ''}</li>`).join('');
    return `<div class="cartao"><h3>${esc(T('priv.title'))}</h3><p class="sub">${esc(T('priv.pause', { h: c.cfg.pauseHours }))}</p>
        <div class="privgrid">
          <div><b>${esc(T('priv.collect'))}</b>${esc(T('priv.collect.d'))}</div>
          <div><b>${esc(T('priv.not'))}</b>${esc(T('priv.not.d'))}</div>
          <div><b>${esc(T('priv.edge'))}</b>${esc(T('priv.edge.d'))}</div>
          <div><b>${esc(T('priv.retention'))}</b>${esc(T('priv.retention.d', { n: c.retencaoDias }))}</div>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn" data-export="1">${esc(T('priv.export'))}</button><button class="btn danger" data-delete="1">${esc(T('priv.delete'))}</button></div>
      </div>
      <div class="cartao"><h3>${esc(T('priv.audit'))}</h3>
        ${registo ? `<ul class="log">${registo}</ul>` : `<p class="hint">${esc(T('priv.audit.empty'))}</p>`}</div>`;
  },

  async onViewClick(e) {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.assist) {
      const a = this.assistente;
      if (b.dataset.assist === 'cancelar') this.fecharAssistente();
      else if (b.dataset.assist === 'voltar') { a.passo--; this.renderAssistente(); }
      else if (b.dataset.assist === 'gerar') { $('aKit').value = Casas.gerarCodigo(); Debug.log('plataforma', `código de demonstração gerado: ${$('aKit').value}`); }
      return;
    }
    if (!this.sim) return;
    const c = this.sim.dados, name = this.user().nome;
    if (b.dataset.remover) {
      if (confirm(T('circle.remover.confirm'))) this.depoisDeContactos(await c.removeContact(+b.dataset.remover, name));
      return;
    }
    else if (b.dataset.mode) c.setMode(b.dataset.mode, name);
    else if (b.dataset.ack) c.ack(b.dataset.ack, name);
    else if (b.dataset.resolve) c.resolve(b.dataset.resolve, name);
    else if (b.dataset.afilter) this.alertFilter = b.dataset.afilter;
    else if (b.dataset.pdf) { this.descarregarPDF(); return; }
    else if (b.dataset.sub) { this.sub = b.dataset.sub; Debug.log('plataforma', `definições: ${this.sub}`); }
    else if (b.dataset.irpara) this.tab = b.dataset.irpara;
    else if (b.dataset.save) {
      if (this.user().permissao !== 'tudo') { this.toast(T('set.noperm')); return; }
      const patch = {};
      document.querySelectorAll('[data-cfg]').forEach(inp => {
        const k = inp.dataset.cfg;
        patch[k] = inp.type === 'number' ? Math.max(0, Number(inp.value)) : inp.value;
      });
      Debug.log('plataforma', 'a guardar definições', patch);
      c.saveConfig(patch, name);
    } else if (b.dataset.export) {
      const dados = await c.exportData(name);
      if (!dados) { this.toast(T('priv.export.erro')); return; }
      const blob = new Blob([JSON.stringify(dados, null, 2)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = 'casaatenta-dados.json'; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    } else if (b.dataset.delete) {
      if (confirm(T('priv.delete.confirm'))) c.deleteHistory(name);
    } else return;
    this.renderFamily(true);
  },

  async onViewChange(e) {
    if (!this.sim || this.assistente) return;
    const c = this.sim.dados, name = this.user().nome;
    const el = e.target;
    let r;
    if (el.dataset.perm) r = await c.setContact(+el.dataset.perm, { permissao: el.value }, name);
    else if (el.dataset.active) r = await c.setContact(+el.dataset.active, { ativo: el.checked }, name);
    else return;
    this.depoisDeContactos(r);
  },
};

document.addEventListener('DOMContentLoaded', async () => {
  sessao = await Contas.exigirSessao();
  if (sessao) Plataforma.init();
});
