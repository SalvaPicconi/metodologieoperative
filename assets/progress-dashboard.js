const SAFE_ORIGIN = (window.location.origin && window.location.origin !== 'null') ? window.location.origin : '';
const SITE_BASE = SAFE_ORIGIN.replace(/\/$/, '');
const BASE_PATHNAME = (() => {
    try {
        const path = window.location.pathname || '';
        return path.substring(0, path.lastIndexOf('/')) || '';
    } catch {
        return '';
    }
})();
const SITE_ROOT = SITE_BASE ? `${SITE_BASE}${BASE_PATHNAME}` : (BASE_PATHNAME || '');

const STROOP_BASE_URL = `${SITE_ROOT}/materiali/compresenza/test-stroop.html`;
const VERIFICA_OPERATORE_PATH = '/materiali/biennio/verifica-operatore-terza.html';
const SUPER_STORAGE_KEY = 'mo:super-impersonations';
const SUPER_SESSION_DURATION = 1000 * 60 * 15;
const PAGE_ALIAS_OVERRIDES = {
    'attivita-materiali-ai-verifica-ia-modificata-01': '/materiali/ai/verifica_ia_modificata.html',
    '/materiali/peer_tutoring_platform.html': '/materiali/peer_tutoring/peer_tutoring_platform.html',
    '/metodologieoperative/materiali/peer_tutoring_platform.html': '/materiali/peer_tutoring/peer_tutoring_platform.html',
    'materiali/peer_tutoring_platform.html': '/materiali/peer_tutoring/peer_tutoring_platform.html',
    'peer_tutoring_platform.html': '/materiali/peer_tutoring/peer_tutoring_platform.html'
};

const PROGRESS_LIMIT = 1000;
const AGGIORNAMENTO_LAVORI_MS = 30000;
const ASSESSMENT_LIMIT = 200;
const RECENT_DAYS = 30;
const UNKNOWN_CLASS = 'Senza classe';
const CLASS_GRADES = ['Classi prime', 'Classi seconde', 'Classi terze', 'Classi quarte', 'Classi quinte', 'Altre classi'];
const collator = new Intl.Collator('it', { numeric: true, sensitivity: 'base' });
const dateParts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Rome', year: 'numeric', month: 'numeric' });

const dashboardState = {
    period: currentSchoolYear(),
    mode: 'classes',
    activity: '',
    codeLinks: new Map(),
    codeLinkEntries: [],
    codeLinksUnavailable: false,
    classCode: '',
    view: 'activities',
    renderedClass: '',
    records: [],
    verificheOperatore: [],
    riepilogoDisponibile: false,
    sogliaDisponibile: false,
    assessments: [],
    assessmentUnavailable: false,
    ready: false,
    progressIndex: new Map(),
    assessmentIndex: new Map(),
    titles: new Map(),
    limits: [],
    ultimoElenco: null,
    session: 0
};

const elements = {};
const byId = id => document.getElementById(id);

document.addEventListener('DOMContentLoaded', () => {
    Object.assign(elements, {
        overlay: byId('docente-auth-overlay'),
        dashboard: byId('docente-dashboard-content'),
        sessionActions: byId('docente-session-actions'),
        loginForm: byId('docente-login-form'),
        passwordInput: byId('docente-password'),
        refreshBtn: byId('refresh-dashboard'),
        lastRefresh: byId('dashboard-last-refresh'),
        schoolYear: byId('dashboard-school-year'),
        period: byId('dashboard-period'),
        periodControl: byId('dashboard-period-control'),
        back: byId('dashboard-back'),
        classList: byId('dashboard-class-list'),
        studentSearch: byId('dashboard-student-search'),
        activityGroupsContainer: byId('activity-groups-container'),
        assessmentDetailBody: byId('assessment-detail-body'),
        assessmentInsights: byId('assessment-insights'),
        assessmentModal: byId('assessment-modal'),
        assessmentModalBody: byId('assessment-modal-body'),
        progressModal: byId('progress-modal'),
        progressModalBody: byId('progress-modal-body')
    });

    elements.dashboard.addEventListener('click', event => {
        if (event.target.closest('[data-quadro-uda9]')) mostraQuadro();
    });
    elements.loginForm.addEventListener('submit', handleLogin);
    elements.refreshBtn.addEventListener('click', refreshDashboard);
    window.setInterval(aggiornaLavoriInVista, AGGIORNAMENTO_LAVORI_MS);
    document.addEventListener('visibilitychange', aggiornaLavoriInVista);
    elements.schoolYear.addEventListener('change', () => changePeriod(elements.schoolYear.value));
    elements.period.addEventListener('change', () => changePeriod(elements.period.value));
    elements.back.addEventListener('click', () => {
        dashboardState.classCode = '';
        renderDashboard();
        byId('dashboard-classes-title').focus();
    });
    elements.studentSearch.addEventListener('input', () => { renderStudents(classRecords()); aggiornaCorrezioni(); });
    byId('dashboard-activity-picker').addEventListener('change', event => {
        dashboardState.activity = event.target.value;
        byId('dashboard-comparison-list').replaceChildren();
        renderComparison();
        aggiornaCorrezioni();
    });
    byId('dashboard-code-editor').addEventListener('submit', saveCodeLink);
    byId('docente-cambia-password').addEventListener('click', cambiaPasswordDocente);
    byId('docente-esci').addEventListener('click', () => {
        window.MODocente.esci();
        mostraAccesso();
    });

    elements.dashboard.addEventListener('click', event => {
        const modeButton = event.target.closest('[data-dashboard-mode]');
        const review = event.target.closest('[data-review-pair]');
        const undo = event.target.closest('[data-remove-code-link]');
        const clearPair = event.target.closest('[data-clear-code-pair]');
        if (modeButton) {
            dashboardState.mode = modeButton.dataset.dashboardMode;
            renderDashboard();
        }
        if (review) reviewCodePair(review);
        if (clearPair) reviewCodePair(null);
        if (undo) undoCodeLink(undo.dataset.removeCodeLink);
        const classButton = event.target.closest('[data-select-class]');
        const viewButton = event.target.closest('[data-class-view]');
        const studentButton = event.target.closest('[data-show-student]');
        if (classButton) {
            dashboardState.classCode = classButton.dataset.selectClass;
            dashboardState.view = 'activities';
            resetStudentSearch();
            renderDashboard();
            byId('dashboard-class-title').focus();
        }
        if (viewButton) {
            dashboardState.view = viewButton.dataset.classView;
            if (dashboardState.view === 'students') resetStudentSearch();
            renderDashboard();
        }
        if (studentButton) {
            dashboardState.mode = 'classes';
            dashboardState.classCode = studentButton.dataset.studentClass;
            dashboardState.view = 'students';
            resetStudentSearch();
            renderDashboard();
            const student = [...byId('dashboard-student-list').querySelectorAll('details')]
                .find(item => item.dataset.student === studentButton.dataset.showStudent);
            if (student) {
                student.open = true;
                student.querySelector('summary').focus();
            }
        }
    });

    document.addEventListener('click', event => {
        const work = event.target.closest('[data-open-as-docente]');
        const assessment = event.target.closest('[data-assessment-detail]');
        const progress = event.target.closest('[data-progress-detail]');
        if (work) openActivityAsDocente(work.dataset);
        if (assessment) openAssessmentDetail(assessment.dataset.assessmentDetail);
        if (progress) openProgressDetail(progress.dataset.progressDetail);
    });

    if (window.MODocente?.attivo()) mostraDashboard();
});

async function mostraQuadro() {
    const session = dashboardState.session;
    let apriQuadro;
    try {
        ({ apriQuadro } = await import('./quadro-uda9.js?v=20261214lim'));
    } catch {
        elements.lastRefresh.textContent = 'Quadro non disponibile. Ricarica la pagina per riprovare.';
        return;
    }
    if (session !== dashboardState.session || byId('quadro-uda9').open) return;
    if (!window.MODocente.attivo()) return mostraAccesso('Sessione docente scaduta. Accedi di nuovo.');
    if (!dashboardState.ready) return;
    const anno = selectedSchoolYear();
    const classi = dashboardState.records.filter(r => r.year === anno).map(r => r.class_code);
    apriQuadro(anno, classi, dashboardState.classCode, () => mostraAccesso('Sessione docente scaduta. Accedi di nuovo.'));
}

function mostraDashboard() {
    elements.overlay.classList.add('hidden');
    elements.dashboard.classList.remove('hidden');
    elements.sessionActions.hidden = false;
    refreshDashboard();
}

function mostraAccesso(messaggio) {
    byId('quadro-uda9').close();
    dashboardState.session++;
    dashboardState.ready = false;
    dashboardState.ultimoElenco = null;
    dashboardState.records = [];
    dashboardState.verificheOperatore = [];
    dashboardState.riepilogoDisponibile = false;
    dashboardState.sogliaDisponibile = false;
    dashboardState.assessments = [];
    dashboardState.progressIndex.clear();
    dashboardState.codeLinks.clear();
    dashboardState.codeLinkEntries = [];
    dashboardState.mode = 'classes';
    dashboardState.activity = '';
    byId('dashboard-activity-picker').replaceChildren();
    dashboardState.assessmentIndex.clear();
    dashboardState.limits = [];
    dashboardState.classCode = '';
    dashboardState.period = currentSchoolYear();
    dashboardState.view = 'activities';
    resetStudentSearch();
    for (const modal of [elements.progressModal, elements.assessmentModal]) {
        if (modal.open) modal.close();
    }
    for (const container of [
        elements.classList, elements.activityGroupsContainer, byId('dashboard-student-list'),
        byId('dashboard-stats'), byId('dashboard-class-title'), elements.assessmentInsights,
        elements.assessmentDetailBody, elements.progressModalBody, elements.assessmentModalBody,
        byId('dashboard-data-note'), byId('dashboard-code-editor'), byId('dashboard-code-status'),
        byId('dashboard-comparison-list'), byId('dashboard-class-year')
    ]) container.replaceChildren();
    elements.dashboard.classList.add('hidden');
    elements.sessionActions.hidden = true;
    elements.overlay.classList.remove('hidden');
    if (messaggio) alert(messaggio);
    elements.passwordInput.focus();
}

async function handleLogin(event) {
    event.preventDefault();
    const button = elements.loginForm.querySelector('button');
    if (button.disabled) return;
    button.disabled = true;
    try {
        await window.MODocente.accedi(elements.passwordInput.value);
        elements.passwordInput.value = '';
        mostraDashboard();
        elements.schoolYear.focus();
    } catch (error) {
        alert(window.MODocente.messaggioErrore(error));
        elements.passwordInput.focus();
    } finally {
        button.disabled = false;
    }
}

