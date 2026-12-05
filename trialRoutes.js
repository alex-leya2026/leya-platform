const fs = require('fs');
const vault = require('../LEYA-VAULT/vaultManager');

const PLANURI_LEYA = {
    START: {
        numePlan: 'START (29€/lună)',
        pretLunar: 29,
        areTrial15Zile: true,
        limite: { maxClienti: 15, maxOferte: 15, maxDomenii: 1, conturiEchipa: false, prioritate: 'NORMAL' }
    },
    STANDARD: {
        numePlan: 'STANDARD (59€/lună)',
        pretLunar: 59,
        areTrial15Zile: false,
        limite: { maxClienti: 999999, maxOferte: 999999, maxDomenii: 3, conturiEchipa: false, prioritate: 'PRIORITAR' }
    },
    PRO: {
        numePlan: 'PRO (99€/lună)',
        pretLunar: 99,
        areTrial15Zile: false,
        limite: { maxClienti: 999999, maxOferte: 999999, maxDomenii: 5, conturiEchipa: true, prioritate: 'MAXIMA_24_7' }
    }
};

function dataPesteZile(zile) {
    const d = new Date();
    d.setDate(d.getDate() + zile);
    return d.toISOString().split('T')[0];
}

function calculeazaZileRamase(dataExpirare) {
    if (!dataExpirare) return 0;
    const azi = new Date();
    azi.setHours(0, 0, 0, 0);
    const exp = new Date(dataExpirare);
    exp.setHours(0, 0, 0, 0);
    return Math.ceil((exp - azi) / (1000 * 60 * 60 * 24));
}

