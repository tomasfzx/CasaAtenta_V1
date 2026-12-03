Debug.info('site', 'página carregada');

const menu = document.getElementById('menu');
const menuLinks = document.getElementById('menuLinks');
document.getElementById('menuBotao').addEventListener('click', () => menuLinks.classList.toggle('aberto'));
menuLinks.addEventListener('click', (e) => { if (e.target.tagName === 'A') menuLinks.classList.remove('aberto'); });
window.addEventListener('scroll', () => menu.classList.toggle('com-sombra', window.scrollY > 10));

Contas.sessao().then(sessaoAtual => {
  if (!sessaoAtual) return;
  const botao = document.getElementById('botaoEntrar');
  botao.dataset.t = 'nav.conta';
  botao.dataset.pt = 'A minha conta';
  botao.textContent = Lingua.t('nav.conta', 'A minha conta');
  botao.href = 'plataforma.html';
  Debug.log('site', `sessão encontrada: ${sessaoAtual.email}`);
});

document.getElementById('formContacto').addEventListener('submit', async (e) => {
  e.preventDefault();
  const caixa = document.getElementById('contactoMensagem');
  const nome = document.getElementById('cNome').value.trim();
  const email = document.getElementById('cEmail').value.trim();
  const texto = document.getElementById('cTexto').value.trim();
  if (!nome || !texto || !Contas.validarEmail(email)) {
    caixa.innerHTML = `<div class="erro-msg">${Lingua.t('contacto.erro', 'Preencha o nome, um e-mail válido e a mensagem.')}</div>`;
    Debug.aviso('site', 'formulário de contacto incompleto');
    return;
  }
  const r = await Api.post('contacto.php', { nome, email, tipo: document.getElementById('cTipo').value, texto });
  if (!r.ok) {
    caixa.innerHTML = `<div class="erro-msg">${Lingua.t('contacto.semServidor', 'Não foi possível enviar a mensagem. Tente mais tarde.')}</div>`;
    return;
  }
  Debug.info('site', 'mensagem de contacto guardada', { nome, email });
  caixa.innerHTML = `<div class="ok-msg">${Lingua.t('contacto.ok', 'Obrigado! Recebemos a sua mensagem e vamos responder em breve.')}</div>`;
  e.target.reset();
});

