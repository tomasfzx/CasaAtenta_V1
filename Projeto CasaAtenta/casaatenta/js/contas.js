const Contas = {
  validarEmail(email) { return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email); },

  async registar(nome, email, senha) {
    Debug.log('contas', `pedido de registo: ${email}`);
    const r = await Api.post('registar.php', { nome, email, senha });
    if (r.ok) Debug.info('contas', `conta criada: ${r.sessao.email}`);
    return r;
  },

  async entrar(email, senha, lembrar) {
    Debug.log('contas', `tentativa de login: ${email}`);
    const r = await Api.post('entrar.php', { email, senha, lembrar });
    if (r.ok) Debug.info('contas', `login com sucesso: ${r.sessao.email}`);
    return r;
  },

  async sessao() {
    const r = await Api.get('sessao.php');
    return r.ok ? r.sessao : null;
  },

  async sair() {
    await Api.post('sair.php');
    Debug.info('contas', 'sessão terminada');
  },

  async exigirSessao() {
    const s = await this.sessao();
    if (!s) {
      Debug.aviso('contas', 'sem sessão iniciada, a redirecionar para o login');
      location.href = 'login.html';
      return null;
    }
    return s;
  },
};
