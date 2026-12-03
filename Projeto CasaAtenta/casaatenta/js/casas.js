const Casas = {
  async doUtilizador() {
    const r = await Api.get('casas.php');
    if (!r.ok) { Debug.erro('casas', 'não foi possível carregar as casas: ' + r.erro); return []; }
    Debug.log('casas', `${r.casas.length} casa(s) carregada(s) da base de dados`);
    return r.casas;
  },

  validarCodigo(codigo) {
    codigo = codigo.trim().toUpperCase();
    if (!/^CA-[A-Z0-9]{4}-[0-9]{2}$/.test(codigo)) return { ok: false, erro: 'kit.formato' };
    return { ok: true, codigo };
  },

  gerarCodigo() {
    const letras = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let parte = '';
    for (let i = 0; i < 4; i++) parte += letras[Math.floor(Math.random() * letras.length)];
    return `CA-${parte}-${String(Math.floor(Math.random() * 90) + 10)}`;
  },

  gerarPerfil(seed) {
    const r = Utils.rng(seed);
    return {
      acordar: Math.round(420 + r() * 90),
      deitar: Math.round(1290 + r() * 110),
      idasNoite: +(0.4 + r() * 1.3).toFixed(2),
      saidas: +(0.35 + r() * 0.5).toFixed(2),
    };
  },

  async criar(dados) {
    const seed = Math.floor(Math.random() * 1e6);
    const r = await Api.post('casas.php', { ...dados, seed, perfil: this.gerarPerfil(seed) });
    if (r.ok) Debug.info('casas', `nova casa criada: ${r.id} (${dados.tratamento}, kit ${dados.codigoKit})`);
    return r;
  },

  diasDesdeInstalacao(casa) {
    if (casa.demo) return null;
    return Math.max(0, Math.floor((Date.now() - new Date(casa.criadaEm).getTime()) / DIA));
  },
};