async function cambiaPasswordDocente() {
    const attuale = prompt('Password attuale:');
    if (attuale === null) return;
    const nuova = prompt('Nuova password (almeno 10 caratteri; conta la differenza fra maiuscole e minuscole):');
    if (nuova === null) return;
    const conferma = prompt('Ripeti la nuova password:');
    if (conferma === null) return;
    if (nuova !== conferma) { alert('Le due password nuove non coincidono.'); return; }
    try {
        await window.MODocente.cambiaPassword(attuale, nuova);
        alert('Password cambiata. Da ora vale la nuova, anche per la modalità LIM e per le statistiche Stroop.');
    } catch (error) {
        alert(window.MODocente.messaggioErrore(error));
    }
}

function aggiornaLavoriInVista() {
    if (document.hidden || !dashboardState.ready || !window.MODocente?.attivo()) return;
    if (dashboardState.classCode && !['activities', 'students', 'correggere'].includes(dashboardState.view)) return;
    if (document.querySelector('dialog[open]')) return;
    refreshDashboard(null, true);
}

async function refreshDashboard(_event, automatico = false) {
    if (elements.refreshBtn.disabled) return;
    const session = dashboardState.session;
    elements.refreshBtn.disabled = true;
    if (!automatico) elements.lastRefresh.textContent = 'Caricamento dati…';
    const initial = !dashboardState.ready;
    if (initial) renderDashboard();
    try {
        const [dati, stroop, titles, codeLinks] = await Promise.all([
            fetchLavoriEValutazioni(),
            automatico ? null : fetchAssessmentData(),
            initial ? fetchActivityTitles() : dashboardState.titles,
            automatico ? null : fetchCodeLinks()
        ]);
        if (session !== dashboardState.session) return;

        const firma = JSON.stringify(dati);
        if (automatico && (firma === dashboardState.ultimoElenco || !Array.isArray(dati.operatore))) return;
        dashboardState.ultimoElenco = firma;

        const records = (dati.lavori || []).map(record => normalizeProgressRecord(record, parseProgressData(record?.meta)));
        dashboardState.records = records.filter(Boolean);
        dashboardState.riepilogoDisponibile = Array.isArray(dati.operatore);
        dashboardState.sogliaDisponibile = dati.soglia_completamento === 85;
        dashboardState.verificheOperatore = (dati.operatore || []).map(record => normalizeProgressRecord({
            ...record, page_path: VERIFICA_OPERATORE_PATH
        })).filter(Boolean);
        if (!automatico) {
            dashboardState.assessments = (stroop || []).map(normalizeAssessmentRecord).filter(Boolean);
            dashboardState.assessmentUnavailable = stroop === null;
            dashboardState.codeLinksUnavailable = codeLinks === null;
        }
        dashboardState.titles = titles;
        dashboardState.progressIndex = new Map(dashboardState.records.map(entry => [String(entry.id), entry]));
        if (codeLinks) dashboardState.codeLinkEntries = codeLinks;
        dashboardState.codeLinks = resolveCodeLinks();
        dashboardState.assessmentIndex = new Map(dashboardState.assessments.map(entry => [String(entry.id), entry]));
        dashboardState.limits = [];
        if (records.length >= PROGRESS_LIMIT) dashboardState.limits.push(`${PROGRESS_LIMIT} salvataggi`);
        if (dashboardState.assessments.length >= ASSESSMENT_LIMIT) dashboardState.limits.push(`${ASSESSMENT_LIMIT} test Stroop`);
        dashboardState.ready = true;
        if (codeLinks && await uploadLocalCodeLinks(session)) {
            const updated = await fetchCodeLinks();
            if (updated) dashboardState.codeLinkEntries = updated;
            dashboardState.codeLinks = resolveCodeLinks();
        }
        if (session !== dashboardState.session) return;
        renderPeriods();
        renderDashboard();
        if (initial && new URLSearchParams(location.search).get('vista') === 'uda9') mostraQuadro();
        elements.lastRefresh.textContent = `Aggiornato alle ${new Date().toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Rome' })}`;
    } catch (error) {
        if (session !== dashboardState.session) return;
        if (error?.code === '42501') {
            window.MODocente.esci();
            mostraAccesso('Sessione docente scaduta. Accedi di nuovo.');
            return;
        }
        console.error('Caricamento area docente non riuscito', error);
        elements.lastRefresh.textContent = initial
            ? 'Caricamento non riuscito. Riprova con «Aggiorna dati».'
            : 'Aggiornamento non riuscito. Sono visibili i dati già caricati.';
        if (initial) {
            elements.classList.innerHTML = emptyMessage('Dati delle classi non disponibili.');
            byId('dashboard-comparison-list').innerHTML = emptyMessage('Dati delle attività non disponibili.');
        }
    } finally {
        elements.refreshBtn.disabled = false;
        // Se si è usciti e rientrati durante il caricamento, avvia quello della nuova sessione.
        if (session !== dashboardState.session && !elements.dashboard.classList.contains('hidden')) refreshDashboard();
    }
}

async function fetchProgressData() {
    const params = { p_limite: PROGRESS_LIMIT };
    try {
        return await window.MODocente.chiama('progress_docente_elenco_con_anno', params);
    } catch (error) {
        if (error?.code !== 'PGRST202') throw error;
        return window.MODocente.chiama('progress_docente_elenco', params);
    }
}

async function fetchLavoriEValutazioni() {
    try {
        const dati = await window.MODocente.chiama('docente_riepilogo_valutazioni', { p_limite: PROGRESS_LIMIT });
        if (Array.isArray(dati?.lavori) && Array.isArray(dati.operatore)) return dati;
    } catch (error) {
        if (error?.code === '42501') throw error;
    }
    return { lavori: await fetchProgressData(), operatore: null };
}

async function fetchActivityTitles() {
    try {
        const response = await fetch('materiali.json', { signal: AbortSignal.timeout(3500) });
        if (!response.ok) return new Map();
        const catalog = await response.json();
        const entries = Object.values(catalog).filter(Array.isArray).flat();
        return new Map(entries.filter(entry => entry.file && entry.titolo && !entry.file.includes('?'))
            .map(entry => [resolveActivityPath(entry.file), entry.titolo]));
    } catch {
        return new Map();
    }
}

async function fetchAssessmentData() {
    try {
        return (await window.MODocente.chiama('stroop_docente_test', { p_limite: ASSESSMENT_LIMIT })) || [];
    } catch (error) {
        if (error?.code === '42501') throw error;
        console.warn('Caricamento risultati Stroop non riuscito', error);
        return null;
    }
}

function schoolYear(date) {
    if (!date || !Number.isFinite(Date.parse(date))) return 'undated';
    const parts = dateParts.formatToParts(new Date(date));
    const year = Number(parts.find(part => part.type === 'year').value);
    const month = Number(parts.find(part => part.type === 'month').value);
    return String(month >= 9 ? year : year - 1);
}

function currentSchoolYear() {
    return schoolYear(new Date().toISOString());
}

function renderPeriods() {
    const current = currentSchoolYear();
    const years = new Set([
        ...dashboardState.records.map(record => record.year),
        ...dashboardState.verificheOperatore.map(record => record.year),
        ...dashboardState.assessments.map(entry => schoolYear(entry.created_at))
    ]);
    years.delete(current);
    const undated = years.delete('undated');
    const options = [
        new Option(`${yearLabel(current)} · In corso`, current),
        ...[...years].sort().reverse().map(year => new Option(yearLabel(year), year)),
        ...(undated ? [new Option('Anno non rilevabile', 'undated')] : [])
    ];
    elements.schoolYear.replaceChildren(...options);
    elements.schoolYear.disabled = false;
    elements.period.replaceChildren(new Option('Ultimi 30 giorni', 'recent'), new Option('Tutto l’anno', current));
    if (!options.some(option => option.value === selectedSchoolYear())) {
        dashboardState.period = current;
        dashboardState.classCode = '';
        dashboardState.activity = '';
    }
    syncPeriodControls();
}

function syncPeriodControls() {
    const year = selectedSchoolYear();
    elements.schoolYear.value = year;
    elements.periodControl.hidden = year !== currentSchoolYear();
    elements.period.value = elements.periodControl.hidden ? 'recent' : dashboardState.period;
}

function changePeriod(period) {
    const previousYear = selectedSchoolYear();
    dashboardState.period = period;
    if (previousYear !== selectedSchoolYear()) {
        dashboardState.classCode = '';
        dashboardState.activity = '';
    }
    syncPeriodControls();
    resetStudentSearch();
    renderDashboard();
}

function yearLabel(year) {
    return year === 'undated' ? 'Anno scolastico non rilevabile' : `${year}/${Number(year) + 1}`;
}

function classYearLabel(year) {
    return year === 'undated' ? yearLabel(year) : `Anno scolastico ${yearLabel(year)}`;
}

function selectedSchoolYear() {
    return dashboardState.period === 'recent' ? currentSchoolYear() : dashboardState.period;
}

function matchesPeriod(date, roster = false, year = schoolYear(date)) {
    if (year !== selectedSchoolYear()) return false;
    return dashboardState.period !== 'recent' || roster || Date.parse(date) >= Date.now() - RECENT_DAYS * 86400000;
}

function byLatest(a, b) {
    return (Date.parse(b.updated_at) || 0) - (Date.parse(a.updated_at) || 0);
}

function groupBy(records, key) {
    const groups = new Map();
    for (const record of records) {
        const value = key(record);
        if (!groups.has(value)) groups.set(value, []);
        groups.get(value).push(record);
    }
    return groups;
}

function periodProgress(eligible = dashboardState.records) {
    // I duplicati tecnici dello stesso codice e percorso mostrano l'ultimo salvataggio.
    // Due codici abbinati mantengono una riga ciascuno, anche sulla stessa pagina.
    const latest = groupBy(eligible.filter(record => matchesPeriod(record.updated_at, false, record.year)).sort(byLatest),
        record => JSON.stringify([normalizeClass(record.original_class), codeKey(record.student_code), record.page_path || record.original_path]));
    return [...latest.values()].map(rows => rows[0]);
}

function classRecords() {
    return periodProgress(dashboardState.records.filter(record => record.class_code === dashboardState.classCode));
}

function resetStudentSearch() {
    elements.studentSearch.value = '';
}

function emptyMessage(message) {
    return `<p class="docente-empty">${escapeHtml(message)}</p>`;
}

