(function () {
    let richiesta;

    function carica() {
        if (!richiesta) {
            richiesta = window.MODocente.chiama('docente_programmi_ssas').then((dati) => {
                if (!Array.isArray(dati?.moduli)) throw new Error('Il programma non è disponibile.');
                return dati;
            }).catch((errore) => {
                richiesta = null;
                throw errore;
            });
        }
        return richiesta;
    }

    window.MOProgrammiDocente = { carica };

    document.addEventListener('DOMContentLoaded', () => {
        const accesso = document.getElementById('programmi-docente-accesso');
        const contenuto = document.getElementById('programmi-docente-contenuto');
        if (!accesso || !contenuto || window.MOProgrammiCarola?.privato) return;

        const form = accesso.querySelector('form');
        const password = form.querySelector('input');
        const invia = form.querySelector('button');
        const messaggio = accesso.querySelector('[role="status"]');

        async function sblocca() {
            await carica();
            accesso.hidden = true;
            contenuto.hidden = false;
            document.querySelector('.prog-skip')?.setAttribute('href', '#programmi-docente-contenuto');
            document.dispatchEvent(new CustomEvent('mo:programmi-docente-sbloccati'));
        }

        function erroreAccesso(errore) {
            messaggio.textContent = window.MODocente.messaggioErrore(errore);
        }

        form.addEventListener('submit', async (evento) => {
            evento.preventDefault();
            invia.disabled = true;
            try {
                await window.MODocente.accedi(password.value);
                await sblocca();
            } catch (errore) {
                erroreAccesso(errore);
            } finally {
                form.reset();
                invia.disabled = false;
            }
        });

        contenuto.querySelector('[data-programmi-docente-esci]')?.addEventListener('click', () => {
            window.MODocente.esci();
            window.location.reload();
        });

        const verificaSessione = () => {
            if (!contenuto.hidden && !window.MODocente.attivo()) window.location.reload();
        };
        window.addEventListener('pageshow', verificaSessione);
        window.addEventListener('storage', verificaSessione);
        document.addEventListener('visibilitychange', verificaSessione);

        if (window.MODocente.attivo()) {
            invia.disabled = true;
            sblocca().catch(erroreAccesso).finally(() => { invia.disabled = false; });
        }
    });
})();