const Som = {
  ligado: localStorage.getItem('casaatenta_som') !== '0',
  volume: Number(localStorage.getItem('casaatenta_volume') ?? 0.8),
  ctx: null,
  mestre: null,
  saida: null,
  musicaGain: null,
  acordes: [],
  acordeAtual: null,
  voz: null,
  aFalar: false,
  gravacoes: [],
  gravacaoAtual: null,

  ACORDES: {
    dia: [130.81, 196.0, 246.94, 329.63],
    noite: [110.0, 164.81, 196.0, 261.63],
    alerta: [146.83, 220.0, 261.63, 349.23],
    relatorio: [87.31, 130.81, 164.81, 220.0],
    final: [130.81, 196.0, 293.66, 329.63],
  },

  carregarGravacoes(total) {
    for (let i = 0; i < total; i++) {
      const ficheiro = `audio/narracao-${i + 1}.mp3`;
      const a = new Audio(ficheiro);
      a.preload = 'auto';
      a.addEventListener('canplaythrough', () => {
        if (!this.gravacoes[i]) Debug.info('som', `narração gravada encontrada: ${ficheiro}`);
        this.gravacoes[i] = a;
      });
      a.addEventListener('error', () => Debug.log('som', `sem ${ficheiro}, vai usar a voz do sistema`));
      a.addEventListener('ended', () => this.fimDaFala());
    }
  },

  iniciar() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) { Debug.aviso('som', 'Web Audio não suportado neste browser'); return; }
    const ctx = this.ctx = new AC();

    this.mestre = ctx.createGain();
    this.mestre.gain.value = this.ligado ? this.volume : 0;
    this.mestre.connect(ctx.destination);

    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -20; comp.ratio.value = 3;
    comp.connect(this.mestre);

    const reverb = ctx.createConvolver();
    const dur = 2.6, n = Math.floor(ctx.sampleRate * dur);
    const impulso = ctx.createBuffer(2, n, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = impulso.getChannelData(c);
      for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3);
    }
    reverb.buffer = impulso;
    const reverbGain = ctx.createGain(); reverbGain.gain.value = 0.35;
    reverb.connect(reverbGain); reverbGain.connect(comp);

    this.saida = ctx.createGain();
    this.saida.connect(comp);
    this.saida.connect(reverb);

    this.musicaGain = ctx.createGain();
    this.musicaGain.gain.value = 1;
    this.musicaGain.connect(this.saida);

    this.escolherVoz();
    Debug.info('som', 'áudio iniciado (reverb + compressor)');
  },

  escolherVoz() {
    if (!('speechSynthesis' in window)) { Debug.aviso('som', 'sem síntese de voz neste browser'); return; }
    const pontos = (v) => {
      const nome = v.name.toLowerCase(), l = v.lang.toLowerCase().replace('_', '-');
      let p = /natural|online|neural/.test(nome) ? 0 : /google/.test(nome) ? 10 : 20;
      if (l !== 'pt-pt') p += 5;
      return p;
    };
    const lista = speechSynthesis.getVoices()
      .filter(v => v.lang.toLowerCase().startsWith('pt'))
      .sort((a, b) => pontos(a) - pontos(b));
    this.voz = lista[0] || null;
    Debug.log('som', this.voz ? `voz escolhida: ${this.voz.name}` : 'sem voz portuguesa instalada');
  },

  baixarMusica(baixar) {
    if (!this.musicaGain) return;
    const t = this.ctx.currentTime;
    this.musicaGain.gain.cancelScheduledValues(t);
    this.musicaGain.gain.setValueAtTime(this.musicaGain.gain.value, t);
    this.musicaGain.gain.linearRampToValueAtTime(baixar ? 0.35 : 1, t + (baixar ? 0.3 : 1.2));
  },

  falar(indice, texto) {
    if (!this.ligado) return;
    this.calar();
    this.aFalar = true;
    this.baixarMusica(true);
    const gravacao = this.gravacoes[indice];
    if (gravacao) {
      gravacao.currentTime = 0;
      gravacao.volume = this.volume;
      gravacao.play().catch(e => { Debug.aviso('som', 'não foi possível tocar a gravação: ' + e.message); this.fimDaFala(); });
      this.gravacaoAtual = gravacao;
      Debug.log('som', `narração gravada ${indice + 1}`);
      return;
    }
    if (!('speechSynthesis' in window)) { this.fimDaFala(); return; }
    const frase = new SpeechSynthesisUtterance(texto.replace(/\bD\. /g, 'Dona '));
    frase.lang = 'pt-PT';
    frase.volume = this.volume;
    if (this.voz) frase.voice = this.voz;
    frase.rate = this.voz && /natural|online|neural/i.test(this.voz.name) ? 1 : 0.94;
    frase.onend = () => this.fimDaFala();
    frase.onerror = () => this.fimDaFala();
    speechSynthesis.speak(frase);
    Debug.log('som', `narração (voz do sistema): "${texto}"`);
  },

  fimDaFala() {
    if (!this.aFalar) return;
    this.aFalar = false;
    this.baixarMusica(false);
  },

  calar() {
    if ('speechSynthesis' in window) speechSynthesis.cancel();
    if (this.gravacaoAtual) { this.gravacaoAtual.pause(); this.gravacaoAtual = null; }
    this.aFalar = false;
  },

  tocarAcorde(nome) {
    if (!this.ctx || this.acordeAtual === nome) return;
    this.acordeAtual = nome;
    const ctx = this.ctx, t = ctx.currentTime;
    this.desvanecer(2.5);

    const grupo = ctx.createGain();
    grupo.gain.setValueAtTime(0, t);
    grupo.gain.linearRampToValueAtTime(1, t + 2.5);
    const filtro = ctx.createBiquadFilter();
    filtro.type = 'lowpass'; filtro.frequency.value = 700; filtro.Q.value = 0.5;
    const lfo = ctx.createOscillator(), lfoGain = ctx.createGain();
    lfo.frequency.value = 0.07; lfoGain.gain.value = 250;
    lfo.connect(lfoGain); lfoGain.connect(filtro.frequency);
    filtro.connect(grupo); grupo.connect(this.musicaGain);

    const osciladores = [lfo];
    this.ACORDES[nome].forEach((f, i) => {
      for (const desafinar of [-5, 5]) {
        const osc = ctx.createOscillator(), g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = f;
        osc.detune.value = desafinar;
        g.gain.value = i === 0 ? 0.035 : 0.022;
        osc.connect(g); g.connect(filtro);
        osciladores.push(osc);
      }
    });
    osciladores.forEach(o => o.start(t));
    this.acordes.push({ grupo, osciladores });
    Debug.log('som', `música: acorde "${nome}"`);
  },

  desvanecer(segundos) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    for (const a of this.acordes) {
      a.grupo.gain.cancelScheduledValues(t);
      a.grupo.gain.setValueAtTime(a.grupo.gain.value, t);
      a.grupo.gain.linearRampToValueAtTime(0, t + segundos);
      a.osciladores.forEach(o => o.stop(t + segundos + 0.1));
    }
    this.acordes = [];
  },

  pararMusica(segundos = 0.8) { this.desvanecer(segundos); this.acordeAtual = null; },

  nota(freq, quando, duracao = 1.2, volume = 0.1) {
    const ctx = this.ctx;
    for (const [mult, vol] of [[1, volume], [2.76, volume * 0.25]]) {
      const osc = ctx.createOscillator(), g = ctx.createGain();
      osc.type = 'sine'; osc.frequency.value = freq * mult;
      g.gain.setValueAtTime(0, quando);
      g.gain.linearRampToValueAtTime(vol, quando + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, quando + duracao / mult);
      osc.connect(g); g.connect(this.saida);
      osc.start(quando); osc.stop(quando + duracao + 0.05);
    }
  },

  efeito(tipo) {
    if (!this.ctx || !this.ligado) return;
    const t = this.ctx.currentTime;
    Debug.log('som', `efeito: ${tipo}`);
    if (tipo === 'luz') { this.nota(1046.5, t, 2.2, 0.05); this.nota(1568, t + 0.12, 2.0, 0.035); }
    else if (tipo === 'alerta') { [880, 660, 880, 660].forEach((f, i) => this.nota(f, t + i * 0.18, 0.6, 0.09)); }
    else if (tipo === 'notif') { this.nota(1318.5, t, 0.7, 0.08); this.nota(987.8, t + 0.13, 0.9, 0.08); }
    else if (tipo === 'ok') { this.nota(784, t, 0.6, 0.07); this.nota(1174.7, t + 0.12, 0.9, 0.07); }
    else if (tipo === 'final') { [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => this.nota(f, t + i * 0.16, 2.6, 0.06)); }
  },

  alternar() {
    this.ligado = !this.ligado;
    localStorage.setItem('casaatenta_som', this.ligado ? '1' : '0');
    if (this.mestre) this.mestre.gain.setTargetAtTime(this.ligado ? this.volume : 0, this.ctx.currentTime, 0.05);
    if (!this.ligado) this.calar();
    Debug.info('som', this.ligado ? 'som ligado' : 'som desligado');
  },

  mudarVolume(v) {
    this.volume = Math.max(0, Math.min(1, v));
    localStorage.setItem('casaatenta_volume', String(this.volume));
    if (this.mestre && this.ligado) this.mestre.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.05);
    if (this.gravacaoAtual) this.gravacaoAtual.volume = this.volume;
    Debug.log('som', `volume: ${Math.round(this.volume * 100)}%`);
  },
};
if ('speechSynthesis' in window) speechSynthesis.onvoiceschanged = () => Som.escolherVoz();