function renderDashboard() {
    const classes = new Set([
        ...dashboardState.records.filter(record => record.year === selectedSchoolYear()).map(record => record.class_code),
        ...dashboardState.verificheOperatore.filter(record => record.year === selectedSchoolYear()).map(record => record.class_code),
        ...dashboardState.assessments.filter(entry => matchesPeriod(entry.created_at, true)).map(entry => entry.classCode)
    ]);
    if (dashboardState.ready && !classes.has(dashboardState.classCode)) dashboardState.classCode = '';
    const code = dashboardState.classCode;
    byId('q9-classe').hidden = !/^5/.test(code);
    for (const button of document.querySelectorAll('[data-quadro-uda9]')) {
        button.disabled = !dashboardState.ready || selectedSchoolYear() === 'undated';
    }
    const scope = JSON.stringify([selectedSchoolYear(), code]);
    if (dashboardState.renderedClass !== scope) {
        elements.activityGroupsContainer.replaceChildren();
        byId('dashboard-student-list').replaceChildren();
        dashboardState.renderedClass = scope;
    }
    const compare = dashboardState.mode === 'compare';
    byId('dashboard-classes').hidden = compare || Boolean(code);
    byId('dashboard-class').hidden = compare || !code;
    byId('dashboard-comparison').hidden = !compare;
    elements.back.hidden = compare || !code;
    for (const button of elements.dashboard.querySelectorAll('[data-dashboard-mode]')) {
        button.setAttribute('aria-pressed', String(button.dataset.dashboardMode === dashboardState.mode));
    }

    const notes = [];
    if (dashboardState.limits.length) notes.push(`Vista limitata ai più recenti ${dashboardState.limits.join(' e ')} restituiti dal sito.`);
    if (dashboardState.ready && selectedSchoolYear() !== currentSchoolYear()) {
        notes.push('L’anno dei salvataggi precedenti alla migrazione del 20 novembre 2026 è ricavato dalla data dell’ultimo salvataggio disponibile.');
    }
    const note = byId('dashboard-data-note');
    note.hidden = !notes.length;
    note.textContent = notes.join(' ');

    if (compare) {
        renderComparison();
        aggiornaCorrezioni();
        return;
    }
    if (!code) {
        renderClassList(classes);
        return;
    }

    const records = classRecords();
    const verifiche = dashboardState.verificheOperatore.filter(record =>
        record.class_code === code && matchesPeriod(record.updated_at, false, record.year));
    const lavoriClasse = [...records, ...verifiche].sort(byLatest);
    const activities = groupBy(lavoriClasse, record => record.page_path || record.original_path);
    const studentCount = new Set(lavoriClasse.filter(record => record.student_code).map(studentKey)).size;
    byId('dashboard-class-title').textContent = code === UNKNOWN_CLASS ? code : `Classe ${code}`;
    byId('dashboard-class-year').textContent = classYearLabel(selectedSchoolYear());
    byId('dashboard-stats').innerHTML = [
        ['Alunni con lavori nel periodo', studentCount],
        ['Attività con salvataggi', activities.size],
        ['Ultimo salvataggio', lavoriClasse.length ? formatDateTime(lavoriClasse[0].updated_at) : '—']
    ].map(([label, value]) => `<div><dt>${label}</dt><dd>${escapeHtml(value)}</dd></div>`).join('');

    if (dashboardState.view === 'montagna' && !/^5/.test(code)) dashboardState.view = 'activities';
    for (const button of elements.dashboard.querySelectorAll('.docente-views [data-class-view]')) {
        const view = button.dataset.classView;
        // «Strada delle competenze» è il laboratorio conclusivo: la vista c'è solo per le quinte.
        if (view === 'montagna') button.hidden = !/^5/.test(code);
        const selected = view === dashboardState.view;
        button.setAttribute('aria-pressed', String(selected));
        byId(`dashboard-${view}`).hidden = !selected;
    }
    if (dashboardState.view === 'activities') renderActivities(activities);
    if (dashboardState.view === 'students') renderStudents(records);
    if (dashboardState.view === 'correggere') renderDaCorreggere(lavoriClasse);
    aggiornaCorrezioni();
    if (dashboardState.view === 'codes') renderCodeReview();
    if (dashboardState.view === 'stroop') renderStroop(code);
    // Il pannello «Accessi alunni» vive in assets/area-alunni-docente.js e si disegna da sé.
    if (dashboardState.view === 'accessi') {
        window.dispatchEvent(new CustomEvent('mo:docente-accessi', {
            detail: { classCode: code, schoolYear: selectedSchoolYear() }
        }));
    }
    // Il pannello «Strada delle competenze» vive in assets/percorso-quinquennale-docente.js.
    if (dashboardState.view === 'montagna') {
        window.dispatchEvent(new CustomEvent('mo:docente-montagna', {
            detail: { classCode: code, schoolYear: selectedSchoolYear() }
        }));
    }
    // Il registro delle valutazioni vive in assets/registro-valutazioni.js (18/12/2026).
    if (dashboardState.view === 'registro') {
        window.dispatchEvent(new CustomEvent('mo:docente-registro', {
            detail: { classCode: code, schoolYear: selectedSchoolYear() }
        }));
    }
    if (dashboardState.view === 'avvisi') {
        window.dispatchEvent(new CustomEvent('mo:docente-avvisi', {
            detail: { classCode: code, schoolYear: selectedSchoolYear() }
        }));
    }
}

function renderClassList(classes) {
    if (!classes.size) {
        elements.classList.innerHTML = emptyMessage(dashboardState.ready
            ? 'Nessuna classe con attività registrate per questa selezione.'
            : 'Caricamento delle classi…');
        return;
    }

    const periodRecords = groupBy([
        ...periodProgress(),
        ...dashboardState.verificheOperatore.filter(record => matchesPeriod(record.updated_at, false, record.year))
    ], record => record.class_code);
    const periodTests = groupBy(dashboardState.assessments.filter(entry => matchesPeriod(entry.created_at)), entry => entry.classCode);
    const year = escapeHtml(classYearLabel(selectedSchoolYear()));
    const byGrade = groupBy([...classes].sort(collator.compare), code => {
        const grade = code.match(/^([1-5])(?![0-9])/);
        return grade ? Number(grade[1]) - 1 : CLASS_GRADES.length - 1;
    });
    const renderCard = code => {
        const records = periodRecords.get(code) || [];
        const tests = periodTests.get(code) || [];
        const activities = new Set(records.map(record => record.page_path || record.original_path)).size;
        const students = new Set(records.filter(record => record.student_code).map(studentKey)).size;
        const lastDate = [...records.map(record => record.updated_at), ...tests.map(test => test.created_at)]
            .sort((a, b) => (Date.parse(b) || 0) - (Date.parse(a) || 0))[0];
        const label = code === UNKNOWN_CLASS ? code : `Classe ${code}`;
        return `<li><button class="docente-class-card" type="button" data-select-class="${escapeHtml(code)}">
            <strong>${escapeHtml(label)}</strong>
            <span class="docente-card-year">${year}</span>
            <span>${students} ${students === 1 ? 'alunno' : 'alunni'} con lavori <span aria-hidden="true">·</span> ${activities} attività</span>
            ${tests.length ? `<span>${tests.length} test Stroop</span>` : ''}
            <span class="docente-card-date">${lastDate ? `Ultimo dato ${formatShortDate(lastDate)}` : 'Nessun dato nel periodo'}</span>
        </button></li>`;
    };
    const groups = CLASS_GRADES.map((label, index) => {
        const group = byGrade.get(index);
        if (!group) return '';
        return `<section class="docente-grade" aria-labelledby="dashboard-grade-${index}">
            <h3 id="dashboard-grade-${index}">${label}</h3>
            <ul class="docente-class-grid">${group.map(renderCard).join('')}</ul>
        </section>`;
    }).join('');
    elements.classList.innerHTML = `<div class="docente-grade-grid">${groups}</div>`;
}

function formatShortDate(value) {
    return Number.isFinite(Date.parse(value))
        ? new Date(value).toLocaleDateString('it-IT', { day: 'numeric', month: 'short', timeZone: 'Europe/Rome' })
        : 'senza data';
}

// «La strada delle competenze» salva in tabelle proprie, non in progress: per le quinte compare comunque
// fra le attività, con il riepilogo scritto da assets/percorso-quinquennale-docente.js.
function voceStradaCompetenze() {
    if (!/^5/.test(dashboardState.classCode || '')) return '';
    window.setTimeout(() => window.dispatchEvent(new CustomEvent('mo:docente-montagna-riepilogo', {
        detail: { classCode: dashboardState.classCode, schoolYear: selectedSchoolYear() }
    })));
    return `<div class="docente-disclosure docente-montagna-voce">
        <div class="docente-montagna-riga"><span class="docente-item-label"><strong>Laboratorio · La strada delle competenze</strong>
            <span data-montagna-riepilogo>Caricamento…</span></span>
            <button type="button" class="docente-button" data-class-view="montagna">Entra nel dettaglio</button></div>
    </div>`;
}

function renderActivities(activities) {
    const montagna = voceStradaCompetenze();
    if (!activities.size) {
        elements.activityGroupsContainer.innerHTML = montagna
            + emptyMessage('Nessuna attività con salvataggi nel periodo. Puoi scegliere un altro periodo.');
        return;
    }
    const open = new Set([...elements.activityGroupsContainer.querySelectorAll('[data-activity][open]')].map(item => item.dataset.activity));
    const dettagliAperti = new Set([...elements.activityGroupsContainer.querySelectorAll('[data-dettaglio-attivita][open]')]
        .map(item => item.dataset.dettaglioAttivita));
    elements.activityGroupsContainer.innerHTML = montagna + [...activities].map(([path, records]) => {
        const { students, measured, average: percent } = activityStats(records);
        const average = measured ? ` · Avanzamento medio ${percent}% (${measured} con dato)` : '';
        const description = `${students} ${students === 1 ? 'alunno con lavoro' : 'alunni con lavori'}${average}`;
        const verificaOperatore = path === VERIFICA_OPERATORE_PATH;
        const titolo = verificaOperatore ? 'Verifica · L’operatore sociale' : formatActivityName(path);
        const alunni = [...records].sort((a, b) => collator.compare(attributedCode(a), attributedCode(b)));
        const dettaglio = verificaOperatore
            ? `<a class="docente-button docente-dettaglio-attivita" href="${escapeHtml(SITE_ROOT + VERIFICA_OPERATORE_PATH)}?docente=1&amp;doc_class=${encodeURIComponent(dashboardState.classCode)}&amp;anno=${encodeURIComponent(selectedSchoolYear())}">Entra nel dettaglio</a>`
            : `<details class="docente-dettaglio-attivita" data-dettaglio-attivita="${escapeHtml(path)}"${dettagliAperti.has(path) ? ' open' : ''}>
                <summary class="docente-button">Entra nel dettaglio</summary>
                <ul class="docente-work-list" aria-label="Elenco alunni">${alunni.map(record => renderWork(record, 'student')).join('')}</ul>
            </details>`;
        return `<details class="docente-disclosure" data-activity="${escapeHtml(path)}"${open.has(path) ? ' open' : ''}>
            <summary><span class="docente-item-label"><strong>${escapeHtml(titolo)}</strong>
                <span>${description}</span></span><span class="docente-item-date">${formatShortDate(records[0].updated_at)}</span></summary>
            ${renderValutazioni(alunni, titolo)}
            ${dettaglio}
        </details>`;
    }).join('');
}

