const fs = require('fs');
const path = require('path');

const BAZA_DATE_CONTRACTE = fs.existsSync('/app/data') ? '/app/data/LEYA-CONTRACTS' : __dirname;
if (!fs.existsSync(BAZA_DATE_CONTRACTE)) {
    fs.mkdirSync(BAZA_DATE_CONTRACTE, { recursive: true });
}

const FISIER_EVIDENTA_CONTRACTE = path.join(BAZA_DATE_CONTRACTE, 'contracte-semnate.json');

const OFERTE_OFICIALE_CONTRACT = [
    {
        cod: 'START',
        nume: '1. START',
        pret: '29 €/lună',
        gratuitateTestare: '15 zile gratuite (doar pentru acest plan)',
        specificatii: [
            '1 domeniu de activitate activ',
            'Panou propriu de tarife și devize',
            'Până la 15 oferte / clienți activi',
            'User și parolă dedicată'
        ]
    },
    {
        cod: 'STANDARD',
        nume: '2. STANDARD',
        pret: '59 €/lună',
        gratuitateTestare: 'Fără gratuitate (cu plată de la activare)',
        specificatii: [
            'Până la 3 domenii de activitate',
            'Calculator automat devize și tarife',
            'Clienți și oferte nelimitate',
            'Activare prioritară user și parolă'
        ]
    },
    {
        cod: 'PRO',
        nume: '3. PRO',
        pret: '99 €/lună',
        gratuitateTestare: 'Fără gratuitate (cu plată de la activare)',
        specificatii: [
            'Toate cele 5 domenii incluse',
            'Conturi multiple pentru echipă',
            'Vizibilitate maximă în platformă',
            'Suport tehnic dedicat 24/7'
        ]
    }
];

const CLAUZE_GENERALE_LEYA = [
    'Firma Beneficiară nu este obligată să achiziționeze niciun abonament la finalul perioadei de testare gratuită.',
    'După expirarea celor 15 zile gratuite aferente planului START, nu se efectuează nicio retragere automată de fonduri.',
    'Contul firmei (utilizatorul, parola, datele, istoricul și documentele) rămâne același pe toată durata relației cu platforma LEYA, inclusiv la trecerea de la perioada gratuită la un abonament plătit.',
    'Alegerea oricărui abonament (START - 29 €, STANDARD - 59 € sau PRO - 99 €) este strict voluntară și se activează doar după acceptarea expresă a Contractului de abonament.'
];

function citesteContracteSemnate() {
    if (!fs.existsSync(FISIER_EVIDENTA_CONTRACTE)) return [];
    try {
        return JSON.parse(fs.readFileSync(FISIER_EVIDENTA_CONTRACTE, 'utf8'));
    } catch (e) {
        return [];
    }
}

function salveazaContracteSemnate(lista) {
    fs.writeFileSync(FISIER_EVIDENTA_CONTRACTE, JSON.stringify(lista, null, 2), 'utf8');
}

