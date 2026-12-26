<?php
declare(strict_types=1);

// Coda HTTPS del tutor. Il Mac viene autenticato con una firma, Ollama resta su loopback.
const ORIGINE_TUTOR = 'https://www.metodologieoperativessas.it';
const PREFISSO_STATO = "<?php http_response_code(404); exit; ?>\n";
const DURATA = 180;
const COOKIE_TUTOR = '__Host-metop-tutor';
const DURATA_ACCESSO = 28800;
// 2: domande con sezione facoltativa, fonti anche con ancora (#id, #page=N) e documenti PDF, Word e slide.
const CONTRATTO = 2;
// Riempito da package_aruba.py con NON_PUBBLICATI: file che restano sul server ma rispondono 410.
const NON_PUBBLICATI_TUTOR = [];

function risposta(int $stato, array $dati = []): array
{
    return [$stato, $dati];
}

function firma_valida(string $corpo, int $adesso): bool
{
    $tempo = $_SERVER['HTTP_X_TUTOR_TIME'] ?? '';
    $nonce = $_SERVER['HTTP_X_TUTOR_NONCE'] ?? '';
    $firma = base64_decode($_SERVER['HTTP_X_TUTOR_SIGNATURE'] ?? '', true);
    if (!preg_match('/^[0-9]{10}$/D', $tempo) || abs($adesso - (int)$tempo) > 25
        || !preg_match('/^[a-f0-9]{32}$/D', $nonce) || $firma === false || strlen($firma) !== 256) {
        return false;
    }
    $pubblica = @file_get_contents(__DIR__ . '/tutor-worker.pub');
    return $pubblica !== false && function_exists('openssl_verify')
        && openssl_verify($tempo . "\n" . $nonce . "\n" . $corpo, $firma, $pubblica, OPENSSL_ALGO_SHA256) === 1;
}

function pota(array &$stato, int $adesso): void
{
    $stato['lavori'] = array_filter($stato['lavori'], fn($job) => $job['scade'] > $adesso);
    $stato['firme'] = array_filter($stato['firme'], fn($scade) => $scade > $adesso);
    $stato['sessioni'] = array_filter($stato['sessioni'] ?? [], fn($scade) => $scade > $adesso);
    $giorno = (new DateTimeImmutable('@' . $adesso))->setTimezone(new DateTimeZone('Europe/Rome'))->format('Y-m-d');
    if (($stato['verifiche']['giorno'] ?? null) !== $giorno) {
        $stato['verifiche'] = ['giorno' => $giorno, 'accessi' => 0, 'duplicati' => 0, 'spam' => 0, 'sicurezza' => 0];
    }
}

function verifica_alunno(string $token): int
{
    $sorgente = @file_get_contents(dirname(__DIR__) . '/assets/alunni-sessione.js');
    if ($sorgente === false || !function_exists('curl_init')
        || !preg_match("~^const RPC_PROD = '(https://[a-z0-9]+[.]supabase[.]co)';$~m", $sorgente, $base)
        || !preg_match("~^const ANON_KEY = '([a-zA-Z0-9._-]+)';$~m", $sorgente, $anon)) {
        return 503;
    }
    $url = $base[1] . '/rest/v1/rpc/alunni_profilo';
    $test = getenv('TUTOR_RPC_COLLAUDO');
    if (PHP_SAPI === 'cli-server' && is_string($test)
        && preg_match('~^http://127[.]0[.]0[.]1:[0-9]+/rest/v1/rpc/alunni_profilo$~D', $test)) {
        $url = $test;
    }
    $curl = curl_init($url);
    curl_setopt_array($curl, [
        CURLOPT_POSTFIELDS => json_encode(['p_token' => $token]),
        CURLOPT_HTTPHEADER => [
            'Content-Type: application/json', 'apikey: ' . $anon[1], 'Authorization: Bearer ' . $anon[1],
        ],
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_CONNECTTIMEOUT => 3,
        CURLOPT_TIMEOUT => 6,
        CURLOPT_FOLLOWLOCATION => false,
        CURLOPT_SSL_VERIFYHOST => 2,
        CURLOPT_SSL_VERIFYPEER => true,
    ]);
    $raw = curl_exec($curl);
    $codice = curl_getinfo($curl, CURLINFO_HTTP_CODE);
    if ($codice === 401 || $codice === 403 || $codice === 400) {
        return 401;
    }
    if (!is_string($raw) || $codice !== 200 || strlen($raw) > 4000) {
        return 503;
    }
    $profilo = json_decode($raw, true, 6);
    $classe = $profilo['classe'] ?? '';
    return is_string($classe) && preg_match('/^[1-5][A-Z]{1,4}$/Di', $classe) ? 200 : 401;
}



