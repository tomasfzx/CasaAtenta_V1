class BrokerMQTT {
  constructor(nome) {
    this.nome = nome;
    this.subscricoes = [];
    this.retidas = new Map();
    this.observadores = [];
    this.contador = 0;
  }

  static match(filtro, topico) {
    const f = filtro.split('/');
    const t = topico.split('/');
    for (let i = 0; i < f.length; i++) {
      if (f[i] === '#') return true;
      if (i >= t.length) return false;
      if (f[i] !== '+' && f[i] !== t[i]) return false;
    }
    return f.length === t.length;
  }

  subscribe(filtro, funcao) {
    this.subscricoes.push({ filtro, funcao });
    Debug.log('mqtt-' + this.nome, `subscribe "${filtro}"`);
    for (const [topico, texto] of this.retidas) {
      if (BrokerMQTT.match(filtro, topico)) funcao(topico, JSON.parse(texto));
    }
  }

  getRetained(topico) {
    const texto = this.retidas.get(topico);
    return texto === undefined ? undefined : JSON.parse(texto);
  }

  publish(topico, payload, opcoes = {}) {
    const texto = JSON.stringify(payload);
    this.contador++;
    if (opcoes.retain) this.retidas.set(topico, texto);
    Debug.log('mqtt-' + this.nome, `publish ${topico}${opcoes.retain ? ' (retain)' : ''}`, texto);

    for (const obs of this.observadores) obs(this.nome, topico, texto);
    for (const s of this.subscricoes.slice()) {
      if (!BrokerMQTT.match(s.filtro, topico)) continue;
      try {
        s.funcao(topico, JSON.parse(texto));
      } catch (e) {
        Debug.erro('mqtt-' + this.nome, `erro ao tratar ${topico}: ${e.message}`, e);
      }
    }
  }

  tap(funcao) { this.observadores.push(funcao); }
}