function genereazaHtmlContract(date) {
    const esteTrial = date.tipContract === 'TESTARE';
    const titlu = esteTrial
        ? 'CONTRACT DE TESTARE GRATUITĂ (15 ZILE) - PLATFORMA LEYA'
        : 'CONTRACT DE ABONAMENT SERVICII DIGITALE - PLATFORMA LEYA';

    const blocPlanuriHtml = OFERTE_OFICIALE_CONTRACT.map(function (p) {
        const bgCard = (p.cod === 'START' && esteTrial) ? '#f0fdf4' : '#ffffff';
        const bgBadge = (p.cod === 'START') ? '#dcfce7' : '#f1f5f9';
        const colBadge = (p.cod === 'START') ? '#166534' : '#475569';
        const textBadge = esteTrial ? p.gratuitateTestare : 'Cu plată';
        const listaSpec = p.specificatii.map(function (s) { return '<li>' + s + '</li>'; }).join('');

        return '<div style="border: 1px solid #cbd5e1; border-radius: 8px; padding: 12px; margin-bottom: 10px; background: ' + bgCard + ';">' +
            '<div style="display: flex; justify-content: space-between; align-items: center;">' +
            '<strong style="font-size: 15px;">' + p.nume + ' - ' + p.pret + '</strong>' +
            '<span style="font-size: 12px; padding: 3px 8px; border-radius: 12px; background: ' + bgBadge + '; color: ' + colBadge + ';">' + textBadge + '</span>' +
            '</div>' +
            '<ul style="margin: 8px 0 0 18px; padding: 0; font-size: 13px; color: #334155;">' + listaSpec + '</ul>' +
            '</div>';
    }).join('');

    const clauzeHtml = CLAUZE_GENERALE_LEYA.map(function (c) { return '<li>' + c + '</li>'; }).join('');
    const obiectText = esteTrial
        ? 'Prezentul contract reglementează accesul gratuit al Beneficiarului timp de 15 zile calendaristice la platforma LEYA, exclusiv în limitele pachetului <strong>START (29 €/lună)</strong>, în scop de evaluare și testare.'
        : 'Prezentul contract reglementează furnizarea serviciilor digitale ale platformei LEYA conform abonamentului <strong>' + date.planSelectat + '</strong> ales voluntar de Beneficiar.';

    return '<!DOCTYPE html>' +
        '<html lang="ro">' +
        '<head>' +
        '<meta charset="UTF-8">' +
        '<title>' + titlu + ' #' + date.numarInregistrare + '</title>' +
        '<style>' +
        'body { font-family: Arial, sans-serif; color: #1e293b; line-height: 1.5; max-width: 800px; margin: 20px auto; padding: 24px; border: 1px solid #e2e8f0; }' +
        'h1 { font-size: 18px; text-align: center; border-bottom: 2px solid #0f172a; padding-bottom: 10px; }' +
        'h2 { font-size: 15px; margin-top: 20px; color: #0f172a; }' +
        '.meta { font-size: 13px; background: #f8fafc; padding: 12px; border-radius: 6px; margin-bottom: 16px; }' +
        '.semnatura { margin-top: 28px; display: flex; justify-content: space-between; font-size: 13px; border-top: 1px solid #cbd5e1; padding-top: 14px; }' +
        '@media print { body { border: none; margin: 0; } .no-print { display: none; } }' +
        '</style>' +
        '</head>' +
        '<body>' +
        '<div class="no-print" style="text-align: right; margin-bottom: 12px;">' +
        '<button onclick="window.print()" style="padding: 8px 14px; background: #0f172a; color: #fff; border: none; border-radius: 6px; cursor: pointer;">Salvează PDF / Printează</button>' +
        '</div>' +
        '<h1>' + titlu + '</h1>' +
        '<div class="meta">' +
        '<strong>Nr. Înregistrare:</strong> LEYA-' + date.numarInregistrare + ' | <strong>Data:</strong> ' + date.dataSemnare + '<br>' +
        '<strong>Furnizor Platformă:</strong> Platforma LEYA<br>' +
        '<strong>Beneficiar (Firmă):</strong> ' + date.numeFirma + ' | <strong>CUI:</strong> ' + (date.cuiFirma || 'Nespecificat') + ' | <strong>Email cont:</strong> ' + date.emailFirma + '<br>' +
        '<strong>Reprezentant:</strong> ' + (date.reprezentant || '-') + ' | <strong>Plan vizat:</strong> ' + date.planSelectat +
        '</div>' +
        '<h2>1. Obiectul contractului</h2>' +
        '<p>' + obiectText + '</p>' +
        '<h2>2. Grila oficială de abonamente și specificații LEYA</h2>' +
        '<p style="font-size: 13px;">Toate cele trei planuri sunt prezentate transparent mai jos. Doar planul <strong>START (29 €/lună)</strong> beneficiază de perioada de 15 zile gratuite:</p>' +
        blocPlanuriHtml +
        '<h2>3. Reguli esențiale și protecția contului</h2>' +
        '<ol style="font-size: 13px;">' + clauzeHtml + '</ol>' +
        '<div class="semnatura">' +
        '<div><strong>Furnizor:</strong><br>Platforma LEYA<br><em>Validat electronic</em></div>' +
        '<div><strong>Beneficiar:</strong><br>' + date.numeFirma + '<br><em>Acceptat electronic la ' + date.dataSemnare + '</em></div>' +
        '</div>' +
        '</body>' +
        '</html>';
}

