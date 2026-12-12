(function () {
    const mesi = ['settembre', 'ottobre', 'novembre', 'dicembre', 'gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno'];

    function intervallo(periodo) {
        const testo = String(periodo || '').trim().toLowerCase();
        if (/^(trasversale all['’]anno|intero anno scolastico)$/.test(testo)) return [0, mesi.length - 1];

        const indici = (testo.match(/\p{L}+/gu) || []).map((parola) => mesi.indexOf(parola)).filter((indice) => indice >= 0);
        if (!indici.length || indici.length > 2 || indici[0] > indici.at(-1)) return null;
        return [indici[0], indici.at(-1)];
    }

    function vuoto(mesiVuoti) {
        return mesiVuoti > 0 ? `<td colspan="${mesiVuoti}" class="cronoprogramma-vuoto"></td>` : '';
    }

    function riga(modulo, periodo) {
        const dipartimento = modulo.origine === 'D';
        const fonte = dipartimento ? modulo.dipartimento?.categoria || 'Dipartimento' : 'Metodologie Operative';
        const numero = modulo.alternativoA !== undefined ? `${modulo.alternativoA}B`
            : haPercorsoAlternativo(modulo) ? `${modulo.n}A` : `${modulo.n}${modulo.suffisso || ''}`;

        let celle = `<td colspan="${mesi.length}" class="cronoprogramma-da-collocare">Periodo da collocare</td>`;
        if (periodo) {
            const [inizio, fine] = periodo;
            const ampiezza = fine - inizio + 1;
            celle = `${vuoto(inizio)}<td colspan="${ampiezza}" class="cronoprogramma-attiva">
                <span class="cronoprogramma-barra ${dipartimento ? 'cronoprogramma-dipartimento' : 'cronoprogramma-materia'}" aria-hidden="true"></span>
                <span class="sr-only">${escapeHtml(modulo.periodo)}</span>
              </td>${vuoto(mesi.length - fine - 1)}`;
        }

        return `<tr>
          <th scope="row">
            <a href="programmi.html?anno=${encodeURIComponent(modulo.anno)}&amp;uda=${encodeURIComponent(chiaveModulo(modulo))}">
              UDA ${escapeHtml(numero)} · ${escapeHtml(modulo.titolo)}</a>
            <span class="cronoprogramma-meta">${escapeHtml(fonte)} · ${escapeHtml(modulo.periodo || 'Periodo da collocare')}</span>
          </th>${celle}
        </tr>`;
    }

    function disegna(moduli, anni) {
        const tabelle = anni.map((anno) => {
            const righe = moduli.filter((modulo) => modulo.anno === anno).map((modulo) => ({ modulo, periodo: intervallo(modulo.periodo) }));
            if (!righe.length) return '';
            righe.sort((a, b) => (a.periodo?.[0] ?? mesi.length) - (b.periodo?.[0] ?? mesi.length)
                || a.modulo.n - b.modulo.n || Number(Boolean(a.modulo.alternativoA)) - Number(Boolean(b.modulo.alternativoA)));

            return `<section class="prog-gruppo" aria-labelledby="cronoprogramma-${slug(anno)}">
              <h3 class="prog-gruppo-titolo" id="cronoprogramma-${slug(anno)}">${escapeHtml(anno)}</h3>
              <div class="cronoprogramma-scroll" role="region" tabindex="0" aria-label="Cronoprogramma, ${escapeHtml(anno)}">
                <table class="cronoprogramma-griglia">
                  <colgroup><col class="cronoprogramma-col-uda"><col span="${mesi.length}"></colgroup>
                  <thead><tr><th scope="col">UDA e periodo</th>${mesi.map((mese) => `<th scope="col" abbr="${mese}">${mese.slice(0, 3)}</th>`).join('')}</tr></thead>
                  <tbody>${righe.map(({ modulo, periodo }) => riga(modulo, periodo)).join('')}</tbody>
                </table>
              </div>
            </section>`;
        }).join('');

        if (!tabelle) return '';
        return `<div class="cronoprogramma">
          <h2>Cronoprogramma · a.s. 2026/27</h2>
          <p>Da settembre a giugno. In terza le UDA 5A e 5B sono alternative.</p>
          <ul class="cronoprogramma-legenda" aria-label="Legenda">
            <li><span class="cronoprogramma-barra cronoprogramma-materia" aria-hidden="true"></span> Metodologie Operative</li>
            <li><span class="cronoprogramma-barra cronoprogramma-dipartimento" aria-hidden="true"></span> Dipartimento SSAS</li>
          </ul>${tabelle}
        </div>`;
    }

    window.MOCronoprogramma = { disegna };
})();