function ataseazaRuteTrial(app, deps) {
    const {
        incarcaUtilizatori,
        incarcaTarife,
        FISIER_UTILIZATORI,
        FISIER_TARIFE,
        SABLON_DOMENII
    } = deps;

    app.post('/api/trial/inregistrare-firma', (req, res) => {
    try {
      const fsTrial = require('fs');
      const pathTrial = require('path');
      const fisierFirmeTrial = pathTrial.join(process.cwd(), 'firme-leya.json');
      let listaFirmeTrial = [];
      if (fsTrial.existsSync(fisierFirmeTrial)) {
        listaFirmeTrial = JSON.parse(fsTrial.readFileSync(fisierFirmeTrial, 'utf8'));
      }
      const emailCurat = String(req.body.email || req.body.emailFirma || req.body.user || '').trim().toLowerCase();
      const parolaCurata = String(req.body.parola || req.body.parolaFirma || req.body.password || '').trim(); if (emailCurat && parolaCurata) {
        listaFirmeTrial = listaFirmeTrial.filter(f => String(f.email || '').toLowerCase() !== emailCurat);
        listaFirmeTrial.push({
          nume: String(req.body.nume || req.body.numeFirma || 'Firma Noua').trim(),
          email: emailCurat,
          parola: parolaCurata,
          telefon: String(req.body.telefon || '').trim(),
          cui: String(req.body.cui || '').trim(),
          domeniu: String(req.body.domeniu || 'CONSTRUCTII').trim(),
          plan: 'START (29 EUR/luna - 15 zile gratuite)',
          dataInregistrare: new Date().toISOString(),
          dataExpirare: new Date(Date.now() + 15 * 24 * 60 * 60 * 1000).toISOString()
        });
        fsTrial.writeFileSync(fisierFirmeTrial, JSON.stringify(listaFirmeTrial, null, 2), 'utf8');
      }
    } catch (e) {}
        const nume = (req.body.nume || '').trim();
        const email = (req.body.email || '').trim().toLowerCase();
        const parola = (req.body.parola || '').trim();
        const telefon = (req.body.telefon || '-').trim();
        const domeniu = (req.body.domeniu || 'CONSTRUCTII').trim().toUpperCase();
        const contractTrialAcceptat = Boolean(req.body.contractTrialAcceptat);

        if (!nume || !email || !parola) {
            return res.status(400).json({ succes: false, mesaj: 'Completeaza numele firmei, emailul (user) si parola!' });
        }
        if (parola.length < 6) {
            return res.status(400).json({ succes: false, mesaj: 'Parola trebuie sa aiba minim 6 caractere.' });
        }
        if (!contractTrialAcceptat) {
            return res.status(400).json({ succes: false, mesaj: 'Trebuie sa accepti Contractul de testare gratuita (15 zile) inainte de activare.' });
        }

        const utilizatori = incarcaUtilizatori();
        if (utilizatori.find(u => u.email.toLowerCase() === email)) {
            return res.status(400).json({ succes: false, mesaj: 'Exista deja un cont cu acest email! Foloseste autentificarea.' });
        }

        const domeniuValid = SABLON_DOMENII[domeniu] ? domeniu : 'CONSTRUCTII';
        const dataExpirare = dataPesteZile(15);

        const firmaNoua = {
            nume,
            email,
            parola,
            telefon,
            rol: 'FIRMA',
            domeniu: domeniuValid,
            domeniiActive: [domeniuValid],
            firmaEmail: email,
            plan: 'START - Trial 15 zile (29€/lună după trial)',
            statusAbonament: 'TRIAL_ACTIV',
            esteInTrial: true,
            limite: PLANURI_LEYA.START.limite,
            dataCreare: new Date().toISOString().split('T')[0],
            dataExpirare
        };

        utilizatori.push(firmaNoua);
        fs.writeFileSync(FISIER_UTILIZATORI, JSON.stringify(utilizatori, null, 2), 'utf8');
        vault.sincronizeazaCont(firmaNoua);

        const tarife = incarcaTarife();
        tarife[email] = JSON.parse(JSON.stringify(SABLON_DOMENII[domeniuValid]));
        fs.writeFileSync(FISIER_TARIFE, JSON.stringify(tarife, null, 2), 'utf8');

        return res.json({
            succes: true,
            mesaj: 'Contul pentru ' + nume + ' a fost creat! Ai 15 zile gratuite pe planul START (pana la ' + dataExpirare + ').',
            cont: {
                email: firmaNoua.email,
                nume: firmaNoua.nume,
                domeniu: firmaNoua.domeniu,
                plan: firmaNoua.plan,
                dataExpirare: firmaNoua.dataExpirare,
                zileRamase: 15
            }
        });
    });

    app.post('/api/trial/status-cont', (req, res) => {
    try {
      const fsTrial = require('fs');
      const pathTrial = require('path');
      const fisierFirmeTrial = pathTrial.join(process.cwd(), 'firme-leya.json');
      let listaFirmeTrial = [];
      if (fsTrial.existsSync(fisierFirmeTrial)) {
        listaFirmeTrial = JSON.parse(fsTrial.readFileSync(fisierFirmeTrial, 'utf8'));
      }
      const emailCurat = String(req.body.email || req.body.emailFirma || req.body.user || '').trim().toLowerCase();
      const parolaCurata = String(req.body.parola || req.body.parolaFirma || req.body.password || '').trim(); if (emailCurat && parolaCurata) {
        listaFirmeTrial = listaFirmeTrial.filter(f => String(f.email || '').toLowerCase() !== emailCurat);
        listaFirmeTrial.push({
          nume: String(req.body.nume || req.body.numeFirma || 'Firma Noua').trim(),
          email: emailCurat,
          parola: parolaCurata,
          telefon: String(req.body.telefon || '').trim(),
          cui: String(req.body.cui || '').trim(),
          domeniu: String(req.body.domeniu || 'CONSTRUCTII').trim(),
          plan: 'START (29 EUR/luna - 15 zile gratuite)',
          dataInregistrare: new Date().toISOString(),
          dataExpirare: new Date(Date.now() + 15 * 24 * 60 * 60 * 1000).toISOString()
        });
        fsTrial.writeFileSync(fisierFirmeTrial, JSON.stringify(listaFirmeTrial, null, 2), 'utf8');
      }
    } catch (e) {}
        const email = (req.body.email || '').trim().toLowerCase();
        const parola = (req.body.parola || '').trim();

        const utilizatori = incarcaUtilizatori();
        const firma = utilizatori.find(u => u.email.toLowerCase() === email && u.parola === parola);

        if (!firma) {
            return res.status(401).json({ succes: false, mesaj: 'User sau parola incorecta!' });
        }

        if (firma.rol !== 'FIRMA') {
            return res.json({ succes: true, rol: firma.rol, statusAbonament: 'ACTIV', accesPermis: true });
        }

        const zileRamase = calculeazaZileRamase(firma.dataExpirare);
        const expirat = zileRamase < 0;

        return res.json({
            succes: true,
            rol: firma.rol,
            nume: firma.nume,
            email: firma.email,
            domeniu: firma.domeniu,
            domeniiActive: firma.domeniiActive || [firma.domeniu],
            plan: firma.plan,
            dataExpirare: firma.dataExpirare,
            zileRamase: expirat ? 0 : zileRamase,
            statusAbonament: expirat ? 'SUSPENDAT_EXPIRAT' : (firma.esteInTrial ? 'TRIAL_ACTIV' : 'ABONAMENT_ACTIV'),
            functiiPlatiteActive: !expirat,
            mesaj: expirat
                ? 'Perioada gratuita de 15 zile a expirat. Contul si datele tale au ramas intacte! Alege un abonament (START, STANDARD sau PRO) pentru reactivare.'
                : 'Cont activ (' + zileRamase + ' zile ramase).',
            planuriDisponibile: PLANURI_LEYA
        });
    });

    app.post('/api/trial/activare-abonament', (req, res) => {
    try {
      const fsTrial = require('fs');
      const pathTrial = require('path');
      const fisierFirmeTrial = pathTrial.join(process.cwd(), 'firme-leya.json');
      let listaFirmeTrial = [];
      if (fsTrial.existsSync(fisierFirmeTrial)) {
        listaFirmeTrial = JSON.parse(fsTrial.readFileSync(fisierFirmeTrial, 'utf8'));
      }
      const emailCurat = String(req.body.email || req.body.emailFirma || req.body.user || '').trim().toLowerCase();
      const parolaCurata = String(req.body.parola || req.body.parolaFirma || req.body.password || '').trim(); if (emailCurat && parolaCurata) {
        listaFirmeTrial = listaFirmeTrial.filter(f => String(f.email || '').toLowerCase() !== emailCurat);
        listaFirmeTrial.push({
          nume: String(req.body.nume || req.body.numeFirma || 'Firma Noua').trim(),
          email: emailCurat,
          parola: parolaCurata,
          telefon: String(req.body.telefon || '').trim(),
          cui: String(req.body.cui || '').trim(),
          domeniu: String(req.body.domeniu || 'CONSTRUCTII').trim(),
          plan: 'START (29 EUR/luna - 15 zile gratuite)',
          dataInregistrare: new Date().toISOString(),
          dataExpirare: new Date(Date.now() + 15 * 24 * 60 * 60 * 1000).toISOString()
        });
        fsTrial.writeFileSync(fisierFirmeTrial, JSON.stringify(listaFirmeTrial, null, 2), 'utf8');
      }
    } catch (e) {}
        const email = (req.body.email || '').trim().toLowerCase();
        const parola = (req.body.parola || '').trim();
        const codPlan = (req.body.codPlan || '').trim().toUpperCase();
        const contractAbonamentAcceptat = Boolean(req.body.contractAbonamentAcceptat);

        if (!PLANURI_LEYA[codPlan]) {
            return res.status(400).json({ succes: false, mesaj: 'Plan invalid! Alege START, STANDARD sau PRO.' });
        }
        if (!contractAbonamentAcceptat) {
            return res.status(400).json({ succes: false, mesaj: 'Trebuie sa accepti Contractul de abonament inainte de activare.' });
        }

        const utilizatori = incarcaUtilizatori();
        const firma = utilizatori.find(u => u.email.toLowerCase() === email && u.parola === parola && u.rol === 'FIRMA');

        if (!firma) {
            return res.status(401).json({ succes: false, mesaj: 'Date de autentificare invalide!' });
        }

        const detaliiPlan = PLANURI_LEYA[codPlan];
        const toateDomeniile = Object.keys(SABLON_DOMENII);
        let domeniiActive = [firma.domeniu];

        if (codPlan === 'PRO') {
            domeniiActive = toateDomeniile;
        } else if (codPlan === 'STANDARD') {
            domeniiActive = [firma.domeniu, ...toateDomeniile.filter(d => d !== firma.domeniu)].slice(0, 3);
        }

        firma.plan = detaliiPlan.numePlan;
        firma.limite = detaliiPlan.limite;
        firma.domeniiActive = domeniiActive;
        firma.esteInTrial = false;
        firma.statusAbonament = 'ABONAMENT_ACTIV';
        firma.dataExpirare = dataPesteZile(30);

        fs.writeFileSync(FISIER_UTILIZATORI, JSON.stringify(utilizatori, null, 2), 'utf8');
        vault.sincronizeazaCont(firma);

        return res.json({
            succes: true,
            mesaj: 'Abonamentul ' + detaliiPlan.numePlan + ' a fost activat pe acelasi cont (' + firma.email + ') pana la ' + firma.dataExpirare + '!',
            cont: {
                email: firma.email,
                nume: firma.nume,
                plan: firma.plan,
                domeniiActive: firma.domeniiActive,
                dataExpirare: firma.dataExpirare,
                zileRamase: 30
            }
        });
    });
}

module.exports = {
    PLANURI_LEYA,
    ataseazaRuteTrial
};