const STATI_VALUTAZIONE = {
    in_corso: 'Da completare',
    da_verificare: 'Completamento da verificare',
    pubblicata: 'Corretto senza voto',
    bozza: 'In correzione',
    da_correggere: 'Da correggere',
    senza_valutazione: '—'
};

function renderDaCorreggere(lavori) {
    const pronti = lavori.filter(record => record.valutazione?.stato === 'da_correggere');
    const elenco = byId('dashboard-correggere-list');
    if (!dashboardState.sogliaDisponibile || !pronti.length) {
        elenco.innerHTML = emptyMessage(dashboardState.sogliaDisponibile
            ? 'Nessun lavoro da correggere per il periodo selezionato.' : 'Elenco dei lavori da correggere non disponibile.');
        return;
    }
    elenco.innerHTML = `<ul class="docente-work-list">${pronti.map(record => {
        if (record.page_path !== VERIFICA_OPERATORE_PATH) return renderWork(record, 'queue');
        const href = `${SITE_ROOT}${VERIFICA_OPERATORE_PATH}?docente=1&doc_class=${encodeURIComponent(record.class_code)}&anno=${encodeURIComponent(record.year)}&elaborato=${encodeURIComponent(record.id)}`;
        return `<li class="docente-work docente-work--coda"><div class="docente-work-name"><strong>Verifica · L’operatore sociale</strong>
            <span>${escapeHtml(attributedCode(record))}</span></div>
            <div class="docente-actions"><a class="docente-button docente-primary" href="${escapeHtml(href)}">Correggi</a></div></li>`;
    }).join('')}</ul>`;
}

function renderValutazioni(records, titolo) {
    if (!dashboardState.riepilogoDisponibile) return emptyMessage('Riepilogo dei voti non disponibile.');
    const alunni = groupBy(records, record => studentKey(record) || String(record.id));
    const righe = [...alunni.values()].map(lavori => {
        const codice = escapeHtml(attributedCode(lavori[0]) || 'Senza codice');
        const piuLavori = lavori.length > 1;
        return `<tbody>${lavori.map((record, i) => {
            const { voto, competenza, livello, stato } = record.valutazione || {};
            const valore = /^[0-9]+(?:[.,][0-9]+)?$/.test(voto || '') ? `${voto}/10` : voto;
            const ambito = [competenza, livello].filter(Boolean).join(' · ');
            return `<tr>${i === 0 ? `<th scope="${piuLavori ? 'rowgroup' : 'row'}"${piuLavori ? ` rowspan="${lavori.length}"` : ''}>${codice}</th>` : ''}
                <td>${voto ? `<strong>${escapeHtml(valore)}</strong>` : `<span class="docente-muted">${escapeHtml(STATI_VALUTAZIONE[stato] || '—')}</span>`}
                    ${piuLavori ? `<small class="docente-valutazione-data">${escapeHtml(formatDateTime(record.updated_at))}</small>` : ''}</td>
                <td>${escapeHtml(ambito || '—')}</td></tr>`;
        }).join('')}</tbody>`;
    }).join('');
    return `<div class="docente-griglia">
        <table aria-label="${escapeHtml(`Voti e livelli · ${titolo}`)}">
            <thead><tr><th scope="col">Alunno</th><th scope="col">Voto</th><th scope="col">Livello di competenza</th></tr></thead>
            ${righe}
        </table>
    </div>`;
}

function renderStudents(records) {
    const search = elements.studentSearch.value.trim().toLocaleLowerCase('it');
    const known = groupBy(classRoster(), studentKey);
    const works = groupBy(records, studentKey);
    const students = [...known.keys()].filter(code => code.includes(search) ||
        known.get(code).some(record => codeKey(record.student_code).includes(search))).sort(collator.compare);
    const list = byId('dashboard-student-list');
    const open = new Set([...list.querySelectorAll('details[open]')].map(item => item.dataset.student));
    list.innerHTML = students.length ? students.map(code => {
        const studentWorks = works.get(code) || [];
        const name = attributedCode(known.get(code)[0]);
        return `<details class="docente-disclosure" data-student="${escapeHtml(code)}"${open.has(code) ? ' open' : ''}>
            <summary><span class="docente-item-label"><strong>${escapeHtml(name)}</strong>
                <span>${studentWorks.length} ${studentWorks.length === 1 ? 'lavoro' : 'lavori'} nel periodo</span></span>
                ${studentWorks.length ? `<span class="docente-item-date">${formatShortDate(studentWorks[0].updated_at)}</span>` : ''}</summary>
            ${studentWorks.length
                ? `<ul class="docente-work-list">${studentWorks.map(record => renderWork(record, 'activity')).join('')}</ul>`
                : emptyMessage('Nessun lavoro nel periodo selezionato.')}
        </details>`;
    }).join('') : emptyMessage(search ? 'Nessun alunno corrisponde alla ricerca.' : 'Nessun alunno individuato dai salvataggi della classe.');
}

// Gli abbinamenti dei codici stanno in Supabase (supabase/docente-abbinamenti.sql), protetti dalla
// sessione docente, e valgono da ogni dispositivo. Fino al 20 novembre 2026 stavano solo nel browser
// (chiave qui sotto): alla prima apertura quelli locali si caricano nel database e la chiave si svuota.
const CODE_LINKS_STORAGE = 'mo:docente-code-links';

function validCodeLink(entry) {
    return typeof entry?.from === 'string' && typeof entry?.to === 'string' &&
        typeof entry?.year === 'string' && typeof entry?.classCode === 'string';
}

function readCodeLinks() {
    return dashboardState.codeLinkEntries;
}

async function fetchCodeLinks() {
    try {
        const rows = await window.MODocente.chiama('docente_abbinamenti_elenco', {});
        return (rows || []).map(row => ({ year: String(row.anno), classCode: String(row.class_code),
            from: String(row.da_id), to: String(row.a_id) })).filter(validCodeLink);
    } catch (error) {
        if (error?.code === '42501') throw error;
        // null, non []: un errore non deve sembrare «nessun abbinamento» e separare i lavori.
        console.warn('Abbinamenti dei codici non disponibili:', error);
        return null;
    }
}

async function uploadLocalCodeLinks(session) {
    let local = [];
    try {
        local = JSON.parse(localStorage.getItem(CODE_LINKS_STORAGE) || '[]');
    } catch {
        return false;
    }
    if (!Array.isArray(local) || !local.length) return false;
    const known = new Set(dashboardState.codeLinkEntries.map(entry => JSON.stringify([entry.year, entry.classCode, entry.from])));
    let uploaded = false;
    try {
        for (const entry of local.filter(validCodeLink)) {
            if (session !== dashboardState.session) return false;
            if (!/^\d{4}$/.test(entry.year) || known.has(JSON.stringify([entry.year, entry.classCode, entry.from]))) continue;
            try {
                await window.MODocente.chiama('docente_abbinamento_aggiungi', {
                    p_anno: entry.year, p_class_code: entry.classCode, p_da: entry.from, p_a: entry.to
                });
                uploaded = true;
            } catch (error) {
                if (error?.code === '42501') throw error;
                if (error?.code !== 'P0002') return uploaded; // si riprova alla prossima apertura
            }
        }
        localStorage.removeItem(CODE_LINKS_STORAGE);
    } catch (error) {
        if (error?.code === '42501') throw error;
    }
    return uploaded;
}

function codeKey(code) {
    return code.toLocaleLowerCase('it');
}

function codeScope(record) {
    return JSON.stringify([record.year, record.class_code, codeKey(record.student_code)]);
}

function resolveCodeLinks(entries = readCodeLinks()) {
    const links = new Map();
    for (const entry of entries) {
        const from = dashboardState.progressIndex.get(entry.from);
        const to = dashboardState.progressIndex.get(entry.to);
        if (!from?.student_code || !to?.student_code ||
            from.year !== entry.year || to.year !== entry.year ||
            from.class_code !== entry.classCode || to.class_code !== entry.classCode ||
            codeKey(from.student_code) === codeKey(to.student_code)) continue;
        links.set(codeScope(from), { ...entry, source: from.student_code, target: to.student_code });
    }
    return links;
}

function attributedCode(record) {
    if (record.codiceConfermato && codeKey(record.codiceConfermato) !== codeKey(record.student_code)) {
        return record.codiceConfermato;
    }
    const link = dashboardState.codeLinks.get(codeScope(record));
    const destinazione = link && dashboardState.progressIndex.get(link.to);
    return destinazione?.codiceConfermato || link?.target || record.codiceConfermato || record.student_code;
}

function studentKey(record) {
    return codeKey(attributedCode(record));
}

function classRoster() {
    return dashboardState.records.filter(record => record.class_code === dashboardState.classCode &&
        record.student_code && record.year === selectedSchoolYear());
}

function similarCodes(a, b) {
    const normalize = code => code.normalize('NFD').replace(/\p{M}|[^\p{L}\p{N}]/gu, '').toLocaleLowerCase('it');
    const [left, right] = [normalize(a), normalize(b)].sort((x, y) => x.length - y.length);
    if (left === right) return left.length >= 3;
    if (left.length < 5 || right.length - left.length > 1) return false;
    let index = 0;
    while (left[index] === right[index] && index < left.length) index++;
    if (left.length < right.length) return left.slice(index) === right.slice(index + 1);
    if (left.slice(index + 1) === right.slice(index + 1)) return true;
    return left[index] === right[index + 1] && left[index + 1] === right[index] &&
        left.slice(index + 2) === right.slice(index + 2);
}