const ESCALA = 1.3;

const Demo = {
  duracao: 45 * ESCALA,
  tempo: 0,
  legendaAtual: -1,
  esperaDesde: null,
  efeitos: [[9.3, 'luz'], [10.6, 'luz'], [22.5, 'alerta'], [26, 'notif'], [27.5, 'notif'], [28.5, 'ok'], [39.2, 'final']],
  aTocar: false,
  ultimo: null,
  svg: document.getElementById('demoSvg'),
  legenda: document.getElementById('demoLegenda'),

  legendas: [
    [0.5, 3.5, 'Esta é a D. Maria. Tem 82 anos e vive sozinha.'],
    [3.5, 7, 'Em casa dela instalámos sensores discretos: sem câmaras e sem pulseiras.'],
    [7, 9.5, 'São três e dez da manhã. A D. Maria acorda e levanta-se no escuro.'],
    [9.5, 14, 'O gateway vê a cama vazia, o escuro e o movimento, e acende a luz a 18%.'],
    [14, 19, 'Quando volta para a cama, a luz apaga-se. Tudo é decidido em casa, mesmo sem Internet.'],
    [19, 23, 'Noutro dia, a D. Maria fica demasiado tempo na casa de banho, sem se mexer.'],
    [23, 27, 'A Ana, a filha, recebe logo um alerta no telemóvel.'],
    [27, 31, 'Se ninguém responder em 10 minutos, avisamos o vizinho e a instituição.'],
    [31, 39, 'Todas as semanas, um resumo ajuda a notar mudanças lentas.'],
  ],

  TEXTOS: {
    quarto: 'Quarto', corredor: 'Corredor', wc: 'Casa de banho',
    sensorMov: 'sensor de movimento', tapete: 'tapete na cama', luz: 'luz de presença',
    wcMin: 'Casa de banho: {n} min', semMov: 'sem movimento noutra divisão', telAna: 'Telemóvel da Ana',
    n1t: '⚠ Possível queda', n1: 'Casa de banho há 45 min · CRÍTICO',
    n2t: 'Sem resposta em 10 min', n2: 'Rui (vizinho) foi avisado por SMS',
    n3t: 'IPSS Santa Maria', n3: 'Nível 3 também notificado', visto: '✓ Ana: Vi, vou ligar',
    dias: ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'],
    relatorio: 'Relatório semanal', idas: 'Idas à casa de banho durante a noite',
    c1: 'idas noturnas à casa', c2: 'de banho esta semana', c3: 'Pode valer a pena falar', c4: 'com o médico de família.',
    slogan: 'APOIO DISCRETO A QUEM VIVE SOZINHO',
  },
  tx(chave) { return this.TEXTOS[chave]; },

  iniciar() {
    const video = document.getElementById('videoReal');
    video.addEventListener('loadeddata', () => {
      Debug.info('demo', 'encontrado video/demo.mp4, a usar o vídeo real');
      video.hidden = false;
      document.getElementById('demoPalco').hidden = true;
      document.getElementById('demoControlos').hidden = true;
    });
    video.addEventListener('error', () => Debug.log('demo', 'video/demo.mp4 não existe, a usar a demonstração animada'));
    video.src = 'video/demo.mp4';
    Som.carregarGravacoes(this.legendas.length);

    document.getElementById('demoPalco').addEventListener('click', () => this.alternar());
    document.getElementById('demoPlay').addEventListener('click', () => this.alternar());
    document.getElementById('demoSom').addEventListener('click', () => {
      Som.alternar();
      this.botaoSom();
      if (Som.ligado && this.aTocar) { Som.iniciar(); this.atualizarAudio(true); }
    });
    const barraVolume = document.getElementById('demoVolume');
    barraVolume.value = Math.round(Som.volume * 100);
    barraVolume.addEventListener('input', () => {
      Som.mudarVolume(barraVolume.value / 100);
      if (!Som.ligado && Som.volume > 0) {
        Som.alternar();
        if (this.aTocar) { Som.iniciar(); this.atualizarAudio(true); }
      }
      this.botaoSom();
    });
    document.getElementById('demoBarra').addEventListener('click', (e) => {
      const r = e.currentTarget.getBoundingClientRect();
      this.tempo = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * this.duracao;
      Debug.log('demo', `saltar para ${this.tempo.toFixed(1)} s`);
      this.desenhar();
      if (this.aTocar) this.atualizarAudio(true);
    });
    this.botaoSom();
    Som.escolherVoz();
    this.desenhar();
  },

  botaoSom() {
    const b = document.getElementById('demoSom');
    b.textContent = !Som.ligado || Som.volume === 0 ? '🔇' : Som.volume < 0.4 ? '🔉' : '🔊';
    document.getElementById('demoVolume').style.setProperty('--nivel', (Som.ligado ? Som.volume * 100 : 0) + '%');
    b.setAttribute('aria-label', Som.ligado ? 'Tirar o som' : 'Ligar o som');
  },

  alternar() {
    if (this.tempo >= this.duracao) { this.tempo = 0; this.legendaAtual = -1; }
    this.aTocar = !this.aTocar;
    Debug.log('demo', this.aTocar ? 'play' : 'pausa');
    document.getElementById('demoPlayGrande').hidden = this.aTocar;
    document.getElementById('demoPlay').textContent = this.aTocar ? '❚❚' : '▶';
    this.ultimo = null;
    this.esperaDesde = null;
    if (this.aTocar) {
      Som.iniciar();
      this.atualizarAudio(true);
      requestAnimationFrame((t) => this.ciclo(t));
    } else {
      Som.calar(); Som.pararMusica();
    }
  },

  acordePara(t) { return t < 7 ? 'dia' : t < 19 ? 'noite' : t < 31 ? 'alerta' : t < 39 ? 'relatorio' : 'final'; },

  atualizarAudio(recomecar) {
    const t = this.tempo / ESCALA;
    Som.tocarAcorde(this.acordePara(t));
    const indice = this.legendas.findIndex(([a, b]) => t >= a && t < b);
    if (indice !== this.legendaAtual || recomecar) {
      this.legendaAtual = indice;
      if (indice >= 0) Som.falar(indice, this.legendas[indice][2]); else if (recomecar) Som.calar();
    }
  },

  ciclo(agora) {
    if (!this.aTocar) return;
    const antes = this.tempo / ESCALA;
    let novo = this.ultimo === null ? this.tempo : this.tempo + (agora - this.ultimo) / 1000;
    this.ultimo = agora;

    const seguinte = this.legendas[this.legendaAtual + 1];
    if (Som.ligado && Som.aFalar && seguinte && novo / ESCALA >= seguinte[0]) {
      if (this.esperaDesde === null) { this.esperaDesde = agora; Debug.log('demo', 'à espera que a narração acabe'); }
      if (agora - this.esperaDesde < 4000) novo = Math.min(this.tempo, seguinte[0] * ESCALA - 0.001);
    } else {
      this.esperaDesde = null;
    }
    this.tempo = novo;

    const depois = this.tempo / ESCALA;
    for (const [quando, tipo] of this.efeitos) if (antes < quando && depois >= quando) Som.efeito(tipo);
    this.atualizarAudio(false);
    if (this.tempo >= this.duracao) {
      this.tempo = this.duracao;
      this.aTocar = false;
      document.getElementById('demoPlayGrande').hidden = false;
      document.getElementById('demoPlay').textContent = '↻';
      setTimeout(() => { if (!this.aTocar) Som.pararMusica(3); }, 1500);
      Debug.log('demo', 'fim da demonstração');
    }
    this.desenhar();
    if (this.aTocar) requestAnimationFrame((t) => this.ciclo(t));
  },

  entre(t, a, b) { return Math.max(0, Math.min(1, (t - a) / (b - a))); },
  suave(x) { return x * x * (3 - 2 * x); },
  mover(t, pontos) {
    if (t <= pontos[0][0]) return [pontos[0][1], pontos[0][2]];
    for (let i = 1; i < pontos.length; i++) {
      if (t <= pontos[i][0]) {
        const k = this.suave(this.entre(t, pontos[i - 1][0], pontos[i][0]));
        return [pontos[i - 1][1] + (pontos[i][1] - pontos[i - 1][1]) * k, pontos[i - 1][2] + (pontos[i][2] - pontos[i - 1][2]) * k];
      }
    }
    const u = pontos[pontos.length - 1];
    return [u[1], u[2]];
  },

  desenhar() {
    const t = this.tempo / ESCALA;
    let html;
    if (t < 19) html = this.cenaCasa(t);
    else if (t < 31) html = this.cenaAlerta(t);
    else if (t < 39) html = this.cenaRelatorio(t);
    else html = this.cenaFinal(t);
    this.svg.innerHTML = html;

    const leg = this.legendas.find(([a, b]) => t >= a && t < b);
    this.legenda.textContent = leg ? leg[2] : '';
    document.getElementById('demoProgresso').style.width = (this.tempo / this.duracao * 100) + '%';
    const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
    document.getElementById('demoTempo').textContent = `${mmss(this.tempo)} / ${mmss(this.duracao)}`;
  },

  planta(o) {
    const sensor = (x, y, on, k) => `<g opacity="${o.sensores[k] ?? 1}"><circle cx="${x}" cy="${y}" r="7" fill="${on ? '#2b6f7e' : '#9aa7b6'}"/>${on ? `<circle cx="${x}" cy="${y}" r="16" fill="none" stroke="#2b6f7e" stroke-width="2" opacity=".5"/>` : ''}</g>`;
    return `
      <rect x="140" y="90" width="240" height="260" fill="#fbf9f4" stroke="#8b98a3" stroke-width="3"/>
      <rect x="380" y="90" width="100" height="260" fill="#fbf9f4" stroke="#8b98a3" stroke-width="3"/>
      <rect x="480" y="90" width="180" height="260" fill="#fbf9f4" stroke="#8b98a3" stroke-width="3"/>
      <rect x="165" y="125" width="95" height="160" rx="10" fill="${o.camaOcupada ? '#cfe0ea' : '#ece7dc'}" stroke="#b9c2c9"/>
      <rect x="175" y="133" width="75" height="24" rx="6" fill="#fff" stroke="#b9c2c9"/>
      <ellipse cx="600" cy="300" rx="24" ry="30" fill="#ece7dc" stroke="#b9c2c9"/>
      <rect x="510" y="110" width="120" height="55" rx="14" fill="#ece7dc" stroke="#b9c2c9"/>
      <rect x="140" y="90" width="520" height="260" fill="#0b1820" opacity="${o.noite}"/>
      <circle cx="300" cy="215" r="150" fill="url(#brilho)" opacity="${o.luzQuarto}"/>
      <circle cx="430" cy="225" r="130" fill="url(#brilho)" opacity="${o.luzCorredor}"/>
      <text x="260" y="338" text-anchor="middle" font-size="15" fill="#8b98a3">${this.tx('quarto')}</text>
      <text x="430" y="338" text-anchor="middle" font-size="13" fill="#8b98a3">${this.tx('corredor')}</text>
      <text x="570" y="338" text-anchor="middle" font-size="15" fill="#8b98a3">${this.tx('wc')}</text>
      ${sensor(360, 110, o.mov === 'quarto', 0)}
      ${sensor(460, 110, o.mov === 'corredor', 1)}
      ${sensor(640, 110, o.mov === 'wc', 2)}
      <g opacity="${o.sensores[3] ?? 1}"><rect x="160" y="290" width="105" height="6" rx="3" fill="#f2a62a"/></g>
      <g opacity="${o.sensores[4] ?? 1}"><circle cx="300" cy="215" r="6" fill="${o.luzQuarto > .3 ? '#f2a62a' : '#c3ccd7'}"/><circle cx="430" cy="225" r="6" fill="${o.luzCorredor > .3 ? '#f2a62a' : '#c3ccd7'}"/></g>
      ${o.pessoa ? `<circle cx="${o.pessoa[0]}" cy="${o.pessoa[1]}" r="14" fill="${o.corPessoa || '#17313f'}" stroke="#fff" stroke-width="3"/>` : ''}`;
  },

  defs() {
    return `<defs><radialGradient id="brilho"><stop offset="0" stop-color="#ffd27a" stop-opacity=".9"/><stop offset="1" stop-color="#ffd27a" stop-opacity="0"/></radialGradient></defs>`;
  },

  relogio(x, y, texto, cor = '#fff') {
    return `<text x="${x}" y="${y}" font-size="30" font-weight="600" fill="${cor}" text-anchor="end">${texto}</text>`;
  },

  cenaCasa(t) {
    const noite = 0.68 * this.entre(t, 6.5, 7.5);
    const sensores = [0, 1, 2, 3, 4].map(i => this.entre(t, 3.5 + i * 0.6, 4 + i * 0.6));
    const p = this.mover(t, [[9, 212, 205], [10, 300, 240], [11.5, 430, 240], [13, 565, 215], [15, 565, 215], [16.5, 430, 240], [17.5, 300, 240], [18, 212, 205]]);
    let mov = null;
    if (t > 9 && t < 10.2) mov = 'quarto'; else if (t > 10.2 && t < 12) mov = 'corredor'; else if (t > 12 && t < 15) mov = 'wc'; else if (t > 15 && t < 16.8) mov = 'corredor'; else if (t > 16.8 && t < 17.8) mov = 'quarto';
    const luzQuarto = this.entre(t, 9.3, 9.9) * (1 - this.entre(t, 18, 18.6));
    const luzCorredor = this.entre(t, 10.6, 11.2) * (1 - this.entre(t, 18, 18.6));
    const fundo = t < 7 ? '#f7f4ee' : '#0d1c24';
    const horas = t < 7 ? '' : this.relogio(760, 55, t < 14 ? '03:10' : t < 17 ? '03:14' : '03:18');
    const etiquetas = t > 3.5 && t < 7 ? `
      <g font-size="14" fill="#17313f" opacity="${this.entre(t, 4, 4.6)}">
        <text x="360" y="80" text-anchor="middle">${this.tx('sensorMov')}</text>
        <text x="212" y="315" text-anchor="middle">${this.tx('tapete')}</text>
        <text x="365" y="200" text-anchor="end">${this.tx('luz')}</text>
      </g>` : '';
    return `${this.defs()}<rect width="800" height="450" fill="${fundo}"/>${horas}
      ${this.planta({ noite, sensores, pessoa: t > 0.3 ? p : null, mov, luzQuarto, luzCorredor, camaOcupada: t < 9.2 || t > 17.9 })}${etiquetas}`;
  },

  cenaAlerta(t) {
    const pulso = 18 + 8 * Math.sin(t * 5);
    const minutos = Math.min(45, Math.round(this.entre(t, 19, 22.5) * 45));
    const notif = (y, aparece, cor, titulo, texto) => {
      const k = this.suave(this.entre(t, aparece, aparece + 0.5));
      return k ? `<g opacity="${k}" transform="translate(0,${(1 - k) * -20})">
        <rect x="548" y="${y}" width="200" height="64" rx="12" fill="#fff"/>
        <rect x="548" y="${y}" width="5" height="64" rx="2" fill="${cor}"/>
        <text x="562" y="${y + 24}" font-size="13" font-weight="700" fill="#17313f">${titulo}</text>
        <text x="562" y="${y + 44}" font-size="11.5" fill="#5d6b75">${texto}</text></g>` : '';
    };
    const visto = this.entre(t, 28.5, 29);
    return `${this.defs()}<rect width="800" height="450" fill="#f7f4ee"/>
      <g transform="translate(-60,40) scale(.78)">
        ${this.planta({ noite: 0, sensores: [], pessoa: [565, 215], corPessoa: '#c8423b', mov: null, luzQuarto: 0, luzCorredor: 0, camaOcupada: false })}
        <circle cx="565" cy="215" r="${pulso + 10}" fill="none" stroke="#c8423b" stroke-width="3" opacity=".5"/>
      </g>
      <text x="40" y="58" font-size="22" font-weight="600" fill="#17313f">${this.tx('wcMin').replace('{n}', minutos)}</text>
      <text x="40" y="84" font-size="15" fill="#5d6b75">${this.tx('semMov')}</text>
      <rect x="530" y="40" width="236" height="380" rx="34" fill="#17313f"/>
      <rect x="540" y="50" width="216" height="360" rx="26" fill="#efeae0"/>
      <text x="648" y="84" font-size="14" text-anchor="middle" fill="#17313f" font-weight="600">${this.tx('telAna')}</text>
      ${notif(102, 22.5, '#c8423b', this.tx('n1t'), this.tx('n1'))}
      ${notif(178, 26, '#f2a62a', this.tx('n2t'), this.tx('n2'))}
      ${notif(254, 27.5, '#2b6f7e', this.tx('n3t'), this.tx('n3'))}
      <g opacity="${visto}"><rect x="572" y="342" width="152" height="40" rx="12" fill="#2f8a57"/><text x="648" y="368" font-size="15" text-anchor="middle" fill="#fff" font-weight="600">${this.tx('visto')}</text></g>`;
  },

  cenaRelatorio(t) {
    const valores = [1, 0, 1, 1, 2, 2, 3];
    const dias = this.tx('dias');
    let barras = '';
    valores.forEach((v, i) => {
      const h = v * 60 * this.suave(this.entre(t, 31.5 + i * 0.3, 32.3 + i * 0.3));
      barras += `<rect x="${110 + i * 62}" y="${300 - h}" width="40" height="${h}" rx="5" fill="${i >= 4 ? '#f2a62a' : '#17313f'}"/>
        <text x="${130 + i * 62}" y="324" font-size="13" text-anchor="middle" fill="#5d6b75">${dias[i]}</text>`;
    });
    const cartao = this.entre(t, 34.5, 35.2);
    return `<rect width="800" height="450" fill="#f7f4ee"/>
      <text x="80" y="70" font-size="26" font-weight="600" fill="#17313f">${this.tx('relatorio')}</text>
      <text x="80" y="98" font-size="15" fill="#5d6b75">${this.tx('idas')}</text>
      <line x1="90" y1="300" x2="560" y2="300" stroke="#d9d3c7" stroke-width="2"/>
      ${barras}
      <g opacity="${cartao}">
        <rect x="560" y="140" width="200" height="150" rx="16" fill="#fff" stroke="#e4e0d7"/>
        <text x="580" y="180" font-size="34" font-weight="700" fill="#c8423b">+40%</text>
        <text x="580" y="210" font-size="13" fill="#17313f">${this.tx('c1')}</text>
        <text x="580" y="228" font-size="13" fill="#17313f">${this.tx('c2')}</text>
        <text x="580" y="262" font-size="12" fill="#5d6b75">${this.tx('c3')}</text>
        <text x="580" y="278" font-size="12" fill="#5d6b75">${this.tx('c4')}</text>
      </g>`;
  },

  cenaFinal(t) {
    const k = this.suave(this.entre(t, 39, 40.2));
    return `<rect width="800" height="450" fill="#f7f4ee"/>
      <g opacity="${k}" transform="translate(0,${(1 - k) * 15})">
        <g transform="translate(205,150) scale(1.3)">
          <path d="M6 37 42 6l36 31" stroke="#17313f" stroke-width="6.5" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
          <path d="M17 33v39a6 6 0 0 0 6 6h38a6 6 0 0 0 6-6V33" stroke="#17313f" stroke-width="6.5" stroke-linecap="round" fill="none"/>
          <path d="M30 32a17 17 0 0 1 24 0" stroke="#f2a62a" stroke-width="4.5" stroke-linecap="round" fill="none"/>
          <circle cx="42" cy="56" r="19" fill="#f5e4c6"/><circle cx="42" cy="56" r="11.5" fill="#f2a62a"/><circle cx="42" cy="56" r="4.5" fill="#17313f"/>
        </g>
        <text x="335" y="240" font-size="64" fill="#17313f" font-family="Outfit, Segoe UI, sans-serif"><tspan font-weight="800">Casa</tspan><tspan font-weight="300">Atenta</tspan></text>
        <text x="400" y="305" font-size="15" letter-spacing="4" text-anchor="middle" fill="#4f6470">${this.tx('slogan')}</text>
      </g>`;
  },
};

Demo.iniciar();
Lingua.iniciar();
