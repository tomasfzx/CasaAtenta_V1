<?php
require 'ligacao.php';

$dados = lerPedido();
$email = strtolower(trim($dados['email'] ?? ''));
$senha = $dados['senha'] ?? '';

if ($email === '' || $senha === '') {
    responder(['ok' => false, 'erro' => 'Preencha o e-mail e a palavra-passe.']);
}

$consulta = $pdo->prepare('SELECT * FROM utilizadores WHERE email = ?');
$consulta->execute([$email]);
$utilizador = $consulta->fetch();

if (!$utilizador || !password_verify($senha, $utilizador['senha_hash'])) {
    responder(['ok' => false, 'erro' => 'E-mail ou palavra-passe errados.']);
}

$_SESSION['utilizador'] = ['id' => (int) $utilizador['id'], 'nome' => $utilizador['nome'], 'email' => $utilizador['email']];

if (!empty($dados['lembrar'])) {
    setcookie(session_name(), session_id(), time() + 30 * 24 * 3600, '/');
}

responder(['ok' => true, 'sessao' => $_SESSION['utilizador']]);