function renderCodeReview() {
    const editor = byId('dashboard-code-editor');
    const status = byId('dashboard-code-status');
    status.textContent = dashboardState.codeLinksUnavailable
        ? 'Gli abbinamenti salvati non si sono potuti leggere: valgono gli ultimi caricati. Premi «Aggiorna» per riprovare.' : '';
    if (selectedSchoolYear() === 'undated' || dashboardState.classCode === UNKNOWN_CLASS) {
        editor.innerHTML = emptyMessage('Serve una classe con un anno scolastico identificabile per abbinare i codici.');
        return;
    }

    const roster = classRoster().filter(record => record.id != null).sort(byLatest);
    const groups = groupBy(roster, record => codeKey(record.student_code));
    const links = [...dashboardState.codeLinks.values()]
        .filter(link => link.classCode === dashboardState.classCode && link.year === selectedSchoolYear());
    const linkedSource = new Set(links.map(link => codeKey(link.source)));
    const linkedTarget = new Set(links.map(link => codeKey(link.target)));
    for (const record of roster) {
        const confermato = codeKey(record.codiceConfermato);
        if (confermato && confermato !== codeKey(record.student_code)) linkedSource.add(codeKey(record.student_code));
    }
    const options = [...groups.values()].map(records => ({
        code: records[0].student_code, id: records[0].id, count: records.length
    })).sort((a, b) => collator.compare(a.code, b.code));
    const destinations = options.filter(item => !linkedSource.has(codeKey(item.code)));
    const sources = destinations.filter(item => !linkedTarget.has(codeKey(item.code)));
    const optionMarkup = items => '<option value="">Seleziona un codice</option>' +
        items.map(item => `<option value="${escapeHtml(item.id)}">${escapeHtml(item.code)} · ${item.count} ${item.count === 1 ? 'salvataggio' : 'salvataggi'}</option>`).join('');

    const confirmed = links.length ? `<h4>Abbinamenti confermati</h4><ul class="docente-code-pairs">${links.map(link =>
        `<li><span><strong>${escapeHtml(link.source)}</strong> abbinato a <strong>${escapeHtml(link.target)}</strong></span>
        <button type="button" class="docente-button" data-remove-code-link="${escapeHtml(link.from)}" aria-label="Annulla l’abbinamento di ${escapeHtml(link.source)}">Annulla abbinamento</button></li>`
    ).join('')}</ul>` : '';

    if (!sources.length || destinations.length < 2) {
        editor.innerHTML = confirmed + (confirmed ? '' : emptyMessage('Servono almeno due codici presenti nei salvataggi della classe.'));
        return;
    }

    const suggestions = [];
    for (const [index, left] of destinations.entries()) {
        for (const right of destinations.slice(index + 1)) {
            if (!similarCodes(left.code, right.code)) continue;
            if (linkedTarget.has(codeKey(left.code)) && linkedTarget.has(codeKey(right.code))) continue;
            suggestions.push(`<li><span><strong>${escapeHtml(left.code)}</strong> e <strong>${escapeHtml(right.code)}</strong>
                · ${left.count} e ${right.count} salvataggi</span>
                <button type="button" class="docente-button" data-review-pair data-left-id="${escapeHtml(left.id)}"
                    data-right-id="${escapeHtml(right.id)}" aria-label="Esamina ${escapeHtml(left.code)} e ${escapeHtml(right.code)}">Esamina</button></li>`);
        }
    }
    editor.innerHTML = `<form id="dashboard-code-form" class="docente-code-form">
        <label>Codice digitato<select id="dashboard-code-from" required>${optionMarkup(sources)}</select></label>
        <label>Attribuisci i lavori a<select id="dashboard-code-to" required>${optionMarkup(destinations)}</select></label>
        <button class="docente-button docente-primary" type="submit">Conferma abbinamento</button>
    </form>
    <h4>Possibili refusi</h4>
    <button type="button" class="docente-button" data-clear-code-pair hidden>Mostra tutti i codici</button>
    ${suggestions.length ? `<ul class="docente-code-pairs">${suggestions.join('')}</ul>` : emptyMessage('Nessuna coppia di codici simili individuata.')}
    ${confirmed}`;
}

function reviewCodePair(button) {
    const from = byId('dashboard-code-from');
    const to = byId('dashboard-code-to');
    const pair = button ? new Set([button.dataset.leftId, button.dataset.rightId]) : null;
    for (const select of [from, to]) {
        select.value = '';
        for (const option of select.options) option.hidden = Boolean(pair && option.value && !pair.has(option.value));
    }
    from.focus();
    byId('dashboard-code-editor').querySelector('[data-clear-code-pair]').hidden = !pair;
    byId('dashboard-code-status').textContent = pair ? 'Scegli quale codice è stato digitato per errore e a quale attribuire i lavori.' : '';
}

async function persistCodeLink(action, args, message) {
    const status = byId('dashboard-code-status');
    status.textContent = 'Salvataggio…';
    try {
        await window.MODocente.chiama(action, args);
        const updated = await fetchCodeLinks();
        if (updated) dashboardState.codeLinkEntries = updated;
        dashboardState.codeLinksUnavailable = !updated;
        dashboardState.codeLinks = resolveCodeLinks();
        renderDashboard();
        byId('dashboard-codes-title').focus();
        byId('dashboard-code-status').textContent = updated ? message
            : `${message} Non riesco però a rileggere gli abbinamenti: premi «Aggiorna» prima di continuare.`;
    } catch (error) {
        if (error?.code === '42501') {
            window.MODocente.esci();
            mostraAccesso('Sessione docente scaduta: inserisci di nuovo la password.');
            return;
        }
        status.textContent = 'Abbinamento non salvato: controlla la connessione e riprova.';
    }
}

function saveCodeLink(event) {
    event.preventDefault();
    const from = dashboardState.progressIndex.get(byId('dashboard-code-from').value);
    const to = dashboardState.progressIndex.get(byId('dashboard-code-to').value);
    const year = selectedSchoolYear();
    const classCode = dashboardState.classCode;
    const status = byId('dashboard-code-status');
    const inScope = record => record?.student_code && record.year === year && record.class_code === classCode;
    if (!inScope(from) || !inScope(to) || codeKey(from.student_code) === codeKey(to.student_code)) {
        status.textContent = 'Scegli due codici diversi della classe.';
        return;
    }
    const resolved = resolveCodeLinks();
    if (resolved.has(codeScope(from)) || resolved.has(codeScope(to)) ||
        [...resolved.values()].some(link => link.year === year && link.classCode === classCode &&
            codeKey(link.target) === codeKey(from.student_code))) {
        dashboardState.codeLinks = resolved;
        renderDashboard();
        status.textContent = 'Uno dei codici ha già un abbinamento. Controlla gli abbinamenti confermati.';
        return;
    }
    persistCodeLink('docente_abbinamento_aggiungi',
        { p_anno: year, p_class_code: classCode, p_da: String(from.id), p_a: String(to.id) },
        `Lavori di ${from.student_code} abbinati a ${to.student_code}. L’abbinamento vale da ogni dispositivo.`);
}

function undoCodeLink(id) {
    persistCodeLink('docente_abbinamento_rimuovi',
        { p_anno: selectedSchoolYear(), p_class_code: dashboardState.classCode, p_da: id },
        'Abbinamento annullato.');
}

function canOpenWork(record) {
    // L'indirizzo della pagina in modalità docente usa il codice, senza l'anno.
    // Nello storico si apre sempre il salvataggio con il suo identificativo.
    return record.year === currentSchoolYear() && record.original_class && record.student_code
        && /\.html?$/i.test(record.page_path)
        && !record.page_path.endsWith('/materiali/quinto/anzianita-societa-welfare-studente.html');
}

function renderWork(record, mode) {
    const activity = formatActivityName(record.page_path);
    const student = escapeHtml(attributedCode(record) || 'Senza codice');
    const linked = attributedCode(record) !== record.student_code;
    const inCoda = mode === 'queue';
    const title = inCoda || mode === 'activity' ? escapeHtml(activity) : record.student_code
        ? `<button type="button" class="btn-link" data-show-student="${escapeHtml(studentKey(record))}"
            data-student-class="${escapeHtml(record.class_code)}">${student}</button>`
        : student;
    return `<li class="docente-work${inCoda ? ' docente-work--coda' : ''}">
        <div class="docente-work-name"><strong>${title}</strong>${inCoda ? `<span>${student}</span>` : ''}<span>${formatDateTime(record.updated_at)}</span>${linked ? `<span>Salvato come ${escapeHtml(record.student_code)}</span>` : ''}</div>
        ${inCoda ? '' : `<div class="docente-progress">${renderProgressBar(record.progressMeta)}</div>`}
        <div class="docente-actions">
            ${!inCoda && canOpenWork(record) ? `<button type="button" class="docente-button docente-primary" data-open-as-docente
                data-class-code="${escapeHtml(record.original_class)}"
                data-student-code="${escapeHtml(record.student_code)}"
                data-page-path="${escapeHtml(record.original_path)}">Vedi il lavoro</button>` : ''}
            ${!inCoda && record.id != null ? `<button type="button" class="docente-button" data-progress-detail="${escapeHtml(record.id)}">Risposte salvate</button>` : ''}
            ${record.id != null ? `<span class="docente-correzione" data-correzione-slot="${escapeHtml(record.id)}"
                ${inCoda ? 'data-in-coda' : ''}
                data-correzione-path="${escapeHtml(record.original_path || record.page_path)}"></span>` : ''}
        </div>
    </li>`;
}

function activityStats(records) {
    // Più salvataggi attribuiti allo stesso alunno restano visibili, ma contano una volta nella media.
    const students = groupBy(records.filter(record => record.student_code).sort(byLatest), studentKey);
    const values = [...students.values()]
        .map(([record]) => progressPercent(record.progressMeta)).filter(value => value !== null);
    return {
        students: students.size,
        measured: values.length,
        complete: values.filter(value => value === 100).length,
        average: values.length ? Math.round(values.reduce((sum, value) => sum + value, 0) / values.length) : null
    };
}

