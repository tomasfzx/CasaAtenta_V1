Contas.sessao().then(s => {
  if (!s) return;
  Debug.info('login', 'já existe sessão, a abrir a plataforma');
  location.href = 'plataforma.html';
});

const formEntrar = document.getElementById('formEntrar');
const formRegistar = document.getElementById('formRegistar');
const tabEntrar = document.getElementById('tabEntrar');
const tabRegistar = document.getElementById('tabRegistar');
const caixaMensagem = document.getElementById('mensagem');

function mostrarMensagem(texto, tipo) {
  caixaMensagem.innerHTML = texto ? `<div class="${tipo === 'ok' ? 'ok-msg' : 'erro-msg'}"></div>` : '';
  if (texto) caixaMensagem.firstChild.textContent = Lingua.erro(texto);
}

Lingua.iniciar();

function mudarSeparador(registar) {
  tabEntrar.classList.toggle('ativo', !registar);
  tabRegistar.classList.toggle('ativo', registar);
  formEntrar.hidden = registar;
  formRegistar.hidden = !registar;
  mostrarMensagem('');
  Debug.log('login', registar ? 'separador: criar conta' : 'separador: entrar');
}

tabEntrar.addEventListener('click', () => mudarSeparador(false));
tabRegistar.addEventListener('click', () => mudarSeparador(true));
if (location.hash === '#registar') mudarSeparador(true);

formEntrar.addEventListener('submit', async (e) => {
  e.preventDefault();
  const email = document.getElementById('email').value;
  const senha = document.getElementById('senha').value;
  if (!email || !senha) { mostrarMensagem('Preencha o e-mail e a palavra-passe.'); return; }
  const botao = formEntrar.querySelector('button[type=submit]');
  botao.disabled = true;
  const resultado = await Contas.entrar(email, senha, document.getElementById('lembrar').checked);
  botao.disabled = false;
  if (resultado.ok) location.href = 'plataforma.html';
  else mostrarMensagem(resultado.erro);
});

formRegistar.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!document.getElementById('rAceito').checked) { mostrarMensagem('Tem de aceitar a política de privacidade.'); return; }
  const nome = document.getElementById('rNome').value;
  const email = document.getElementById('rEmail').value;
  const senha = document.getElementById('rSenha').value;
  const resultado = await Contas.registar(nome, email, senha);
  if (!resultado.ok) { mostrarMensagem(resultado.erro); return; }
  location.href = 'plataforma.html';
});

document.querySelectorAll('.demo-lista button').forEach(b => {
  b.addEventListener('click', () => {
    mudarSeparador(false);
    document.getElementById('email').value = b.dataset.email;
    document.getElementById('senha').value = 'demo1234';
    Debug.log('login', `conta de demonstração escolhida: ${b.dataset.email}`);
    document.getElementById('senha').focus();
  });
});
