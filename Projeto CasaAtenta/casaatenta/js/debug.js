const Debug = {
  ativo: false,
  silencio: false,
  relogio: null,
  historico: [],

  iniciar() {
    const url = new URLSearchParams(location.search);
    if (url.get('debug') === '1') localStorage.setItem('casaatenta_debug', '1');
    if (url.get('debug') === '0') localStorage.removeItem('casaatenta_debug');
    this.ativo = localStorage.getItem('casaatenta_debug') === '1';
    if (this.ativo) console.log('%c[CasaAtenta] Modo debug LIGADO (Debug.desligar() para desligar)', 'color:#f2a62a;font-weight:bold');
  },

  ligar() { localStorage.setItem('casaatenta_debug', '1'); this.ativo = true; return 'Debug ligado'; },
  desligar() { localStorage.removeItem('casaatenta_debug'); this.ativo = false; return 'Debug desligado'; },

  hora() {
    if (this.relogio) {
      const d = new Date(this.relogio.now());
      return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    }
    return new Date().toLocaleTimeString('pt-PT');
  },

  escrever(nivel, modulo, mensagem, dados) {
    if (this.silencio && nivel !== 'erro') return;
    if (nivel === 'debug' && !this.ativo) return;
    const linha = { hora: this.hora(), nivel, modulo, mensagem };
    this.historico.unshift(linha);
    if (this.historico.length > 300) this.historico.pop();

    const cores = { erro: '#c8423b', aviso: '#b7791f', info: '#1b6f8f', debug: '#7a8794' };
    const texto = `%c[${linha.hora}] [${modulo}] ${mensagem}`;
    const estilo = `color:${cores[nivel]}`;
    const fn = nivel === 'erro' ? console.error : nivel === 'aviso' ? console.warn : console.log;
    if (dados !== undefined) fn(texto, estilo, dados); else fn(texto, estilo);
  },

  log(modulo, mensagem, dados) { this.escrever('debug', modulo, mensagem, dados); },
  info(modulo, mensagem, dados) { this.escrever('info', modulo, mensagem, dados); },
  aviso(modulo, mensagem, dados) { this.escrever('aviso', modulo, mensagem, dados); },
  erro(modulo, mensagem, dados) { this.escrever('erro', modulo, mensagem, dados); },
};

Debug.iniciar();

window.addEventListener('error', (e) => Debug.erro('janela', e.message, `${e.filename}:${e.lineno}`));
