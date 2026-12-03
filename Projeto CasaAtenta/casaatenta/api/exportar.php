<?php
require 'ligacao.php';
$utilizador = exigirLogin();

$casaId = $_GET['casa'] ?? '';
verificarCasa($pdo, $casaId, $utilizador);

$consulta = $pdo->prepare('SELECT id, nome, tratamento, idade, localidade, codigo_kit, consentimento_em, criada_em FROM casas WHERE id = ?');
$consulta->execute([$casaId]);
$casa = $consulta->fetch();

$consulta = $pdo->prepare('SELECT codigo, tipo, gravidade, aprendizagem, data_hora, estado, visto_por, resolvido_por FROM alertas WHERE casa_id = ? ORDER BY data_hora');
$consulta->execute([$casaId]);
$alertas = $consulta->fetchAll();

$consulta = $pdo->prepare('SELECT utilizador, acao, detalhe, data_hora FROM registo_acessos WHERE casa_id = ? ORDER BY id');
$consulta->execute([$casaId]);
$registo = $consulta->fetchAll();

registarAcesso($pdo, $casaId, $utilizador['nome'], 'audit.export');

responder([
    'ok' => true,
    'casa' => $casa,
    'contactos' => listarContactos($pdo, $casaId),
    'alertas' => $alertas,
    'registoAcessos' => $registo,
]);
