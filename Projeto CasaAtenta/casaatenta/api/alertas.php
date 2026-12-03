<?php
require 'ligacao.php';
$utilizador = exigirLogin();

$dados  = lerPedido();
$casaId = $dados['casa'] ?? '';
$acao   = $dados['acao'] ?? '';
verificarCasa($pdo, $casaId, $utilizador);

function inserirAlerta($pdo, $casaId, $a) {
    $consulta = $pdo->prepare('INSERT IGNORE INTO alertas (casa_id, codigo, tipo, gravidade, aprendizagem, data_hora, estado)
                               VALUES (?, ?, ?, ?, ?, ?, ?)');
    $consulta->execute([
        $casaId, $a['id'], $a['tipo'], $a['gravidade'], empty($a['aprendizagem']) ? 0 : 1,
        date('Y-m-d H:i:s', (int) ($a['ts'] / 1000)),
        $a['estado'] ?? 'novo',
    ]);
}

if ($acao === 'sincronizar') {
    $pdo->beginTransaction();
    $consulta = $pdo->prepare('DELETE FROM alertas WHERE casa_id = ?');
    $consulta->execute([$casaId]);
    foreach ($dados['alertas'] ?? [] as $a) {
        inserirAlerta($pdo, $casaId, $a);
    }
    $pdo->commit();
    responder(['ok' => true, 'guardados' => count($dados['alertas'] ?? [])]);
}

if ($acao === 'novo') {
    inserirAlerta($pdo, $casaId, $dados['alerta']);
    responder(['ok' => true]);
}

if ($acao === 'visto' || $acao === 'resolvido') {
    $consulta = $pdo->prepare('SELECT * FROM alertas WHERE casa_id = ? AND codigo = ?');
    $consulta->execute([$casaId, $dados['codigo'] ?? '']);
    $alerta = $consulta->fetch();
    if (!$alerta) {
        responder(['ok' => false, 'erro' => 'Alerta não encontrado.'], 404);
    }
    if ($acao === 'visto') {
        $consulta = $pdo->prepare("UPDATE alertas SET estado = 'visto', visto_por = ?, atualizado_em = NOW() WHERE id = ?");
        registarAcesso($pdo, $casaId, $utilizador['nome'], 'audit.ack', $alerta['tipo']);
    } else {
        $consulta = $pdo->prepare("UPDATE alertas SET estado = 'resolvido', resolvido_por = ?, atualizado_em = NOW() WHERE id = ?");
        registarAcesso($pdo, $casaId, $utilizador['nome'], 'audit.resolve', $alerta['tipo']);
    }
    $consulta->execute([$utilizador['nome'], $alerta['id']]);
    responder(['ok' => true]);
}

responder(['ok' => false, 'erro' => 'Ação desconhecida.'], 400);
