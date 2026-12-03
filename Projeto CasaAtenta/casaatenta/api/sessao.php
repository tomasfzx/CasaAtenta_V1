<?php
require 'ligacao.php';

if (empty($_SESSION['utilizador'])) {
    responder(['ok' => false]);
}
responder(['ok' => true, 'sessao' => $_SESSION['utilizador']]);
