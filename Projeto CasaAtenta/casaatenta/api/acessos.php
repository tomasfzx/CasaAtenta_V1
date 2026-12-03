<?php
require 'ligacao.php';
$utilizador = exigirLogin();

if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    $casaId = $_GET['casa'] ?? '';
    verificarCasa($pdo, $casaId, $utilizador);
    $consulta = $pdo->prepare('SELECT utilizador AS user, acao, detalhe, UNIX_TIMESTAMP(data_hora) * 1000 AS ts
                               FROM registo_acessos WHERE casa_id = ? ORDER BY id DESC LIMIT 30');
    $consulta->execute([$casaId]);
    $lista = $consulta->fetchAll();
    foreach ($lista as &$linha) $linha['ts'] = (int) $linha['ts'];
    responder(['ok' => true, 'registo' => $lista]);
}

$dados  = lerPedido();
$casaId = $dados['casa'] ?? '';
verificarCasa($pdo, $casaId, $utilizador);

$permitidas = ['audit.mode', 'audit.config', 'audit.delete'];
if (!in_array($dados['acao'] ?? '', $permitidas)) {
    responder(['ok' => false, 'erro' => 'Ação desconhecida.'], 400);
}
registarAcesso($pdo, $casaId, $utilizador['nome'], $dados['acao'], substr($dados['detalhe'] ?? '', 0, 150));
responder(['ok' => true]);
