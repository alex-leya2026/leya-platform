const fs = require('fs');
const path = require('path');

const BAZA_DATE = fs.existsSync('/app/data') ? '/app/data/LEYA-VAULT' : __dirname;
if (!fs.existsSync(BAZA_DATE)) {
    fs.mkdirSync(BAZA_DATE, { recursive: true });
}

const FISIER_REGISTRU = path.join(BAZA_DATE, 'registru-parole.json');
const FISIER_MASTER_KEY = path.join(BAZA_DATE, 'cheie-master-admin.txt');
const CHEIE_MASTER_IMPLICITA = 'LEYA-MASTER-2026-RECOVERY';

function citesteRegistru() {
    if (!fs.existsSync(FISIER_REGISTRU)) return [];
    try {
        return JSON.parse(fs.readFileSync(FISIER_REGISTRU, 'utf8'));
    } catch (e) {
        return [];
    }
}

function salveazaRegistru(lista) {
    fs.writeFileSync(FISIER_REGISTRU, JSON.stringify(lista, null, 2), 'utf8');
}

function initializeazaVault(listaUtilizatoriExistenta = []) {
    if (!fs.existsSync(FISIER_MASTER_KEY)) {
        const textCheie = 'CHEIE MASTER RECUPERARE ADMIN LEYA:\n' + CHEIE_MASTER_IMPLICITA + '\n\nAcces strict Administrator.';
        fs.writeFileSync(FISIER_MASTER_KEY, textCheie, 'utf8');
    }

    let registru = citesteRegistru();
    let modificat = false;

    listaUtilizatoriExistenta.forEach(u => {
        const index = registru.findIndex(r => r.email.toLowerCase() === u.email.toLowerCase());
        const intrare = {
            email: u.email.toLowerCase(),
            parola: u.parola,
            nume: u.nume || '-',
            rol: u.rol || 'CLIENT',
            firmaEmail: u.firmaEmail || '-',
            plan: u.plan || '-',
            dataExpirare: u.dataExpirare || '-',
            ultimaActualizare: new Date().toISOString()
        };

        if (index === -1) {
            registru.push(intrare);
            modificat = true;
        } else if (registru[index].parola !== u.parola || registru[index].plan !== intrare.plan) {
            registru[index] = { ...registru[index], ...intrare };
            modificat = true;
        }
    });

    if (modificat || !fs.existsSync(FISIER_REGISTRU)) {
        salveazaRegistru(registru);
    }
    return registru;
}

function sincronizeazaCont(utilizator) {
    const registru = citesteRegistru();
    const emailNorm = (utilizator.email || '').trim().toLowerCase();
    if (!emailNorm) return;

    const index = registru.findIndex(r => r.email === emailNorm);
    const dateActualizate = {
        email: emailNorm,
        parola: utilizator.parola,
        nume: utilizator.nume || (index !== -1 ? registru[index].nume : '-'),
        rol: utilizator.rol || (index !== -1 ? registru[index].rol : 'CLIENT'),
        firmaEmail: utilizator.firmaEmail || (index !== -1 ? registru[index].firmaEmail : '-'),
        plan: utilizator.plan || (index !== -1 ? registru[index].plan : '-'),
        dataExpirare: utilizator.dataExpirare || (index !== -1 ? registru[index].dataExpirare : '-'),
        ultimaActualizare: new Date().toISOString()
    };

    if (index === -1) {
        registru.push(dateActualizate);
    } else {
        registru[index] = dateActualizate;
    }
    salveazaRegistru(registru);
}

function ataseazaRuteVault(app, functieIncarcaUtilizatori, caleFisierUtilizatori) {
    app.post('/api/vault/toate-conturile', (req, res) => {
        const { cheieMaster } = req.body;
        if (cheieMaster !== CHEIE_MASTER_IMPLICITA) {
            return res.status(403).json({ succes: false, mesaj: 'Acces interzis!' });
        }
        const registru = citesteRegistru();
        return res.json({ succes: true, total: registru.length, conturi: registru });
    });

    app.post('/api/vault/resetare-parola', (req, res) => {
        const { cheieMaster, email, parolaNoua } = req.body;
        if (cheieMaster !== CHEIE_MASTER_IMPLICITA) {
            return res.status(403).json({ succes: false, mesaj: 'Acces interzis!' });
        }
        if (!email || !parolaNoua || parolaNoua.length < 6) {
            return res.status(400).json({ succes: false, mesaj: 'Introdu emailul si o parola noua de minim 6 caractere.' });
        }

        const emailNorm = email.trim().toLowerCase();
        const utilizatori = functieIncarcaUtilizatori();
        const userGasit = utilizatori.find(u => u.email.toLowerCase() === emailNorm);

        if (!userGasit) {
            return res.status(404).json({ succes: false, mesaj: 'Contul nu a fost gasit!' });
        }

        userGasit.parola = parolaNoua.trim();
        fs.writeFileSync(caleFisierUtilizatori, JSON.stringify(utilizatori, null, 2), 'utf8');
        sincronizeazaCont(userGasit);

        return res.json({
            succes: true,
            mesaj: 'Parola pentru ' + emailNorm + ' a fost actualizata in LEYA-VAULT!'
        });
    });
}

module.exports = {
    initializeazaVault,
    sincronizeazaCont,
    citesteRegistru,
    ataseazaRuteVault
};