<?php
require 'ligacao.php';
$utilizador = exigirLogin();

$dados  = lerPedido();
$casaId = $dados['casa'] ?? '';
$acao   = $dados['acao'] ?? '';
verificarCasa($pdo, $casaId, $utilizador);

function obterContacto($pdo, $casaId, $id) {
    $consulta = $pdo->prepare('SELECT * FROM contactos WHERE id = ? AND casa_id = ?');
    $consulta->execute([$id, $casaId]);
    $contacto = $consulta->fetch();
    if (!$contacto) {
        responder(['ok' => false, 'erro' => 'Contacto não encontrado.'], 404);
    }
    return $contacto;
}

if ($acao === 'adicionar') {
    $nome  = trim($dados['nome'] ?? '');
    $email = strtolower(trim($dados['email'] ?? ''));
    if (strlen($nome) < 2 || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
        responder(['ok' => false, 'erro' => 'circle.erro']);
    }
    $consulta = $pdo->prepare('SELECT id FROM contactos WHERE casa_id = ? AND email = ?');
    $consulta->execute([$casaId, $email]);
    if ($consulta->fetch()) {
        responder(['ok' => false, 'erro' => 'circle.erro.existe']);
    }
    $nivel = max(1, min(3, (int) ($dados['nivel'] ?? 2)));
    $permissao = ($dados['permissao'] ?? '') === 'tudo' ? 'tudo' : 'alertas';
    $canais = array_intersect($dados['canais'] ?? [], ['push', 'sms', 'email']);
    if (!$canais) $canais = ['email'];

    $consulta = $pdo->prepare('INSERT INTO contactos (casa_id, nome, email, relacao, nivel, permissao, canais) VALUES (?, ?, ?, ?, ?, ?, ?)');
    $consulta->execute([$casaId, $nome, $email, $dados['relacao'] ?? 'rel.familiar', $nivel, $permissao, implode(',', $canais)]);
    registarAcesso($pdo, $casaId, $utilizador['nome'], 'audit.invite', $nome);

} elseif ($acao === 'alterar') {
    $contacto = obterContacto($pdo, $casaId, (int) ($dados['id'] ?? 0));
    if (isset($dados['permissao'])) {
        $consulta = $pdo->prepare('UPDATE contactos SET permissao = ? WHERE id = ?');
        $consulta->execute([$dados['permissao'] === 'tudo' ? 'tudo' : 'alertas', $contacto['id']]);
    }
    if (isset($dados['ativo'])) {
        $consulta = $pdo->prepare('UPDATE contactos SET ativo = ? WHERE id = ?');
        $consulta->execute([$dados['ativo'] ? 1 : 0, $contacto['id']]);
    }
    registarAcesso($pdo, $casaId, $utilizador['nome'], 'audit.contact', $contacto['nome']);

} elseif ($acao === 'remover') {
    $contacto = obterContacto($pdo, $casaId, (int) ($dados['id'] ?? 0));
    if ($contacto['email'] === $utilizador['email']) {
        responder(['ok' => false, 'erro' => 'Não se pode remover a si próprio.']);
    }
    $consulta = $pdo->prepare('DELETE FROM contactos WHERE id = ?');
    $consulta->execute([$contacto['id']]);
    registarAcesso($pdo, $casaId, $utilizador['nome'], 'audit.remove', $contacto['nome']);

} else {
    responder(['ok' => false, 'erro' => 'Ação desconhecida.'], 400);
}

responder(['ok' => true, 'contactos' => listarContactos($pdo, $casaId)]);
