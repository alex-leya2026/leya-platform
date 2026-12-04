const fs = require('fs');
const path = require('path');

const BAZA_DATE_SEC = fs.existsSync('/app/data') ? '/app/data/LEYA-SECURITY' : __dirname;
if (!fs.existsSync(BAZA_DATE_SEC)) {
    fs.mkdirSync(BAZA_DATE_SEC, { recursive: true });
}

const FISIER_JURNAL = path.join(BAZA_DATE_SEC, 'jurnal-securitate.json');
const FISIER_GDPR = path.join(BAZA_DATE_SEC, 'acorduri-gdpr.json');
const FOLDER_BACKUP = path.join(BAZA_DATE_SEC, 'backup-automat');

if (!fs.existsSync(FOLDER_BACKUP)) {
    fs.mkdirSync(FOLDER_BACKUP, { recursive: true });
}

const incercariLogin = {};

function scrieJurnalSecuritate(tipEveniment, detalii, ip) {
    let lista = [];
    if (fs.existsSync(FISIER_JURNAL)) {
        try {
            lista = JSON.parse(fs.readFileSync(FISIER_JURNAL, 'utf8'));
        } catch (e) {
            lista = [];
        }
    }

    lista.push({
        data: new Date().toISOString(),
        tip: tipEveniment,
        detalii: detalii || '-',
        ip: ip || 'necunoscut'
    });

    if (lista.length > 500) {
        lista = lista.slice(lista.length - 500);
    }

    fs.writeFileSync(FISIER_JURNAL, JSON.stringify(lista, null, 2), 'utf8');
}

function executaBackupFisiere(listaCaiFisiere) {
    const azi = new Date().toISOString().split('T')[0];
    listaCaiFisiere.forEach(function (cale) {
        if (fs.existsSync(cale)) {
            const numeFisier = path.basename(cale);
            const destinatie = path.join(FOLDER_BACKUP, azi + '_' + numeFisier);
            if (!fs.existsSync(destinatie)) {
                fs.copyFileSync(cale, destinatie);
            }
        }
    });
}

function protectieAccesFisiere(req, res, next) {
    const cale = req.path.toLowerCase();
    const blocate = [
        'leya-vault',
        'leya-security',
        'leya-trial',
        'leya-contracts',
        'registru-parole',
        'cheie-master'
    ];

    const esteBlocat = blocate.some(function (termen) {
        return cale.indexOf(termen) !== -1;
    });

    if (esteBlocat || /\.txt$|\.key$/i.test(cale)) {
        const ip = req.headers['x-forwarded-for'] || req.socket.remoteAddress || 'necunoscut';
        scrieJurnalSecuritate('ACCES_BLOCAT', 'Incercare acces direct la: ' + req.path, ip);
        return res.status(403).send('Acces interzis!');
    }

    return next();
}

function limitareIncercariAuth(req, res, next) {
    const ip = req.headers['x-forwarded-for'] || req.socket.remoteAddress || 'local';
    const acum = Date.now();
    const fereastraMs = 15 * 60 * 1000;

    if (!incercariLogin[ip] || (acum - incercariLogin[ip].primul) > fereastraMs) {
        incercariLogin[ip] = { numar: 1, primul: acum };
        return next();
    }

    incercariLogin[ip].numar += 1;
    if (incercariLogin[ip].numar > 15) {
        scrieJurnalSecuritate('BLOCARE_BRUTE_FORCE', 'Prea multe incercari de autentificare', ip);
        return res.status(429).json({
            succes: false,
            mesaj: 'Prea multe incercari. Asteapta 15 minute si incearca din nou.'
        });
    }

    return next();
}

function ataseazaSecuritate(app, fisiereDeSalvat) {
    app.use(protectieAccesFisiere);
    app.use('/api/auth/login', limitareIncercariAuth);
    app.use('/api/vault', limitareIncercariAuth);

    if (Array.isArray(fisiereDeSalvat)) {
        executaBackupFisiere(fisiereDeSalvat);
    }

    app.post('/api/security/acord-gdpr', (req, res) => {
        const email = (req.body.email || '').trim().toLowerCase();
        const nume = (req.body.nume || '').trim();
        const acceptat = Boolean(req.body.acceptat);

        if (!email || !acceptat) {
            return res.status(400).json({ succes: false, mesaj: 'Emailul si acordul GDPR sunt obligatorii.' });
        }

        let acorduri = [];
        if (fs.existsSync(FISIER_GDPR)) {
            try {
                acorduri = JSON.parse(fs.readFileSync(FISIER_GDPR, 'utf8'));
            } catch (e) {
                acorduri = [];
            }
        }

        const ip = req.headers['x-forwarded-for'] || req.socket.remoteAddress || 'necunoscut';
        acorduri.push({
            email: email,
            nume: nume || '-',
            acceptat: true,
            data: new Date().toISOString(),
            ip: ip
        });

        fs.writeFileSync(FISIER_GDPR, JSON.stringify(acorduri, null, 2), 'utf8');
        scrieJurnalSecuritate('ACORD_GDPR', 'Acord GDPR inregistrat pentru ' + email, ip);

        return res.json({ succes: true, mesaj: 'Acordul GDPR a fost inregistrat in siguranta.' });
    });
}

module.exports = {
    ataseazaSecuritate,
    scrieJurnalSecuritate,
    executaBackupFisiere
};