function ataseazaRuteContracte(app) {
    app.get('/api/contracts/structura-oficiala', (req, res) => {
        res.json({
            succes: true,
            planuri: OFERTE_OFICIALE_CONTRACT,
            clauze: CLAUZE_GENERALE_LEYA,
            notaJuridica: 'Contractele prezinta toate cele trei oferte, dar alegerea unui plan este voluntara.'
        });
    });

    app.post('/api/contracts/semneaza', (req, res) => {
        const tipContract = (req.body.tipContract || 'TESTARE').trim().toUpperCase();
        const numeFirma = (req.body.numeFirma || '').trim();
        const cuiFirma = (req.body.cuiFirma || '').trim();
        const emailFirma = (req.body.emailFirma || '').trim().toLowerCase();
        const reprezentant = (req.body.reprezentant || '').trim();
        const planSelectat = (req.body.planSelectat || 'START - 29 €/lună').trim();
        const acordExplicit = Boolean(req.body.acordExplicit);

        if (!numeFirma || !emailFirma || !acordExplicit) {
            return res.status(400).json({
                succes: false,
                mesaj: 'Completeaza numele firmei, emailul si bifeaza acordul explicit pentru semnarea contractului!'
            });
        }

        if (tipContract !== 'TESTARE' && tipContract !== 'ABONAMENT') {
            return res.status(400).json({ succes: false, mesaj: 'Tip contract invalid (foloseste TESTARE sau ABONAMENT).' });
        }

        const lista = citesteContracteSemnate();
        const numarInregistrare = 1000 + lista.length + 1;
        const dataSemnare = new Date().toLocaleString('ro-RO');
        const ipClient = req.headers['x-forwarded-for'] || req.socket.remoteAddress || 'necunoscut';

        const inregistrareNoua = {
            numarInregistrare,
            tipContract,
            numeFirma,
            cuiFirma,
            emailFirma,
            reprezentant,
            planSelectat,
            dataSemnare,
            ipSemnare: ipClient,
            status: 'SEMNAT_ELECTRONIC'
        };

        lista.push(inregistrareNoua);
        salveazaContracteSemnate(lista);

        const tipText = tipContract === 'TESTARE' ? 'testare gratuita' : 'abonament';
        return res.json({
            succes: true,
            mesaj: 'Contractul de ' + tipText + ' #LEYA-' + numarInregistrare + ' a fost inregistrat!',
            contract: inregistrareNoua,
            urlDocument: '/api/contracts/document/' + numarInregistrare
        });
    });

    app.get('/api/contracts/document/:nr', (req, res) => {
        const nr = parseInt(req.params.nr);
        const lista = citesteContracteSemnate();
        const gasit = lista.find(c => c.numarInregistrare === nr);
        if (!gasit) {
            return res.status(404).send('Contractul solicitat nu a fost gasit.');
        }

        const html = genereazaHtmlContract(gasit);
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        return res.send(html);
    });

    app.get('/api/contracts/lista', (req, res) => {
        const emailFirma = (req.query.emailFirma || '').trim().toLowerCase();
        const lista = citesteContracteSemnate();
        if (!emailFirma) {
            return res.json({ succes: true, contracte: lista });
        }
        return res.json({
            succes: true,
            contracte: lista.filter(c => c.emailFirma === emailFirma)
        });
    });
}

module.exports = {
    OFERTE_OFICIALE_CONTRACT,
    CLAUZE_GENERALE_LEYA,
    ataseazaRuteContracte
};