function cookie_tutor(string $token, int $scade): void
{
    setcookie(COOKIE_TUTOR, $token, ['expires' => $scade, 'path' => '/', 'secure' => true,
        'httponly' => true, 'samesite' => 'Lax']);
}

function accesso_tutor(array &$stato, array $input, int $adesso): array
{
    if (!empty($input['sito_web'])) {
        $stato['verifiche']['spam']++;
        return risposta(400);
    }
    $classe = $input['classe'] ?? null;
    $codice = $input['codice'] ?? null;
    if (!is_string($classe) || !is_string($codice) || strlen($classe) > 24 || strlen($codice) > 90) {
        return risposta(400, ['motivo' => 'formato']);
    }
    $classe = strtoupper(preg_replace('/[^A-Za-z0-9]/', '', $classe));
    $codice = strtoupper(preg_replace('/[^A-Za-z0-9]/', '', $codice));
    if (!preg_match('/^[1-5][A-Z]{1,4}$/D', $classe)
        || !preg_match('/^[A-Z0-9]{2,60}$/D', $codice) || $codice === 'OSPITE') {
        return risposta(400, ['motivo' => 'formato']);
    }
    // Il codice non crea un profilo nell'archivio della scuola e non viene conservato.
    $token = bin2hex(random_bytes(32));
    $scade = $adesso + DURATA_ACCESSO;
    $stato['sessioni'][hash_hmac('sha256', $token, $stato['sale'])] = $scade;
    $stato['verifiche']['accessi']++;
    cookie_tutor($token, $scade);
    return risposta(200, ['attivo' => true, 'solo_tutor' => true]);
}

function sessione_tutor_valida(array $stato, string $token, int $adesso): bool
{
    return preg_match('/^[a-f0-9]{64}$/D', $token)
        && ($stato['sessioni'][hash_hmac('sha256', $token, $stato['sale'])] ?? 0) > $adesso;
}

function risposta_di_sicurezza(string $domanda): ?string
{
    if (preg_match('/\b(?:voglio uccidermi|voglio farmi del male|mi sto facendo del male|voglio suicidarmi|sto per suicidarmi)\b/iu', $domanda)) {
        return 'Parla subito con un adulto di fiducia e chiedigli di stare con te. Se sei in pericolo immediato, contatta i servizi di emergenza.';
    }
    return null;
}

function domanda_valida(array $input): ?array
{
    $domanda = $input['domanda'] ?? null;
    $pagina = $input['pagina'] ?? null;
    $storia = $input['cronologia'] ?? [];
    $sezione = $input['sezione'] ?? null;
    if ($sezione !== null && (!is_string($sezione) || !preg_match('/^[A-Za-z][A-Za-z0-9_:-]{0,63}$/D', $sezione))) {
        return null;
    }
    if (!is_string($domanda) || trim($domanda) === '' || strlen($domanda) > 1600
        || !is_string($pagina) || strlen($pagina) > 320 || !preg_match('#^/(?!/)[^?\#]*$#uD', $pagina)
        || !is_array($storia) || !array_is_list($storia) || count($storia) > 2) {
        return null;
    }
    foreach ($storia as $precedente) {
        if (!is_string($precedente) || strlen($precedente) > 1600) {
            return null;
        }
    }
    // Si conserva solo una domanda con percorso statico, l'id della sezione ed eventualmente due domande precedenti.
    $richiesta = ['domanda' => trim($domanda), 'pagina' => $pagina, 'cronologia' => $storia];
    if ($sezione !== null) {
        $richiesta['sezione'] = $sezione;
    }
    return $richiesta;
}

