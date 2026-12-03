const Api = {
  PASTA: 'api/',

  async pedir(ficheiro, opcoes) {
    const metodo = opcoes.method || 'GET';
    Debug.log('api', `${metodo} ${ficheiro}`);
    try {
      const resposta = await fetch(this.PASTA + ficheiro, { credentials: 'same-origin', ...opcoes });
      const json = await resposta.json();
      if (!json.ok && json.erro) Debug.aviso('api', `${ficheiro}: ${json.erro}`);
      return json;
    } catch (e) {
      Debug.erro('api', `sem resposta de ${ficheiro}. O Apache e o MySQL estão ligados no XAMPP?`, e);
      return { ok: false, erro: 'Sem ligação ao servidor. Confirme que o Apache e o MySQL estão ligados no XAMPP.' };
    }
  },

  get(ficheiro, parametros) {
    const query = parametros ? '?' + new URLSearchParams(parametros) : '';
    return this.pedir(ficheiro + query, {});
  },

  post(ficheiro, dados = {}) {
    return this.pedir(ficheiro, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(dados),
    });
  },
};
