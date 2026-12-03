<?php

$SERVIDOR      = 'localhost';
$BASE_DE_DADOS = 'casaatenta';
$UTILIZADOR    = 'root';
$PALAVRA_PASSE = '';

date_default_timezone_set('Europe/Lisbon');
session_start();
header('Content-Type: application/json; charset=utf-8');

function responder($dados, $codigo = 200) {
    http_response_code($codigo);
    echo json_encode($dados, JSON_UNESCAPED_UNICODE);
    exit;
}

function lerPedido() {
    $dados = json_decode(file_get_contents('php://input'), true);
    return is_array($dados) ? $dados : [];
}

function exigirLogin() {
    if (empty($_SESSION['utilizador'])) {
        responder(['ok' => false, 'erro' => 'Sessão terminada. Entre outra vez.'], 401);
    }
    return $_SESSION['utilizador'];
}

function verificarCasa($pdo, $casaId, $utilizador) {
    $sql = 'SELECT id FROM casas WHERE id = ? AND (dono_id = ? OR id IN (SELECT casa_id FROM contactos WHERE email = ?))';
    $consulta = $pdo->prepare($sql);
    $consulta->execute([$casaId, $utilizador['id'], $utilizador['email']]);
    if (!$consulta->fetch()) {
        responder(['ok' => false, 'erro' => 'Não tem acesso a esta casa.'], 403);
    }
}

function registarAcesso($pdo, $casaId, $nome, $acao, $detalhe = '') {
    $consulta = $pdo->prepare('INSERT INTO registo_acessos (casa_id, utilizador, acao, detalhe) VALUES (?, ?, ?, ?)');
    $consulta->execute([$casaId, $nome, $acao, $detalhe]);
}

function listarContactos($pdo, $casaId) {
    $consulta = $pdo->prepare('SELECT * FROM contactos WHERE casa_id = ? ORDER BY nivel, id');
    $consulta->execute([$casaId]);
    $lista = [];
    foreach ($consulta->fetchAll() as $c) {
        $lista[] = [
            'id' => (int) $c['id'],
            'nome' => $c['nome'],
            'email' => $c['email'],
            'relacao' => $c['relacao'],
            'nivel' => (int) $c['nivel'],
            'permissao' => $c['permissao'],
            'canais' => explode(',', $c['canais']),
            'ativo' => (bool) $c['ativo'],
        ];
    }
    return $lista;
}

try {
    $pdo = new PDO("mysql:host=$SERVIDOR;dbname=$BASE_DE_DADOS;charset=utf8mb4", $UTILIZADOR, $PALAVRA_PASSE);
    $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
    $pdo->setAttribute(PDO::ATTR_DEFAULT_FETCH_MODE, PDO::FETCH_ASSOC);
} catch (PDOException $e) {
    error_log('CasaAtenta: erro ao ligar ao MySQL: ' . $e->getMessage());
    responder(['ok' => false, 'erro' => 'Não foi possível ligar à base de dados. O MySQL está ligado no XAMPP e o ficheiro basedados.sql foi importado?'], 500);
}
