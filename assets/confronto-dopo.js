// «Confronta dopo aver risposto»: l'esempio si apre quando nell'attività c'è almeno una risposta scritta.
// Dove non ci sono caselle (si lavora su un foglio) si apre con un secondo tocco. Docente e correzione: sempre aperto.
(() => {
  const parametri = new URLSearchParams(location.search);
  if (parametri.has('docente') || parametri.has('correzione')) return;
  const MINIMO = 15;
  document.querySelectorAll('details.approfondimento > summary').forEach(titolo => {
    if (!titolo.textContent.trim().startsWith('Confronta dopo')) return;
    const riquadro = titolo.parentElement;
    const attivita = riquadro.closest('.attivita, .es');
    let caselle = attivita ? Array.from(attivita.querySelectorAll('textarea')) : [];
    // Il confronto può stare in un riquadro a parte: allora valgono le risposte della stessa tappa.
    if (attivita && !caselle.length) caselle = Array.from(attivita.closest('.modulo-tappa')?.querySelectorAll('textarea') ?? []);
    const avviso = document.createElement('p');
    avviso.className = 'avviso-confronto';
    avviso.setAttribute('role', 'status');
    riquadro.after(avviso);
    let avvisato = false;
    titolo.addEventListener('click', evento => {
      if (riquadro.open) return;
      const pronto = caselle.length ? caselle.some(c => c.value.trim().length >= MINIMO) : avvisato;
      if (pronto) { avviso.textContent = ''; return; }
      evento.preventDefault();
      avvisato = true;
      avviso.textContent = caselle.length
        ? 'Prima scrivi la tua risposta, anche provvisoria. Poi potrai confrontarla.'
        : 'Hai già scritto la tua soluzione sul foglio? Allora tocca di nuovo per aprire.';
    });
  });
})();
