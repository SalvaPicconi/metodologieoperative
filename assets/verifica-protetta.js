/*
 * Verifiche protette da password (24/12/2026).
 *
 * Il testo della prova è cifrato nella pagina (#mo-prova-cifrata). La chiave la consegna il database con
 * verifica_apri (supabase/migrations/20261224150000_verifiche_protette.sql) a chi scrive la password decisa
 * dal docente, al docente con la sessione aperta e all'alunno che rivede una prova già corretta.
 * Salvataggio e correzione (template #mo-prova-script) partono solo dopo, quando i campi esistono.
 * La pagina riceve l'evento «mo:prova-aperta» appena il testo è al suo posto.
 */
(function () {
    'use strict';
    const API = (function () {
        try {
            const host = window.location.hostname, locale = window.localStorage.getItem('mo:api-locale');
            if ((host === 'localhost' || host === '127.0.0.1') && locale
                && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(locale)) return locale;
        } catch { }
        return 'https://ruplzgcnheddmqqdephp.supabase.co';
    })();
    const ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJ1cGx6Z2NuaGVkZG1xcWRlcGhwIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjAxMTYyMjksImV4cCI6MjA3NTY5MjIyOX0.tOLIkgi5yTt61_0rMlXUqxnbil4DLD7kBaqZBVAv1CI';
    const MESSAGGI = {
        errata: 'Password non corretta.',
        password: 'Scrivi la password data dal docente.',
        chiusa: 'La verifica è chiusa: la apre il docente quando comincia la prova.',
        troppi_tentativi: 'Troppi tentativi sbagliati da questa rete: riprova tra 15 minuti.',
        non_trovata: 'Verifica non disponibile: avvisa il docente.',
        rete: 'Non riesco a collegarmi: controlla la rete e riprova.',
        testo: 'Non riesco ad aprire la prova: ricarica la pagina o avvisa il docente.'
    };
    let percorso = window.location.pathname;
    try { percorso = decodeURIComponent(percorso); } catch { }
    percorso = percorso.replace(/^\/metodologieoperative(?=\/)/, '');
    const RICORDA = 'mo:prova-chiave:' + percorso;

    const leggi = (deposito, nome) => { try { return window[deposito].getItem(nome); } catch { return null; } };
    const json = testo => { try { return JSON.parse(testo || 'null'); } catch { return null; } };

    async function chiedi(password) {
        const docente = json(leggi('localStorage', 'mo:docente-token'));
        const alunno = json(leggi('sessionStorage', 'mo:alunno-sessione'))
            || json(leggi('localStorage', 'mo:alunno-sessione-copia'))?.sessione;
        const res = await fetch(`${API}/rest/v1/rpc/verifica_apri`, {
            method: 'POST', cache: 'no-store', credentials: 'omit',
            headers: { apikey: ANON_KEY, Authorization: `Bearer ${ANON_KEY}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({
                p_page_path: percorso, p_password: password || null, p_docente: docente?.token || null,
                p_alunno: alunno?.token || null,
                p_codice: leggi('localStorage', 'mo:code') || leggi('sessionStorage', 'mo:code')
            })
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return (await res.json())[0] || { esito: 'non_trovata' };
    }

    async function decifra(chiave) {
        const dati = Uint8Array.from(atob(document.getElementById('mo-prova-cifrata').textContent.trim()), c => c.charCodeAt(0));
        const k = await crypto.subtle.importKey('raw', Uint8Array.from(chiave.match(/../g), h => parseInt(h, 16)),
            'AES-GCM', false, ['decrypt']);
        return new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: dati.slice(0, 12) }, k, dati.slice(12)));
    }

    let aperta = false;
    async function apri(chiave) {
        const testo = await decifra(chiave);
        if (aperta) return;
        aperta = true;
        try { window.sessionStorage.setItem(RICORDA, chiave); } catch { }
        document.querySelector('[data-prova-testo]').innerHTML = testo;
        document.querySelector('[data-prova-blocco]').style.display = 'none';
        window.dispatchEvent(new CustomEvent('mo:prova-aperta'));
        // progress-global si avvia al caricamento della pagina, ormai passato: usa il suo avvio all'apertura di un pannello.
        const avvio = document.createElement('details');
        avvio.id = 'mo-prova-avvio';
        avvio.hidden = true;
        document.body.append(avvio);
        window.MO_PROGRESS_CONFIG = { ...window.MO_PROGRESS_CONFIG, avviaAllApertura: '#mo-prova-avvio' };
        const modelli = document.getElementById('mo-prova-script').content.querySelectorAll('script');
        modelli.forEach((modello, i) => {
            const s = document.createElement('script');
            for (const a of modello.attributes) s.setAttribute(a.name, a.value);
            s.async = false;
            if (i === modelli.length - 1) s.addEventListener('load', () => { avvio.open = true; });
            document.body.append(s);
        });
    }

    const form = document.querySelector('[data-prova-form]');
    const campo = form.querySelector('input');
    const pulsante = form.querySelector('button');
    const stato = form.querySelector('[role="alert"]');
    function avvisa(esito) {
        stato.textContent = MESSAGGI[esito] || MESSAGGI.rete;
        stato.style.display = 'block';
    }

    form.addEventListener('submit', async evento => {
        evento.preventDefault();
        if (pulsante.disabled) return;
        pulsante.disabled = true;
        stato.style.display = 'none';
        let risposta = null;
        try { risposta = await chiedi(campo.value); } catch { avvisa('rete'); }
        try {
            if (risposta?.esito === 'ok') await apri(risposta.chiave);
            else if (risposta) { avvisa(risposta.esito); campo.value = ''; campo.focus(); }
        } catch { avvisa('testo'); }
        pulsante.disabled = false;
    });

    (async function () {
        // Stessa scheda già sbloccata: si riapre senza richiedere la password, come prima.
        const ricordata = leggi('sessionStorage', RICORDA);
        if (/^[0-9a-f]{64}$/.test(ricordata || '')) {
            try { await apri(ricordata); return; } catch { try { window.sessionStorage.removeItem(RICORDA); } catch { } }
        }
        try {
            const r = await chiedi(null);
            if (r.esito === 'ok') await apri(r.chiave);
            else if (r.esito === 'chiusa') avvisa('chiusa');
        } catch { /* la password si può comunque provare a mano */ }
    })();
})();
