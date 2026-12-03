<?php
require 'ligacao.php';

$dados = lerPedido();
$nome  = trim($dados['nome'] ?? '');
$email = trim($dados['email'] ?? '');
$texto = trim($dados['texto'] ?? '');

if ($nome === '' || $texto === '' || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
    responder(['ok' => false, 'erro' => 'Preencha o nome, um e-mail válido e a mensagem.']);
}

$consulta = $pdo->prepare('INSERT INTO mensagens (nome, email, tipo, texto) VALUES (?, ?, ?, ?)');
$consulta->execute([$nome, $email, substr($dados['tipo'] ?? '', 0, 30), $texto]);
responder(['ok' => true]);
