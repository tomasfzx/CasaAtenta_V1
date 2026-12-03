<?php
require 'ligacao.php';
$utilizador = exigirLogin();

if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    $sql = 'SELECT * FROM casas WHERE dono_id = ? OR id IN (SELECT casa_id FROM contactos WHERE email = ?) ORDER BY demo DESC, criada_em';
    $consulta = $pdo->prepare($sql);
    $consulta->execute([$utilizador['id'], $utilizador['email']]);

    $casas = [];
    foreach ($consulta->fetchAll() as $c) {
        $casas[] = [
            'id' => $c['id'],
            'demo' => (bool) $c['demo'],
            'nome' => $c['nome'],
            'tratamento' => $c['tratamento'],
            'idade' => $c['idade'] === null ? null : (int) $c['idade'],
            'localidade' => $c['localidade'],
            'codigoKit' => $c['codigo_kit'],
            'seed' => (int) $c['semente'],
            'perfil' => $c['perfil'] ? json_decode($c['perfil'], true) : null,
            'criadaEm' => date('c', strtotime($c['criada_em'])),
            'contactos' => listarContactos($pdo, $c['id']),
        ];
    }
    responder(['ok' => true, 'casas' => $casas]);
}

$dados = lerPedido();
$nome       = trim($dados['nome'] ?? '');
$tratamento = trim($dados['tratamento'] ?? '');
$idade      = empty($dados['idade']) ? null : (int) $dados['idade'];
$localidade = trim($dados['localidade'] ?? '');
$relacao    = $dados['relacao'] ?? 'rel.familiar';
$codigo     = strtoupper(trim($dados['codigoKit'] ?? ''));

if ($nome === '' || $tratamento === '') {
    responder(['ok' => false, 'erro' => 'assist.erro.nome']);
}
if (!preg_match('/^CA-[A-Z0-9]{4}-[0-9]{2}$/', $codigo)) {
    responder(['ok' => false, 'erro' => 'kit.formato']);
}
$consulta = $pdo->prepare('SELECT id FROM casas WHERE codigo_kit = ?');
$consulta->execute([$codigo]);
if ($consulta->fetch()) {
    responder(['ok' => false, 'erro' => 'kit.usado']);
}

$casaId = 'casa-' . bin2hex(random_bytes(4));
$consulta = $pdo->prepare('INSERT INTO casas (id, dono_id, nome, tratamento, idade, localidade, codigo_kit, semente, perfil, consentimento_em)
                           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())');
$consulta->execute([$casaId, $utilizador['id'], $nome, $tratamento, $idade, $localidade, $codigo,
                    (int) ($dados['seed'] ?? 1), json_encode($dados['perfil'] ?? null)]);

$consulta = $pdo->prepare('INSERT INTO contactos (casa_id, nome, email, relacao, nivel, permissao, canais) VALUES (?, ?, ?, ?, 1, ?, ?)');
$consulta->execute([$casaId, $utilizador['nome'], $utilizador['email'], $relacao, 'tudo', 'push,sms,email']);

registarAcesso($pdo, $casaId, $utilizador['nome'], 'audit.casa', $tratamento);
responder(['ok' => true, 'id' => $casaId]);