function per_alunno(array &$stato, array $input, string $token, bool $solo_tutor, int $adesso): array
{
    if ($solo_tutor && !sessione_tutor_valida($stato, $token, $adesso)) {
        return risposta(401);
    }
    if (($input['operazione'] ?? '') === 'stato') {
        return risposta(200, ['attivo' => true, 'solo_tutor' => $solo_tutor]);
    }
    $proprietario = hash_hmac('sha256', ($solo_tutor ? 'nuovo:' : 'scuola:') . $token, $stato['sale']);
    if (isset($input['ticket'])) {
        $id = $input['ticket'];
        if (!is_string($id) || !preg_match('/^[a-f0-9]{48}$/D', $id)) {
            return risposta(400);
        }
        $job = $stato['lavori'][$id] ?? null;
        if ($job === null || !hash_equals($job['proprietario'], $proprietario)) {
            return risposta(404);
        }
        if (isset($job['fallita'])) {
            return risposta(503);
        }
        return isset($job['esito']) ? risposta(200, $job['esito']) : risposta(202, ['ticket' => $id]);
    }

    $richiesta = domanda_valida($input);
    if ($richiesta === null) {
        return risposta(400);
    }
    $testo = $richiesta['domanda'];
    if (preg_match('/(.)\1{24,}/u', $testo) || preg_match_all('~https?://~i', $testo) > 3
        || preg_match('/\b(?:il mio codice (?:è|e)|codice fiscale\s*[:=])\b/iu', $testo)) {
        $stato['verifiche']['spam']++;
        return risposta(422, ['motivo' => 'riformula']);
    }
    $sicurezza = risposta_di_sicurezza($testo);
    if ($sicurezza !== null) {
        $stato['verifiche']['sicurezza']++;
        return risposta(200, ['risposta' => $sicurezza, 'fonti' => []]);
    }
    if ($stato['ultimo_worker'] < $adesso - 20) {
        return risposta(503);
    }
    foreach ($stato['lavori'] as $ticket => $job) {
        if (hash_equals($job['proprietario'], $proprietario)
            && ($job['richiesta'] ?? null) === $richiesta) {
            $stato['verifiche']['duplicati'] = ($stato['verifiche']['duplicati'] ?? 0) + 1;
            return risposta(202, ['ticket' => $ticket]);
        }
    }
    $id = bin2hex(random_bytes(24));
    $stato['lavori'][$id] = ['richiesta' => $richiesta, 'scade' => $adesso + DURATA, 'proprietario' => $proprietario];
    return risposta(202, ['ticket' => $id]);
}

function esito_valido(mixed $esito): bool
{
    if (!is_array($esito) || !is_string($esito['risposta'] ?? null)
        || trim($esito['risposta']) === '' || strlen($esito['risposta']) > 5000
        || !is_array($esito['fonti'] ?? null) || !array_is_list($esito['fonti']) || count($esito['fonti']) > 3) {
        return false;
    }
    foreach ($esito['fonti'] as $fonte) {
        if (!is_array($fonte) || !is_string($fonte['titolo'] ?? null) || strlen($fonte['titolo']) > 480
            || !is_string($fonte['url'] ?? null) || !fonte_pubblica($fonte['url'])) {
            return false;
        }
    }
    return true;
}