function renderComparison() {
    const picker = byId('dashboard-activity-picker');
    const list = byId('dashboard-comparison-list');
    const records = periodProgress().filter(record => record.class_code !== UNKNOWN_CLASS && record.page_path);
    const activities = groupBy(records, record => record.page_path);
    const paths = [...activities.keys()].sort((a, b) => collator.compare(formatActivityName(a), formatActivityName(b)));
    if (!activities.has(dashboardState.activity)) dashboardState.activity = '';
    picker.replaceChildren(new Option('Seleziona un’attività', ''), ...paths.map(path => {
        const savedBy = new Set(activities.get(path).map(record => record.class_code)).size;
        return new Option(`${formatActivityName(path)} · ${savedBy} ${savedBy === 1 ? 'classe' : 'classi'}`, path);
    }));
    picker.disabled = !paths.length;
    picker.value = dashboardState.activity;
    if (!dashboardState.activity) {
        list.innerHTML = emptyMessage(!dashboardState.ready ? 'Caricamento delle attività…' : paths.length
            ? 'Scegli un’attività per confrontare le classi e leggere i lavori.'
            : 'Nessuna attività confrontabile nel periodo selezionato.');
        return;
    }

    const open = new Set([...list.querySelectorAll('details[open]')].map(item => item.dataset.comparisonClass));
    const classes = [...groupBy(activities.get(dashboardState.activity), record => record.class_code)]
        .sort(([a], [b]) => collator.compare(a, b));
    const columns = [
        ['Alunni con lavori', stats => stats.students],
        ['Con percentuale', stats => stats.measured],
        ['Avanzamento medio', stats => stats.average === null ? '—' : `${stats.average}%`],
        ['Al 100%', stats => stats.measured ? stats.complete : '—']
    ];
    const year = escapeHtml(classYearLabel(selectedSchoolYear()));
    const rows = classes.map(([code, entries]) => {
        const stats = activityStats(entries);
        const cells = columns.map(([label, getValue]) => `<td role="cell">
            <span class="docente-mobile-label" aria-hidden="true">${label}</span>
            <strong>${getValue(stats)}</strong></td>`).join('');
        return `<tr role="row"><th scope="row" role="rowheader">${escapeHtml(code)}
            <span class="docente-row-year">${year}</span></th>${cells}</tr>`;
    }).join('');
    list.innerHTML = `
        <h3>Riepilogo per classe</h3>
        <p class="docente-muted">Le percentuali misurano l’avanzamento registrato dalla pagina. L’ultimo lavoro di ciascun alunno entra nella media se ha una percentuale.</p>
        <div class="table-wrapper docente-comparison-table"><table class="data-table" role="table" aria-label="Riepilogo per classe">
            <thead role="rowgroup"><tr role="row"><th scope="col" role="columnheader">Classe</th>
            ${columns.map(([label]) => `<th scope="col" role="columnheader">${label}</th>`).join('')}</tr></thead>
            <tbody role="rowgroup">${rows}</tbody>
        </table></div>
        ${classes.length === 1 ? '<p class="docente-muted">Una sola classe ha lavori salvati per questa attività nel periodo.</p>' : ''}
        <h3>Lavori per classe</h3>
        ${classes.map(([code, entries]) => `<details class="docente-disclosure" data-comparison-class="${escapeHtml(code)}"${open.has(code) ? ' open' : ''}>
            <summary><span class="docente-item-label"><strong>Classe ${escapeHtml(code)}</strong><span>${year}</span></span></summary>
            <ul class="docente-work-list">${[...entries].sort((a, b) => collator.compare(attributedCode(a), attributedCode(b)))
                .map(record => renderWork(record, 'student')).join('')}</ul>
        </details>`).join('')}`;
}

function renderStroop(classCode) {
    const results = byId('assessment-results');
    results.hidden = true;
    if (dashboardState.assessmentUnavailable) {
        elements.assessmentInsights.innerHTML = emptyMessage('Risultati Stroop non disponibili. Riprova con «Aggiorna dati».');
        return;
    }
    const data = dashboardState.assessments
        .filter(entry => entry.classCode === classCode && matchesPeriod(entry.created_at))
        .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
    renderAssessmentInsights(data);
    results.hidden = !data.length;
    renderAssessmentTable(data);
}

function renderAssessmentInsights(data) {
    if (!elements.assessmentInsights) return;
    if (!data.length) {
        elements.assessmentInsights.innerHTML = `
            <div class="empty-state">
                <p>Nessun test registrato nel periodo selezionato.</p>
            </div>
        `;
        return;
    }

    const total = data.length;
    const avgScore = data.reduce((sum, entry) => sum + (entry.results.finalScore || 0), 0) / total;
    const avgAccuracy = data.reduce((sum, entry) => sum + (entry.results.accuracy || 0), 0) / total;
    const avgTime = data.reduce((sum, entry) => sum + (entry.results.totalTime || 0), 0) / total;
    const recent = data[0];

    elements.assessmentInsights.innerHTML = `
        <article class="assessment-card">
            <h4>Test registrati</h4>
            <div class="value">${total}</div>
            <div class="meta">Ultimo aggiornamento ${formatDateTime(recent.created_at)}</div>
        </article>
        <article class="assessment-card">
            <h4>Punteggio medio</h4>
            <div class="value">${avgScore.toFixed(1)}</div>
            <div class="meta">Accuratezza media ${(avgAccuracy).toFixed(1)}%</div>
        </article>
        <article class="assessment-card">
            <h4>Tempo medio</h4>
            <div class="value">${formatSeconds(avgTime)}</div>
            <div class="meta">Durata media di completamento</div>
        </article>
    `;
}

function renderAssessmentTable(data) {
    if (!elements.assessmentDetailBody) return;
    if (!data.length) {
        elements.assessmentDetailBody.innerHTML = '<tr><td colspan="6">Nessun risultato disponibile.</td></tr>';
        return;
    }

    const rows = data
        .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
        .map(entry => {
            const duration = formatSeconds(entry.results.totalTime);
            const docLink = `${STROOP_BASE_URL}?docente=1&doc_class=${encodeURIComponent(entry.classCode.toLowerCase())}&doc_student=${encodeURIComponent(entry.studentCode.toLowerCase())}`;
            return `
                <tr>
                    <td>${escapeHtml(entry.participant.name || entry.studentCode || 'Anonimo')}</td>
                    <td>${entry.results.finalScore ?? 0}</td>
                    <td>${(entry.results.accuracy ?? 0).toFixed(1)}%</td>
                    <td>${duration}</td>
                    <td>${formatDateTime(entry.created_at)}</td>
                    <td><div class="docente-actions">
                        <button class="docente-button" type="button" data-assessment-detail="${escapeHtml(entry.id)}">Dettagli</button>
                        <a class="btn-link" href="${docLink}" target="_blank" rel="noopener">Apri test</a>
                    </div></td>
                </tr>
            `;
        });

    elements.assessmentDetailBody.innerHTML = rows.join('');
}

function normalizeClass(code) {
    return String(code || '').trim().toUpperCase() || UNKNOWN_CLASS;
}

function resolveActivityPath(path) {
    if (!path) return '';
    const trimmed = String(path).trim();
    if (!trimmed) return '';
    const normalized = normalizePath(trimmed);
    const candidates = [trimmed, normalized];

    if (normalized.startsWith('/metodologieoperative/')) {
        candidates.push(normalized.replace(/^\/metodologieoperative/, '') || '/');
    }

    for (const key of candidates) {
        if (Object.hasOwn(PAGE_ALIAS_OVERRIDES, key)) {
            return PAGE_ALIAS_OVERRIDES[key];
        }
    }

    // Strip /metodologieoperative prefix so paths are consistent regardless of deploy base
    if (normalized.startsWith('/metodologieoperative/')) {
        return normalized.replace(/^\/metodologieoperative/, '') || '/';
    }

    return normalized;
}

function normalizeAssessmentRecord(record) {
    if (!record) return null;
    const participant = record.participant || {};
    const results = record.results || {};
    return {
        id: record.id,
        classCode: normalizeClass(record.class_code),
        studentCode: String(record.student_code || '').trim(),
        participant: {
            name: participant.name || record.student_code || 'Anonimo',
            age: participant.age ?? null,
            gender: participant.gender || 'N/D'
        },
        results: {
            finalScore: Number(results.finalScore) || 0,
            accuracy: Number(results.accuracy) || 0,
            totalTime: results.totalTime != null ? Number(results.totalTime) : null,
            avgTime: results.avgTime ?? null,
            correctCount: results.correctCount ?? null,
            performanceLevel: results.performanceLevel || '',
            difficultyStats: results.difficultyStats || {}
        },
        responses: null,
        created_at: record.created_at
    };
}

function progressSchoolYear(record) {
    if (!Object.hasOwn(record, 'school_year')) return schoolYear(record.updated_at);
    return Number.isInteger(record.school_year) ? String(record.school_year) : 'undated';
}

// Le pagine delle classi e la home non sono attività: le loro «annotazioni» personali non vanno
// fra i lavori da monitorare e correggere (decisione del titolare, 26/11/2026).
const PAGINE_NON_ATTIVITA = /^\/(index|biennio|terzo|quarto|quinto|area_alunni|area_docente)\.html$/i;

function normalizeProgressRecord(record, metaFromIndex = null) {
    if (!record) return null;
    try {
        const pagePath = resolveActivityPath(record.page_path);
        if (PAGINE_NON_ATTIVITA.test(pagePath.replace(/^\/metodologieoperative(?=\/)/, ''))) return null;
        return {
            id: record.id,
            class_code: normalizeClass(record.classe_confermata || record.class_code),
            original_class: String(record.class_code || '').trim(),
            student_code: String(record.student_code || '').trim(),
            codiceConfermato: String(record.codice_confermato || '').trim(),
            page_path: pagePath,
            original_path: record.page_path || pagePath,
            updated_at: record.updated_at,
            year: progressSchoolYear(record),
            progressMeta: metaFromIndex || null,
            valutazione: record.valutazione || null
        };
    } catch (error) {
        console.warn('Salvataggio non leggibile:', error);
        return null;
    }
}

function parseProgressData(value) {
    if (value === null || value === undefined) return {};
    if (typeof value === 'object') return value;
    if (typeof value === 'string') {
        try {
            return JSON.parse(value);
        } catch {
            return { raw: value };
        }
    }
    return { value };
}

let detailRequest = 0;

async function showDetail(dialog, body, entry, load, render) {
    if (!entry) return;
    const request = ++detailRequest;
    body.innerHTML = '<p class="docente-muted">Caricamento…</p>';
    if (!dialog.open) dialog.showModal();
    try {
        const data = await load(entry.id);
        if (dialog.open && request === detailRequest) body.innerHTML = render({ ...entry, ...data });
    } catch (error) {
        if (!dialog.open || request !== detailRequest) return;
        if (error?.code === '42501') {
            window.MODocente.esci();
            mostraAccesso('Sessione docente scaduta. Accedi di nuovo.');
            return;
        }
        body.innerHTML = emptyMessage('Impossibile caricare il dettaglio. Chiudi e riprova.');
    }
}

function openAssessmentDetail(id) {
    showDetail(elements.assessmentModal, elements.assessmentModalBody, dashboardState.assessmentIndex.get(String(id)),
        fetchAssessmentDetail, buildAssessmentDetail);
}

function openProgressDetail(id) {
    showDetail(elements.progressModal, elements.progressModalBody, dashboardState.progressIndex.get(String(id)),
        fetchProgressDetail, buildProgressDetail);
}

function buildProgressDetail(entry) {
    const activity = formatActivityName(entry.page_path || entry.original_path);
    return `
        <h2>${escapeHtml(activity)}</h2>
        <p class="docente-muted">${escapeHtml(entry.class_code)} · ${escapeHtml(classYearLabel(entry.year))} · ${escapeHtml(attributedCode(entry) || 'Senza codice')}
            ${attributedCode(entry) !== entry.student_code ? `(salvato come ${escapeHtml(entry.student_code)})` : ''} · ${formatDateTime(entry.updated_at)}</p>
        <h3>Risposte salvate</h3>
        ${formatProgressData(entry.data)}
    `;
}

