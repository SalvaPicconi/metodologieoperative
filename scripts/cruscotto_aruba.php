<?php
declare(strict_types=1);

// Dati della dashboard dell'Area docente: escono solo con una sessione docente valida, che verifica il database.
// Riempito da package_aruba.py a ogni pubblicazione con lo stato calcolato da scripts/cruscotto.py.
const DATI_CRUSCOTTO = '';

function rispondi(int $stato, string $corpo): never
{
    http_response_code($stato);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    header('X-Content-Type-Options: nosniff');
    echo $corpo;
    exit;
}

function sessione_docente(string $token): int
{
    $sorgente = @file_get_contents(dirname(__DIR__) . '/assets/docente-accesso.js');
    if ($sorgente === false || !function_exists('curl_init')
        || !preg_match("~'(https://[a-z0-9]+[.]supabase[.]co/rest/v1/rpc/)'~", $sorgente, $base)
        || !preg_match("~const ANON_KEY = '([a-zA-Z0-9._-]+)'~", $sorgente, $anon)) {
        return 503;
    }
    $url = $base[1] . 'docente_verifiche_protette';
    $test = getenv('CRUSCOTTO_RPC_COLLAUDO');
    if (PHP_SAPI === 'cli-server' && is_string($test) && preg_match('~^http://127[.]0[.]0[.]1:[0-9]+/~', $test)) {
        $url = $test;
    }
    $curl = curl_init($url);
    curl_setopt_array($curl, [
        CURLOPT_POSTFIELDS => json_encode(['p_token' => $token]),
        CURLOPT_HTTPHEADER => ['Content-Type: application/json', 'apikey: ' . $anon[1], 'Authorization: Bearer ' . $anon[1]],
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_CONNECTTIMEOUT => 3,
        CURLOPT_TIMEOUT => 8,
        CURLOPT_FOLLOWLOCATION => false,
        CURLOPT_SSL_VERIFYHOST => 2,
        CURLOPT_SSL_VERIFYPEER => true,
    ]);
    $raw = curl_exec($curl);
    $codice = curl_getinfo($curl, CURLINFO_HTTP_CODE);
    if (in_array($codice, [400, 401, 403], true)) {
        return 401;
    }
    return is_string($raw) && $codice === 200 && is_array(json_decode($raw, true)) ? 200 : 503;
}

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    header('Allow: POST');
    rispondi(405, '{"message":"metodo non ammesso"}');
}
$ingresso = json_decode((string)file_get_contents('php://input', false, null, 0, 2000), true, 3);
$token = is_array($ingresso) ? ($ingresso['p_token'] ?? null) : null;
if (!is_string($token) || !preg_match('/^[A-Za-z0-9_-]{32,200}$/D', $token)) {
    rispondi(401, '{"code":"42501","message":"sessione docente scaduta"}');
}
$esito = sessione_docente($token);
if ($esito === 401) {
    rispondi(401, '{"code":"42501","message":"sessione docente scaduta"}');
}
$dati = base64_decode(DATI_CRUSCOTTO, true);
if ($esito !== 200 || !is_string($dati) || $dati === '') {
    rispondi(503, '{"message":"servizio momentaneamente non disponibile"}');
}
rispondi(200, $dati);
