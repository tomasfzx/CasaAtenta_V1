<?php
require 'ligacao.php';

$dados = lerPedido();
$nome  = trim($dados['nome'] ?? '');
$email = strtolower(trim($dados['email'] ?? ''));
$senha = $dados['senha'] ?? '';

if (strlen($nome) < 3) {
    responder(['ok' => false, 'erro' => 'Indique o nome completo.']);
}
if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
    responder(['ok' => false, 'erro' => 'O e-mail não é válido.']);
}
if (strlen($senha) < 8) {
    responder(['ok' => false, 'erro' => 'A palavra-passe tem de ter pelo menos 8 caracteres.']);
}

$consulta = $pdo->prepare('SELECT id FROM utilizadores WHERE email = ?');
$consulta->execute([$email]);
if ($consulta->fetch()) {
    responder(['ok' => false, 'erro' => 'Já existe uma conta com este e-mail.']);
}

$consulta = $pdo->prepare('INSERT INTO utilizadores (nome, email, senha_hash) VALUES (?, ?, ?)');
$consulta->execute([$nome, $email, password_hash($senha, PASSWORD_DEFAULT)]);

$_SESSION['utilizador'] = ['id' => (int) $pdo->lastInsertId(), 'nome' => $nome, 'email' => $email];
responder(['ok' => true, 'sessao' => $_SESSION['utilizador']]);