function progressCounts(meta) {
    const filled = meta?.campiCompilati;
    const total = meta?.totale;
    if (!Number.isInteger(filled) || !Number.isInteger(total) || filled < 0 || total < 1 || filled > total) return null;
    return { filled, total };
}

function progressPercent(meta, counts = progressCounts(meta)) {
    const value = meta?.percentuale;
    if (Number.isFinite(value) && value >= 0 && value <= 100) return value;
    if (!counts) return null;
    const { filled, total } = counts;
    return filled === total ? 100 : Math.min(99, Math.round(100 * filled / total));
}

function renderProgressBar(meta) {
    const counts = progressCounts(meta);
    const value = progressPercent(meta, counts);
    if (value === null) return '<span class="docente-muted">Lavoro salvato</span>';
    return `<progress max="100" value="${value}" aria-label="Avanzamento"></progress>
        <span>${value}%${counts ? ` · ${counts.filled}/${counts.total} campi` : ''}</span>`;
}

function buildAssessmentDetail(entry) {
    const result = entry.results || {};
    const docLink = `${STROOP_BASE_URL}?docente=1&doc_class=${encodeURIComponent(entry.classCode.toLowerCase())}&doc_student=${encodeURIComponent(entry.studentCode.toLowerCase())}`;
    const difficultyHtml = Object.entries(result.difficultyStats || {}).map(([level, stats]) => `
            <div class="assessment-detail-item">
                <span>${escapeHtml(formatDifficulty(level))}</span>
                <strong>${(Number(stats.accuracy) || 0).toFixed(1)}% accurate</strong>
                <p style="margin:0.25rem 0 0;font-size:0.85rem;color:#475569;">
                    ${Number(stats.correct) || 0}/${Number(stats.total) || 0} risposte · ${stats.avgTime ? Number(stats.avgTime).toFixed(2) + 's' : '-'}
                </p>
            </div>
        `).join('');

    const responsesRows = (entry.responses || []).map((response, index) => `
        <tr>
            <td>${escapeHtml(response.trialNumber ?? index + 1)}</td>
            <td>${escapeHtml(response.displayWord || '-')}</td>
            <td>${escapeHtml(response.displayColor || '-')}</td>
            <td>${escapeHtml(response.selectedColor || '-')}</td>
            <td>${formatSeconds(response.responseTime ? response.responseTime / 1000 : null)}</td>
            <td>${escapeHtml(formatDifficulty(response.difficulty))}</td>
            <td class="${response.isCorrect ? 'success' : 'error'}">${response.isCorrect ? '✓' : '✗'}</td>
        </tr>
    `).join('');

    return `
        <div class="assessment-modal-body">
            <h2 style="margin-top:0;">Dettaglio Test · ${escapeHtml(entry.classCode)}</h2>
            <p class="muted" style="margin-bottom:1rem;">${escapeHtml(entry.participant.name || entry.studentCode || 'Anonimo')} · ${formatDateTime(entry.created_at)}</p>

            <div class="assessment-detail-grid">
                <div class="assessment-detail-item">
                    <span>Punteggio</span>
                    <strong>${result.finalScore ?? 0}</strong>
                </div>
                <div class="assessment-detail-item">
                    <span>Accuratezza</span>
                    <strong>${(result.accuracy ?? 0).toFixed(1)}%</strong>
                </div>
                <div class="assessment-detail-item">
                    <span>Durata totale</span>
                    <strong>${formatSeconds(result.totalTime)}</strong>
                </div>
                <div class="assessment-detail-item">
                    <span>Risposte corrette</span>
                    <strong>${escapeHtml(result.correctCount ?? '—')} / ${(entry.responses || []).length}</strong>
                </div>
            </div>

            <div class="assessment-detail-grid">
                <div class="assessment-detail-item">
                    <span>Performance</span>
                    <strong>${escapeHtml(result.performanceLevel || '—')}</strong>
                </div>
                <div class="assessment-detail-item">
                    <span>Studente / codice</span>
                    <strong>${escapeHtml(entry.participant.name || entry.studentCode || 'Anonimo')}</strong>
                </div>
                <div class="assessment-detail-item">
                    <span>Classe</span>
                    <strong>${escapeHtml(entry.classCode)}</strong>
                </div>
                <div class="assessment-detail-item">
                    <span>Apri il test</span>
                    <strong><a href="${docLink}" target="_blank" rel="noopener">Apri test</a></strong>
                </div>
            </div>

            ${difficultyHtml ? `
                <h4>Prestazioni per difficoltà</h4>
                <div class="assessment-detail-grid">${difficultyHtml}</div>
            ` : ''}

            <h4>Risposte registrate</h4>
            ${responsesRows
                ? `<div class="table-wrapper"><table class="assessment-response-table">
                        <thead>
                            <tr>
                                <th>#</th>
                                <th>Parola</th>
                                <th>Colore mostrato</th>
                                <th>Risposta</th>
                                <th>Tempo</th>
                                <th>Difficoltà</th>
                                <th>Esito</th>
                            </tr>
                        </thead>
                        <tbody>${responsesRows}</tbody>
                    </table></div>`
                : '<p class="muted">Nessuna risposta salvata.</p>'}
        </div>
    `;
}

async function fetchAssessmentDetail(id) {
    const row = await window.MODocente.chiama('stroop_docente_dettaglio', { p_id: id });
    if (!row) {
        throw new Error('Dettaglio test non trovato');
    }
    return { ...normalizeAssessmentRecord(row), responses: ensureArray(row.responses) };
}

async function fetchProgressDetail(id) {
    const data = await window.MODocente.chiama('progress_docente_dettaglio', { p_id: id });
    if (data === null || data === undefined) {
        throw new Error('Dettaglio salvataggio non trovato');
    }
    return {
        data: parseProgressData(data || {})
    };
}