// Una fonte è un file pubblico del sito: pagina HTML (anche con #ancora) o documento (PDF con #page=N).
function fonte_pubblica(string $url): bool
{
    if (strlen($url) > 400 || !preg_match(
        '#^(/(?!/)[a-zA-Z0-9%_./ ()À-ž\x27-]+\.(html|pdf|docx|pptx))(?:\#([A-Za-z][A-Za-z0-9_:-]{0,63}|page=[1-9][0-9]{0,3}))?$#uD',
        $url, $parti)) {
        return false;
    }
    [, $percorso, $estensione] = $parti;
    $frammento = $parti[3] ?? '';
    if (str_starts_with($frammento, 'page=') && $estensione !== 'pdf') {
        return false;
    }
    $relativo = rawurldecode(ltrim($percorso, '/'));
    if ($relativo === '' || str_contains($relativo, "\0") || preg_match('#(?:^|/)(?:\.|api/|riservat)#i', $relativo)
        || preg_match('/(?:^|[\W_])(?:docente|docenti|carola|soluzioni)(?:$|[\W_])/i', $relativo)) {
        return false;
    }
    if (in_array($relativo, NON_PUBBLICATI_TUTOR, true)) {
        return false;
    }
    $radice = realpath(dirname(__DIR__));
    $file = realpath($radice . '/' . $relativo);
    return $radice !== false && $file !== false && is_file($file) && str_starts_with($file, $radice . '/');
}

function per_worker(array &$stato, array $input, int $adesso): array
{
    $nonce = $_SERVER['HTTP_X_TUTOR_NONCE'];
    if (isset($stato['firme'][$nonce])) {
        return risposta(409);
    }
    $stato['firme'][$nonce] = $adesso + 55;
    $stato['ultimo_worker'] = $adesso;

    if ($input['azione'] === 'verifica') {
        return risposta(200, ['riepilogo' => $stato['verifiche'], 'in_coda' => count($stato['lavori']),
            'contratto' => CONTRATTO]);
    }

    if ($input['azione'] === 'prendi') {
        $posti = $input['posti'] ?? null;
        if (!is_int($posti) || $posti < 1 || $posti > 10) {
            return risposta(400);
        }
        $risultato = [];
        foreach ($stato['lavori'] as $id => &$job) {
            if (isset($job['richiesta']) && ($job['assegnata_fino'] ?? 0) <= $adesso
                && $job['scade'] > $adesso + 8) {
                $job['assegnata_fino'] = $adesso + 95;
                $job['presa'] = bin2hex(random_bytes(16));
                $risultato[] = ['ticket' => $id, 'presa' => $job['presa'], 'richiesta' => $job['richiesta']];
                if (count($risultato) === $posti) {
                    break;
                }
            }
        }
        unset($job);
        return risposta(200, ['lavori' => $risultato, 'contratto' => CONTRATTO]);
    }

    $id = $input['ticket'] ?? null;
    $presa = $input['presa'] ?? null;
    if (!is_string($id) || !is_string($presa) || !isset($stato['lavori'][$id]['richiesta'])
        || !hash_equals($stato['lavori'][$id]['presa'] ?? '', $presa)) {
        return risposta(404);
    }
    // 60 secondi per il ritiro: con una connessione lenta 20 non bastavano (collaudo del 16/12/2026).
    $scade = min($stato['lavori'][$id]['scade'], $adesso + 60);
    $esito = $input['esito'] ?? null;
    if ($esito !== null && !esito_valido($esito)) {
        return risposta(400);
    }
    // Al termine la domanda viene scartata. La risposta rimane per il solo ritiro.
    $proprietario = $stato['lavori'][$id]['proprietario'];
    $stato['lavori'][$id] = ['scade' => $scade, 'proprietario' => $proprietario]
        + ($esito === null ? ['fallita' => true] : ['esito' => $esito]);
    return risposta(200, ['ok' => true]);
}

