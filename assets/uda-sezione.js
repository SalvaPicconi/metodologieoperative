// Presenta i percorsi pubblici e i materiali. Le UDA complete si leggono nell'Area docente.
(function () {
    const contenitore = document.getElementById('uda-sezione');
    if (!contenitore) {
        return;
    }
    const sezione = contenitore.dataset.sezione;

    const esc = (testo) => String(testo ?? '').replace(/[&<>"']/g, (c) => (
        { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
    ));
    const slug = (valore) => String(valore).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
        .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

    function scheda(modulo) {
        const chiave = `${slug(modulo.anno)}-uda-${modulo.n}`;
        // Cataloghi di attività: i contenuti curricolari restano nei Programmi,
        // il primo materiale HTML è l'ingresso al percorso per gli studenti.
        if (contenitore.dataset.attivita === 'true') {
            const pagina = (modulo.materiali || []).find(m => /\.html(?:[?#]|$)/i.test(m.file));
            return `<article class="civica-card">
              <p class="civica-eyebrow">UDA ${esc(modulo.n)}</p>
              <h4>${esc(modulo.titolo)}</h4><p>${esc(modulo.sintesi)}</p>
              <div class="civica-azioni">
                ${pagina ? `<a class="civica-button" href="${esc(pagina.file)}">Apri il percorso →</a>` : ''}
                <a href="programmi.html?uda=${encodeURIComponent(chiave)}">Scheda per il docente</a>
              </div></article>`;
        }
        const materiali = (modulo.materiali || []).map((m) => `<li><a href="${esc(m.file)}">${esc(m.titolo)}</a></li>`).join('');
        return `
        <details class="uda-sezione-scheda">
          <summary>
            <span class="uda-sezione-titolo">${esc(modulo.titolo)}</span>
            <span class="uda-sezione-meta">UDA ${esc(modulo.n)}</span>
          </summary>
          <div class="uda-sezione-corpo">
            <p>${esc(modulo.sintesi)}</p>
            ${materiali ? `<ul>${materiali}</ul>` : ''}
            <p><a class="uda-sezione-link" href="programmi.html?uda=${encodeURIComponent(chiave)}">Scheda per il docente →</a></p>
          </div>
        </details>`;
    }

    fetch('programmi-percorsi.json', { cache: 'no-cache' })
        .then((risposta) => {
            if (!risposta.ok) {
                throw new Error(`HTTP ${risposta.status}`);
            }
            return risposta.json();
        })
        .then((dati) => {
            const sue = dati.moduli.filter((m) => m.sezione === sezione);
            if (!sue.length) {
                contenitore.hidden = true;
                return;
            }
            const perAnno = dati.meta.anni.map((anno) => {
                const delAnno = sue.filter((m) => m.anno === anno).sort((a, b) => a.n - b.n);
                if (!delAnno.length) {
                    return '';
                }
                const h = contenitore.dataset.attivita === 'true' ? 'h3' : 'h4';
                return `<${h} class="uda-sezione-anno">${esc(anno)}</${h}>${delAnno.map(scheda).join('')}`;
            }).join('');
            const h = contenitore.dataset.attivita === 'true' ? 'h2' : 'h3';
            contenitore.innerHTML = `
              <${h} class="uda-sezione-testata">${esc(contenitore.dataset.titolo || 'Unità di apprendimento')}</${h}>
              <p class="uda-sezione-intro">${esc(contenitore.dataset.intro || '')}
                 <a href="programmi.html?sezione=${encodeURIComponent(sezione)}">Programma riservato al docente</a>.</p>
              ${perAnno}`;
        })
        .catch((errore) => {
            console.error('Impossibile caricare le UDA della sezione:', errore);
            if (contenitore.dataset.attivita === 'true') {
                // Mantiene raggiungibile il materiale anche se il catalogo non si carica.
                contenitore.innerHTML = '<p>Il catalogo non è disponibile. Ricarica la pagina oppure <a href="materiali/educazione-civica/dall-informazione-alla-partecipazione.html">apri Dall’informazione alla partecipazione · terzo anno</a>.</p>';
            } else {
                contenitore.hidden = true;
            }
        });
})();