function formatDateTime(value) {
    if (!Number.isFinite(Date.parse(value))) return 'Senza data';
    return new Date(value).toLocaleString('it-IT', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Europe/Rome' });
}

function formatActivityName(path) {
    if (!path) return 'Attività senza titolo';
    const title = dashboardState.titles.get(path);
    if (title) return title;
    if (String(path).includes('ripasso-terzo-anno')) {
        return 'Terzo anno · Dalla terza alla quarta: ripasso operativo';
    }
    let clean = path.replace(/^https?:\/\/[^/]+/i, '');
    clean = clean.replace(/^\//, '');
    const segments = clean.split('/');
    let name = segments.pop() || clean;
    name = name.replace(/\.[^.]+$/, '');
    name = name.replace(/[-_]/g, ' ').replace(/\s+/g, ' ').trim();
    if (!name) {
        name = clean;
    }
    const section = segments.pop();
    const label = capitalize(name);
    return section ? `${capitalize(section)} · ${label}` : label;
}

function capitalize(value) {
    if (!value) return '';
    return value.replace(/\b\w/g, match => match.toUpperCase());
}

function formatDifficulty(level) {
    if (!level) return '—';
    const map = {
        BASE: 'Base',
        MEDIUM: 'Intermedio',
        HIGH: 'Avanzato',
        MAX: 'Expert'
    };
    return map[level] || capitalize(level.toLowerCase());
}

function formatSeconds(value) {
    if (value === null || value === undefined || isNaN(value)) {
        return '—';
    }
    const num = Number(value);
    if (num >= 60) {
        const rounded = Math.round(num);
        const minutes = Math.floor(rounded / 60);
        const seconds = rounded % 60;
        return `${minutes}m ${seconds}s`;
    }
    return `${num.toFixed(1)}s`;
}

function formatProgressData(data) {
    if (!data || (typeof data === 'object' && Object.keys(data).length === 0)) {
        return '<p class="muted">Nessun contenuto salvato.</p>';
    }
    if (data._activity === 'ripasso-terzo-anno') {
        return formatRipassoTerzoData(data);
    }
    const entries = Object.entries(data).filter(([key]) => !key.startsWith('_'));
    const fields = entries.map(([key, value]) => {
        const label = capitalize(key.replace(/[-_]+/g, ' '));
        const text = typeof value === 'object' && value !== null ? JSON.stringify(value, null, 2) : String(value ?? '—');
        return `<div><dt>${escapeHtml(label)}</dt><dd>${escapeHtml(text)}</dd></div>`;
    }).join('');
    return `${fields ? `<dl class="docente-answers">${fields}</dl>` : ''}
        <details class="docente-raw"><summary>Dati originali del salvataggio</summary>
        <pre class="progress-json">${escapeHtml(JSON.stringify(data, null, 2))}</pre></details>`;
}

function formatRipassoTerzoData(data) {
    const missionLabels = [
        'Persona, bisogni e relazione d’aiuto',
        'Progetto individualizzato',
        'Reti, équipe e documentazione',
        'Autobiografia, memoria e narrazione',
        'Seconda infanzia, gioco e peer tutoring',
        'Dipendenze, SerD e colloquio motivazionale',
        'Intelligenza artificiale: funzionamento e verifica',
        'Analisi di un caso'
    ];
    const meta = data._meta || {};
    const progress = Number(meta.percentuale || 0);
    const completed = Number(meta.missioniComplete ?? meta.campiCompilati ?? 0);
    const total = Number(meta.missioniTotali ?? meta.totale ?? 0);
    const correct = Number(meta.risposteCorrette || 0);
    const answered = Number(meta.risposte || 0);
    const accuracy = Number(meta.accuratezza || 0);
    const openQuestionLabels = data.openQuestionLabels && typeof data.openQuestionLabels === 'object'
        ? data.openQuestionLabels
        : {};
    const openAnswers = Object.entries(data.openAnswers || {})
        .sort(([a], [b]) => Number(a) - Number(b))
        .flatMap(([missionId, values]) => (Array.isArray(values) ? values : []).map((value, questionIndex) => ({
            missionId,
            questionIndex,
            value: String(value || '').trim()
        })))
        .filter(item => item.value)
        .map(item => `
            <article style="padding:0.75rem 0;border-top:1px solid #e2e8f0;">
                <strong>${escapeHtml(missionLabels[Number(item.missionId)] || `Argomento ${Number(item.missionId) + 1}`)}</strong>
                <p style="margin:0.25rem 0;color:#475569;"><em>${escapeHtml(openQuestionLabels[item.missionId]?.[item.questionIndex] || `Domanda ${item.questionIndex + 1}`)}</em></p>
                <p style="margin:0.35rem 0 0;white-space:pre-wrap;">${escapeHtml(item.value)}</p>
            </article>`).join('');
    const legacyNotes = Object.entries(data.notes || {})
        .filter(([, value]) => String(value || '').trim())
        .map(([missionId, value]) => `
            <article style="padding:0.75rem 0;border-top:1px solid #e2e8f0;">
                <strong>${escapeHtml(missionLabels[Number(missionId)] || `Argomento ${Number(missionId) + 1}`)}</strong>
                <p style="margin:0.35rem 0 0;white-space:pre-wrap;">${escapeHtml(value)}</p>
            </article>`).join('');
    const caseData = data.case && typeof data.case === 'object' ? data.case : {};
    const needs = Array.isArray(caseData.needs) ? caseData.needs : [];
    const roles = Array.isArray(caseData.roles) ? caseData.roles : [];
    const caseHtml = caseData.facts || caseData.needsResources || caseData.objective || needs.length || roles.length
        ? `<section style="margin-top:1rem;">
            <h4>Analisi del caso</h4>
            <p><strong>Dati individuati:</strong> ${escapeHtml(caseData.facts || '—')}</p>
            <p><strong>Dimensioni considerate:</strong> ${needs.length ? needs.map(escapeHtml).join(', ') : '—'}</p>
            <p><strong>Bisogni, risorse e ipotesi:</strong> ${escapeHtml(caseData.needsResources || '—')}</p>
            <p><strong>Informazioni mancanti:</strong> ${escapeHtml(caseData.missing || caseData.action || '—')}</p>
            <p><strong>Rete:</strong> ${roles.length ? roles.map(escapeHtml).join(', ') : '—'}</p>
            <p><strong>Motivazione della rete:</strong> ${escapeHtml(caseData.network || '—')}</p>
            <p><strong>Obiettivo e primo intervento:</strong> ${escapeHtml(caseData.objective || '—')}</p>
            <p><strong>Verifica:</strong> ${escapeHtml(caseData.evaluation || '—')}</p>
        </section>`
        : '';

    return `<div class="assessment-detail-grid" style="margin-bottom:1rem;">
            <div class="assessment-detail-item"><span>Avanzamento</span><strong>${progress}%</strong><p>${completed}/${total} argomenti</p></div>
            <div class="assessment-detail-item"><span>Accuratezza</span><strong>${accuracy}%</strong><p>${correct}/${answered} risposte corrette</p></div>
            <div class="assessment-detail-item"><span>Percorso</span><strong>${escapeHtml(meta.percorso || data.route || '—')}</strong></div>
            <div class="assessment-detail-item"><span>Ultimo argomento</span><strong>${escapeHtml(String(meta.missioneCorrente || (Number(data.current) + 1) || '—'))}</strong></div>
        </div>
        <h4>Risposte aperte</h4>
        ${openAnswers || legacyNotes || '<p class="muted">Nessuna risposta aperta salvata.</p>'}
        ${caseHtml}`;
}

function escapeHtml(str) {
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function ensureArray(value) {
    if (!value) return [];
    if (Array.isArray(value)) return value;
    if (typeof value === 'string') {
        try {
            const parsed = JSON.parse(value);
            return Array.isArray(parsed) ? parsed : [];
        } catch {
            return [];
        }
    }
    if (typeof value === 'object' && value !== null) {
        return Array.isArray(value) ? value : Object.values(value);
    }
    return [];
}

function normalizePath(path) {
    if (!path) return '';
    let clean = path.trim();
    clean = clean.replace(/^https?:\/\/[^/]+/i, '');
    if (!clean.startsWith('/')) {
        clean = `/${clean}`;
    }
    clean = clean.split(/[?#]/)[0];
    if (clean.length > 1 && clean.endsWith('/')) {
        clean = clean.slice(0, -1);
    }
    return clean.replace(/\/{2,}/g, '/');
}

function buildActivityLink(path, { superMode = false, classCode = '', studentCode = '' } = {}) {
    const resolvedPath = resolveActivityPath(path);
    if (!resolvedPath) return '#';
    const pathValue = resolvedPath;
    if (/^https?:\/\//i.test(pathValue)) {
        try {
            const url = new URL(pathValue);
            if (superMode) {
                url.searchParams.set('docente', '1');
                if (classCode) url.searchParams.set('doc_class', classCode);
                if (studentCode) url.searchParams.set('doc_student', studentCode);
            }
            return url.toString();
        } catch {
            return path;
        }
    }

    const normalized = pathValue.startsWith('/') ? pathValue : `/${pathValue}`;
    let href = '';
    const repoPath = BASE_PATHNAME && BASE_PATHNAME !== '/' ? BASE_PATHNAME : '';

    if (repoPath && normalized.startsWith(`${repoPath}/`)) {
        href = `${SITE_BASE}${normalized}`;
    } else if (repoPath && normalized === repoPath) {
        href = `${SITE_BASE}${repoPath}`;
    } else if (SITE_ROOT) {
        href = `${SITE_ROOT}${normalized}`;
    } else {
        const fallbackBase = window.location.pathname.replace(/\/[^\/]*$/, '') || '';
        href = `${fallbackBase}${normalized}`;
    }

    if (superMode) {
        const params = new URLSearchParams({ docente: '1' });
        if (classCode) params.set('doc_class', classCode);
        if (studentCode) params.set('doc_student', studentCode);
        href += (href.includes('?') ? '&' : '?') + params.toString();
    }
    return href;
}

function readSuperStore() {
    try {
        const raw = localStorage.getItem(SUPER_STORAGE_KEY);
        if (!raw) return {};
        const data = JSON.parse(raw) || {};
        const now = Date.now();
        let mutated = false;
        Object.keys(data).forEach(key => {
            const entry = data[key];
            if (entry.expires && entry.expires < now) {
                delete data[key];
                mutated = true;
            }
        });
        if (mutated) {
            localStorage.setItem(SUPER_STORAGE_KEY, JSON.stringify(data));
        }
        return data;
    } catch (error) {
        console.warn('Impossibile leggere le sessioni docente:', error);
        return {};
    }
}

function prepareSuperSession({ classCode, studentCode, pagePath }) {
    try {
        const resolved = resolveActivityPath(pagePath);
        const normalizedPath = normalizePath(resolved);
        if (!normalizedPath) {
            throw new Error('Percorso attività non valido.');
        }
        const store = readSuperStore();
        store[normalizedPath] = {
            classCode,
            studentCode,
            expires: Date.now() + SUPER_SESSION_DURATION
        };
        localStorage.setItem(SUPER_STORAGE_KEY, JSON.stringify(store));
        return true;
    } catch (error) {
        console.warn('Impossibile predisporre la modalità docente:', error);
        return false;
    }
}

function openActivityAsDocente(dataset = {}) {
    const classCode = (dataset.classCode || dataset.class || '').trim();
    const studentCode = (dataset.studentCode || '').trim();
    const rawPath = (dataset.pagePath || dataset.page || '').trim();
    const pagePath = resolveActivityPath(rawPath);
    if (!classCode || !studentCode || !pagePath) {
        alert('Seleziona una voce valida per aprire la modalità docente.');
        return;
    }
    prepareSuperSession({
        classCode,
        studentCode,
        pagePath
    });
    const link = buildActivityLink(pagePath, { superMode: true, classCode, studentCode });
    window.open(link, '_blank', 'noopener');
}


/* =====================================================================
   CORREZIONI DI VERIFICHE E COMPITI
   Accanto a ogni lavoro corretto o da correggere compare lo stato della correzione e il bottone
   che apre quell'elaborato in verifiche_correzione.html. Le pagine correggibili e le loro chiavi
   stanno in assets/verifiche-correzione.json; gli stati arrivano da verifiche_docente_elaborati.
   La correzione non crea una seconda copia del lavoro: è un livello separato, legato al salvataggio.
   ===================================================================== */
const STATI_CORREZIONE = { da_correggere: 'Da correggere', in_corso: 'Da completare',
    da_verificare: 'Completamento da verificare', bozza: 'In correzione', visibile: 'Corretto' };
let correzioniConfig = null;
let correzioniGiro = 0;

function percorsoCorrezione(path) {
    return normalizePath(path).replace(/^\/metodologieoperative(?=\/|$)/, '') || '/';
}

async function caricaConfigCorrezioni() {
    if (correzioniConfig) return correzioniConfig;
    const risposta = await fetch('assets/verifiche-correzione.json?v=20261123d', { cache: 'no-cache' });
    const verifiche = (await risposta.json()).verifiche || [];
    const mappa = new Map();
    verifiche.forEach(v => [v.pagina, ...(v.alias || [])].forEach(p => mappa.set(percorsoCorrezione(p), v)));
    correzioniConfig = mappa;
    return mappa;
}

async function aggiornaCorrezioni() {
    const giro = ++correzioniGiro;
    await Promise.resolve();
    const slots = [...document.querySelectorAll('[data-correzione-slot]')];
    if (!slots.length || !window.MODocente?.attivo?.()) return;
    let config;
    try { config = await caricaConfigCorrezioni(); } catch { return; }
    const perChiave = new Map();
    slots.forEach(slot => {
        const v = config.get(percorsoCorrezione(slot.dataset.correzionePath));
        if (v) perChiave.set(v.chiave, v);
    });
    const stati = new Map();
    await Promise.all([...perChiave.keys()].map(async chiave => {
        if (dashboardState.riepilogoDisponibile) return;
        try {
            const righe = await window.MODocente.chiama('verifiche_docente_elaborati', { p_chiave: chiave }) || [];
            righe.forEach(r => stati.set(String(r.id), r));
        } catch { }
    }));
    if (giro !== correzioniGiro) return;
    document.querySelectorAll('[data-correzione-slot]').forEach(slot => {
        const v = config.get(percorsoCorrezione(slot.dataset.correzionePath));
        const record = dashboardState.progressIndex.get(slot.dataset.correzioneSlot);
        const esito = record?.valutazione?.stato;
        const riga = esito ? { stato: esito === 'pubblicata' ? 'visibile' : esito,
            class_code: record.original_class, student_code: record.student_code } : stati.get(slot.dataset.correzioneSlot);
        const stato = riga && riga.stato;
        if (!v || !stato || stato === 'senza_valutazione') { slot.innerHTML = ''; return; }
        // La correzione si fa nella pagina dell'attività, con le risposte dell'alunno (assets/correzione-in-pagina.js).
        const href = `${v.pagina}?docente=1&doc_class=${encodeURIComponent(riga.class_code)}&doc_student=${encodeURIComponent(riga.student_code)}&correzione=${encodeURIComponent(slot.dataset.correzioneSlot)}`;
        const azione = stato === 'da_correggere' ? 'Correggi' : stato === 'in_corso' || stato === 'da_verificare' ? 'Dai un riscontro' : 'Apri la correzione';
        slot.innerHTML = `<a class="docente-button${stato === 'da_correggere' ? ' docente-primary' : ''}" href="${href}">${azione}</a>
            ${slot.hasAttribute('data-in-coda') ? '' : `<span class="docente-correzione-stato" data-stato="${escapeHtml(stato)}">${escapeHtml(STATI_CORREZIONE[stato] || stato)}</span>`}`;
    });
}