function aggiorna_coda(callable $operazione, int $adesso): array
{
    $cartella = dirname(__DIR__) . '/.tutor-state';
    if ((!is_dir($cartella) && !@mkdir($cartella, 0700) && !is_dir($cartella)) || is_link($cartella)) {
        return risposta(503);
    }
    $lock = @fopen($cartella . '/lock.php', 'c+');
    if ($lock === false) {
        return risposta(503);
    }
    try {
        if (!flock($lock, LOCK_EX)) {
            return risposta(503);
        }
        if (fstat($lock)['size'] === 0) {
            fwrite($lock, PREFISSO_STATO);
        }
        $file = $cartella . '/coda.php';
        if (is_file($file)) {
            $raw = file_get_contents($file);
            if ($raw === false || !str_starts_with($raw, PREFISSO_STATO)) {
                return risposta(503);
            }
            $seriale = base64_decode(substr($raw, strlen(PREFISSO_STATO)), true);
            if ($seriale === false) {
                return risposta(503);
            }
            $stato = json_decode($seriale, true, 12, JSON_THROW_ON_ERROR);
        } else {
            $stato = ['lavori' => [], 'firme' => [], 'ultimo_worker' => 0, 'sale' => bin2hex(random_bytes(32))];
        }
        pota($stato, $adesso);
        $esito = $operazione($stato);
        $seriale = PREFISSO_STATO . base64_encode(json_encode($stato, JSON_THROW_ON_ERROR));
        $temporaneo = $cartella . '/coda-nuova.php';
        if (file_put_contents($temporaneo, $seriale) !== strlen($seriale) || !rename($temporaneo, $file)) {
            return risposta(503);
        }
        return $esito;
    } catch (Throwable $errore) {
        return risposta(503);
    } finally {
        fclose($lock);
    }
}

function gestisci(): array
{
    if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
        header('Allow: POST');
        return risposta(405);
    }
    if (!str_starts_with(strtolower($_SERVER['CONTENT_TYPE'] ?? ''), 'application/json')) {
        return risposta(415);
    }
    $raw = file_get_contents('php://input', false, null, 0, 14001);
    if ($raw === false || $raw === '' || strlen($raw) > 14000) {
        return risposta(400);
    }
    $input = json_decode($raw, true, 10);
    if (!is_array($input)) {
        return risposta(400);
    }
    $adesso = time();
    if (isset($input['azione'])) {
        if (!in_array($input['azione'], ['prendi', 'completa', 'verifica'], true) || !firma_valida($raw, $adesso)) {
            return risposta(403);
        }
        return aggiorna_coda(fn(&$coda) => per_worker($coda, $input, $adesso), $adesso);
    }
    $origine = $_SERVER['HTTP_ORIGIN'] ?? '';
    $origine_collaudo = PHP_SAPI === 'cli-server'
        && preg_match('~^http://127[.]0[.]0[.]1:[0-9]+$~D', $origine)
        && getenv('TUTOR_RPC_COLLAUDO');
    if ($origine !== ORIGINE_TUTOR && !$origine_collaudo) {
        return risposta(403);
    }
    $operazione = $input['operazione'] ?? null;
    if ($operazione === 'accesso_tutor') {
        return aggiorna_coda(fn(&$coda) => accesso_tutor($coda, $input, $adesso), $adesso);
    }
    $cookie = $_COOKIE[COOKIE_TUTOR] ?? '';
    if ($operazione === 'esci') {
        cookie_tutor('', $adesso - 3600);
        return aggiorna_coda(function (&$coda) use ($cookie) {
            unset($coda['sessioni'][hash_hmac('sha256', $cookie, $coda['sale'])]);
            return risposta(200, ['attivo' => false]);
        }, $adesso);
    }
    $solo_tutor = !isset($input['p_token']);
    $token = $solo_tutor ? $cookie : $input['p_token'];
    if (!is_string($token) || !preg_match('/^[a-f0-9]{64}$/D', $token)) {
        return risposta(401);
    }
    if (!$solo_tutor && !isset($input['ticket'])) {
        $verifica = verifica_alunno($token);
        if ($verifica !== 200) {
            return risposta($verifica);
        }
    }
    $esito = aggiorna_coda(fn(&$coda) => per_alunno($coda, $input, $token, $solo_tutor, $adesso), $adesso);
    if (!$solo_tutor && isset($input['ticket']) && $esito[0] === 200) {
        $verifica = verifica_alunno($token);
        if ($verifica !== 200) {
            return risposta($verifica);
        }
    }
    return $esito;
}

if (!defined('TUTOR_SOLO_FUNZIONI')) {
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    header('X-Content-Type-Options: nosniff');
    [$codice, $payload] = gestisci();
    http_response_code($codice);
    echo json_encode((object)$payload, JSON_INVALID_UTF8_SUBSTITUTE);
}
