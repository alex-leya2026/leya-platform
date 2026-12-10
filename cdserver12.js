const express = require('express');
const fs = require('fs');
const app = express();

app.use(express.json());
const vault = require('./LEYA-VAULT/vaultManager');
const trial = require('./LEYA-TRIAL/trialRoutes');
const contracts = require('./LEYA-CONTRACTS/contractRoutes');
const security = require('./LEYA-SECURITY/securityMiddleware');

security.ataseazaSecuritate(app, [
    (fs.existsSync('/app/data') ? '/app/data' : '.') + '/utilizatori-leya.json',
    (fs.existsSync('/app/data') ? '/app/data' : '.') + '/oferte-leya.json',
    (fs.existsSync('/app/data') ? '/app/data' : '.') + '/tarife-leya.json'
]);
app.use((req, res, next) => (/\.json$|^\/data|cdserver12/i.test(req.path) ? res.status(404).send('Not found') : next()));
app.use(express.static('.'));

const FOLDER_DATE = fs.existsSync('/app/data') ? '/app/data' : '.';
const FISIER_UTILIZATORI = FOLDER_DATE + '/utilizatori-leya.json';
const FISIER_OFERTE = FOLDER_DATE + '/oferte-leya.json';
const FISIER_TARIFE = FOLDER_DATE + '/tarife-leya.json';
const SABLON_DOMENII = {
    'PVC': [
        { id: 1, denumire: 'Fereastră PVC 6 camere + Tripan', um: 'mp', pretUnitar: 145 },
        { id: 2, denumire: 'Ușă balcon PVC + Feronerie Roto', um: 'mp', pretUnitar: 165 },
        { id: 3, denumire: 'Montaj și etanșare profesională', um: 'ml', pretUnitar: 12 }
    ],
    'TABLA': [
        { id: 1, denumire: 'Țiglă metalică 0.5mm Mat (material)', um: 'mp', pretUnitar: 14 },
        { id: 2, denumire: 'Manoperă montaj acoperiș tablă', um: 'mp', pretUnitar: 18 },
        { id: 3, denumire: 'Sistem pluvial (jgheaburi + burlane)', um: 'ml', pretUnitar: 22 }
    ],
    'GARDURI': [
        { id: 1, denumire: 'Panou gard bordurat zincat + stâlpi', um: 'ml', pretUnitar: 38 },
        { id: 2, denumire: 'Gard șipcă metalică dublă (material + montaj)', um: 'ml', pretUnitar: 75 },
        { id: 3, denumire: 'Fundație beton soclu gard', um: 'ml', pretUnitar: 45 }
    ],
    'CONSTRUCTII': [
        { id: 1, denumire: 'Zidărie cărămidă / BCA (manoperă)', um: 'mc', pretUnitar: 65 },
        { id: 2, denumire: 'Termosistem polistiren 10cm + decorativă', um: 'mp', pretUnitar: 36 },
        { id: 3, denumire: 'Șapă mecanizată elicopterizată', um: 'mp', pretUnitar: 14 }
    ],
    'CURATENIE': [
        { id: 1, denumire: 'Curățenie generală după constructor', um: 'mp', pretUnitar: 4.5 },
        { id: 2, denumire: 'Curățenie întreținere birouri / spații', um: 'mp', pretUnitar: 2.2 },
        { id: 3, denumire: 'Spălare geamuri și fațade vitrate', um: 'mp', pretUnitar: 3.0 }
    ]
};

// Funcție care calculează data peste X zile în format YYYY-MM-DD
function dataPesteZile(zile) {
    const d = new Date();
    d.setDate(d.getDate() + zile);
    return d.toISOString().split('T')[0];
}

// Calculează exact câte zile au mai rămas până la expirare
function calculeazaZileRamase(dataExpirare) {
    if (!dataExpirare) return 30;
    const azi = new Date();
    azi.setHours(0, 0, 0, 0);
    const exp = new Date(dataExpirare);
    exp.setHours(0, 0, 0, 0);
    return Math.ceil((exp - azi) / (1000 * 60 * 60 * 24));
}

function incarcaUtilizatori() {
    let lista = [];
    if (fs.existsSync(FISIER_UTILIZATORI)) {
        try { lista = JSON.parse(fs.readFileSync(FISIER_UTILIZATORI, 'utf8')); } catch (e) {}
    }
    const conturiBaza = [
        { email: 'admin@leya.ro', parola: 'LeyaAdmin#2026!Secure', nume: 'LEYA Master Admin', telefon: '-', rol: 'ADMIN', domeniu: 'PVC', firmaEmail: 'admin@leya.ro' },
                                                    ];

    let modificat = false;
    conturiBaza.forEach(cb => {
        const existent = lista.find(u => u.email.toLowerCase() === cb.email);
        if (!existent) {
            lista.push(cb);
            modificat = true;
        } else if (existent.rol === 'FIRMA' && !existent.dataExpirare) {
            existent.plan = cb.plan;
            existent.dataExpirare = cb.dataExpirare;
            modificat = true;
        }
    });
    if (modificat || !fs.existsSync(FISIER_UTILIZATORI)) {
        fs.writeFileSync(FISIER_UTILIZATORI, JSON.stringify(lista, null, 2));
    }
    return lista;
}

function incarcaTarife() {
    let tarife = {};
    if (fs.existsSync(FISIER_TARIFE)) {
        try { tarife = JSON.parse(fs.readFileSync(FISIER_TARIFE, 'utf8')); } catch (e) {}
    }
    let modificat = false;
    Object.keys(SABLON_DOMENII).forEach(dom => {
        const key = dom.toLowerCase() + '@leya.ro';
        if (!tarife[key]) { tarife[key] = SABLON_DOMENII[dom]; modificat = true; }
    });
    if (!tarife['admin@leya.ro']) { tarife['admin@leya.ro'] = SABLON_DOMENII['PVC']; modificat = true; }
    if (modificat || !fs.existsSync(FISIER_TARIFE)) {
        fs.writeFileSync(FISIER_TARIFE, JSON.stringify(tarife, null, 2));
    }
    return tarife;
}

function incarcaOferte() {
    if (fs.existsSync(FISIER_OFERTE)) {
        try { return JSON.parse(fs.readFileSync(FISIER_OFERTE, 'utf8')); } catch (e) {}
    }
    const oferteInitiale = [
        {
            id: 101,
            firmaEmail: 'admin@leya.ro',
            clientEmail: 'client@yahoo.com',
            clientNume: 'Andrei Popescu',
            produs: 'Fereastră PVC 6 camere + Tripan (4.5 mp × 145 €)',
            pret: '652.50 €',
            status: 'In asteptare',
            data: '21.11.2026'
        }
    ];
    fs.writeFileSync(FISIER_OFERTE, JSON.stringify(oferteInitiale, null, 2));
    return oferteInitiale;
}


    app.get('/', (req, res) => {
  res.sendFile(__dirname + '/LEYAindex12.html');
});
app.get('/cerere-lucrare.html', (req, res) => {
  res.sendFile(__dirname + '/cerere-lucrare.html');
});

app.get('/portal-firma.html', (req, res) => {
  res.sendFile(__dirname + '/portal-firma.html');
});
// 1. LOGARE CU VERIFICARE ABONAMENT LUNAR
app.post('/api/auth/login', (req, res) => {
    const email = (req.body.email || '').trim().toLowerCase();
    const parola = (req.body.parola || '').trim();
    const utilizatori = incarcaUtilizatori();
    let gasit = utilizatori.find(u => ((u.email || '').toLowerCase() === email || (u.user || '').toLowerCase() === email) && u.parola === parola);
    if (!gasit) {
        try {
            const fsLeya = require('fs');
            if (fsLeya.existsSync(''+require('path').join(__dirname,'firme-leya.json')+'')) {
                const firmeTrial = JSON.parse(fsLeya.readFileSync(''+require('path').join(__dirname,'firme-leya.json')+'', 'utf8'));
                const fGasita = firmeTrial.find(f => ((f.email || '').toLowerCase() === email || (f.user || '').toLowerCase() === email) && f.parola === parola);
                if (fGasita) {
                    gasit = {
                        nume: fGasita.nume,
                        email: fGasita.email,
                        parola: fGasita.parola,
                        rol: 'FIRMA',
                        domeniu: fGasita.domeniu || 'CONSTRUCTII',
                        plan: fGasita.plan || 'START (15 zile gratuite)',
                        dataExpirare: fGasita.dataExpirare
                    };
                }
            }
        } catch (e) {}
    }

        if (!gasit) {
        try {
            const fsLeya = require('fs');
            if (fsLeya.existsSync(''+require('path').join(__dirname,'firme-leya.json')+'')) {
                const firmeSalvate = JSON.parse(fsLeya.readFileSync(''+require('path').join(__dirname,'firme-leya.json')+'', 'utf8'));
                const fGasita = firmeSalvate.find(f => f.email && f.email.toLowerCase() === String(email || user || '').toLowerCase() && f.parola === parola);
                if (fGasita) {
                    gasit = {
                        nume: fGasita.nume,
                        email: fGasita.email,
                        parola: fGasita.parola,
                        rol: 'FIRMA',
                        domeniu: fGasita.domeniu || 'CONSTRUCTII',
                        plan: fGasita.plan || 'START (15 zile gratuite)',
                        dataExpirare: fGasita.dataExpirare
                    };
                }
            }
        } catch (e) {}
    }
    if (!gasit) {
        return res.status(401).json({ succes: false, mesaj: "User sau parola gresita!" });
    }

    let zileRamase = 30;
    if (gasit.rol === 'FIRMA') {
        zileRamase = calculeazaZileRamase(gasit.dataExpirare);
        if (zileRamase < 0) {
            return res.status(403).json({
                succes: false,
                mesaj: " Abonamentul lunar (" + (gasit.plan || 'Standard') + ") a expirat pe " + gasit.dataExpirare + "! Contacteaza administratorul LEYA pentru prelungire."
            });
        }
    }

    return res.json({
        succes: true,
        rol: gasit.rol,
        nume: gasit.nume,
        email: gasit.email,
        domeniu: gasit.domeniu || 'GENERAL',
        plan: gasit.plan || 'Nelimitat',
        dataExpirare: gasit.dataExpirare || '-',
        zileRamase: zileRamase
    });
});

// 2. TARIFE FIRME
app.get('/api/firma/tarife', (req, res) => {
    const firmaEmail = (req.query.firmaEmail || '').toLowerCase();
    const tarife = incarcaTarife();
    res.json(tarife[firmaEmail] || []);
});

app.post('/api/firma/tarife', (req, res) => {
    const firmaEmail = (req.body.firmaEmail || '').toLowerCase();
    const listaNoua = req.body.tarife || [];
    const tarife = incarcaTarife();
    tarife[firmaEmail] = listaNoua;
    fs.writeFileSync(FISIER_TARIFE, JSON.stringify(tarife, null, 2));
    res.json({ succes: true, mesaj: "Tarifele tale au fost salvate cu succes!" });
});

// 3. CREARE FIRMĂ CU ABONAMENT LUNAR ȘI LIMITE PE PACHET
app.post('/api/admin/creare-firma', (req, res) => {
  const nume = (req.body.nume || '').trim();
  const email = (req.body.email || '').trim().toLowerCase();
  const parola = (req.body.parola || '').trim();
  const domeniu = (req.body.domeniu || 'CONSTRUCTII').toUpperCase();
  const plan = req.body.plan || 'Standard (59€/lună)';
  const zile = parseInt(req.body.zile) || 30;

  if (!nume || !email || !parola) {
    return res.status(400).json({ succes: false, mesaj: 'Completeaza numele firmei, userul si parola!' });
  }

  const utilizatori = incarcaUtilizatori();
  if (utilizatori.find(u => u.email.toLowerCase() === email)) {
    return res.status(400).json({ succes: false, mesaj: 'Acest user exista deja!' });
  }

  const planUpper = plan.toUpperCase();
  let limite = { maxClienti: 15, maxOferte: 15, maxDomenii: 1, conturiEchipa: false, prioritate: 'NORMAL' };
  let domeniiActive = [domeniu];

  if (planUpper.includes('PRO')) {
    limite = { maxClienti: 999999, maxOferte: 999999, maxDomenii: 5, conturiEchipa: true, prioritate: 'MAXIMA_24_7' };
    domeniiActive = Object.keys(SABLON_DOMENII);
  } else if (planUpper.includes('STANDARD')) {
    limite = { maxClienti: 999999, maxOferte: 999999, maxDomenii: 3, conturiEchipa: false, prioritate: 'PRIORITAR' };
    const toateDom = Object.keys(SABLON_DOMENII);
    domeniiActive = [domeniu, ...toateDom.filter(d => d !== domeniu)].slice(0, 3);
  }

  const dataExpirare = dataPesteZile(zile);
  utilizatori.push({
    nume, email, parola, telefon: '-', rol: 'FIRMA',
    domeniu, domeniiActive, firmaEmail: email, plan, limite, dataExpirare
  });
  fs.writeFileSync(FISIER_UTILIZATORI, JSON.stringify(utilizatori, null, 2));

  const tarife = incarcaTarife();
  let tarifeInitiale = [];
  domeniiActive.forEach((dom, idxDom) => {
    const lista = SABLON_DOMENII[dom] || [];
    lista.forEach((item, idxItem) => {
      tarifeInitiale.push({ ...item, id: (idxDom + 1) * 100 + idxItem, denumire: '[' + dom + '] ' + item.denumire });
    });
  });
  tarife[email] = tarifeInitiale.length ? tarifeInitiale : JSON.parse(JSON.stringify(SABLON_DOMENII.CONSTRUCTII));
  fs.writeFileSync(FISIER_TARIFE, JSON.stringify(tarife, null, 2));

  res.json({ succes: true, mesaj: 'Firma ' + nume + ' a fost creata cu planul ' + plan + ' (' + domeniiActive.length + ' domenii active)!' });
});

// 4. CLIENTI FINALI (CU VERIFICARE LIMITĂ ABONAMENT)
app.post('/api/admin/creare-client', (req, res) => {
  const nume = (req.body.nume || '').trim();
  const email = (req.body.email || '').trim().toLowerCase();
  const parola = (req.body.parola || '').trim();
  const telefon = (req.body.telefon || '-').trim();
  const firmaEmail = (req.body.firmaEmail || 'admin@leya.ro').trim().toLowerCase();

  if (!nume || !email || !parola) {
    return res.status(400).json({ succes: false, mesaj: 'Completeaza numele, userul si parola clientului!' });
  }

  const utilizatori = incarcaUtilizatori();
  if (utilizatori.find(u => u.email.toLowerCase() === email)) {
    return res.status(400).json({ succes: false, mesaj: 'Acest user exista deja!' });
  }

  const firma = utilizatori.find(u => u.email.toLowerCase() === firmaEmail && u.rol === 'FIRMA');
  if (firma && firma.limite) {
    const clientiExistenti = utilizatori.filter(u => u.rol === 'CLIENT' && (u.firmaEmail || '').toLowerCase() === firmaEmail).length;
    if (clientiExistenti >= firma.limite.maxClienti) {
      return res.status(403).json({
        succes: false,
        mesaj: 'Ai atins limita de ' + firma.limite.maxClienti + ' clienti a abonamentului ' + firma.plan + '! Fa upgrade la STANDARD sau PRO pentru clienti nelimitati.'
      });
    }
  }

  utilizatori.push({ nume, email, parola, telefon, rol: 'CLIENT', firmaEmail });
  fs.writeFileSync(FISIER_UTILIZATORI, JSON.stringify(utilizatori, null, 2));

  res.json({ succes: true, mesaj: 'Contul pentru ' + nume + ' a fost creat!' });
});
// 5. OFERTE & CERERI CLIENTI SIMPLI
app.post('/api/cerere-client-simplu', (req, res) => {
  const { categorie, detalii, nume, telefon, email, oras, adresa } = req.body;
  const oferte = incarcaOferte();
  const cerereNoua = {
    id: 100 + oferte.length + 1,
    firmaEmail: 'admin@leya.ro',
    clientEmail: email || '-',
    clientNume: nume,
    telefon,
    oras,
    adresa,
    produs: categorie + ' — ' + detalii,
    pret: 'De calculat de Admin',
    status: 'Cerere noua client',
    data: new Date().toLocaleDateString('ro-RO')
  };
  oferte.push(cerereNoua);
  fs.writeFileSync(FISIER_OFERTE, JSON.stringify(oferte, null, 2));
  res.json({ succes: true, mesaj: 'Cererea ta #' + cerereNoua.id + ' a fost trimisă către Administratorul LEYA! Vei fi contactat în scurt timp.' });
});

app.post('/api/admin/creare-oferta', (req, res) => {
  const { firmaEmail, clientEmail, clientNume, telefon, oras, adresa, produs, pret, status } = req.body;
  const utilizatori = incarcaUtilizatori();
  const client = utilizatori.find(u => u.email.toLowerCase() === (clientEmail || '').toLowerCase());

  const oferte = incarcaOferte();
  const ofertaNoua = {
    id: 100 + oferte.length + 1,
    firmaEmail: (firmaEmail || 'admin@leya.ro').toLowerCase(),
    clientEmail: client ? client.email : (clientEmail || '-'),
    clientNume: client ? client.nume : (clientNume || 'Client'),
    telefon: telefon || (client ? client.telefon : '-'),
    oras: oras || '-',
    adresa: adresa || '-',
    produs: produs || 'Oferta calculata',
    pret: pret || '0 €',
    status: status || 'Spre aprobare',
    data: new Date().toLocaleDateString('ro-RO')
  };

  oferte.push(ofertaNoua);
  fs.writeFileSync(FISIER_OFERTE, JSON.stringify(oferte, null, 2));
  res.json({ succes: true, mesaj: 'Oferta #' + ofertaNoua.id + ' (' + ofertaNoua.pret + ') a fost trimisă spre aprobare!' });
});

app.get('/api/firma/oferte', (req, res) => {
  const firmaEmail = (req.query.firmaEmail || '').toLowerCase();
  const oferte = incarcaOferte().filter(o => (o.firmaEmail || '').toLowerCase() === firmaEmail);
  const protejate = oferte.map(o => {
    if (o.status === 'Spre aprobare') {
      return { id: o.id, produs: o.produs, pret: o.pret, oras: o.oras, status: o.status, data: o.data };
    }
    return o;
  });
  res.json(protejate);
});

app.post('/api/firma/status-oferta', (req, res) => {
  const { id, status } = req.body;
  const oferte = incarcaOferte();
  const idx = oferte.findIndex(o => o.id === parseInt(id));
  if (idx === -1) return res.status(404).json({ succes: false });
  oferte[idx].status = status;
  fs.writeFileSync(FISIER_OFERTE, JSON.stringify(oferte, null, 2));
  res.json({ succes: true });
});

app.get('/api/admin/clienti', (req, res) => {
    const firmaEmail = (req.query.firmaEmail || '').toLowerCase();
    const utilizatori = incarcaUtilizatori();
    res.json(utilizatori.filter(u => u.rol === 'CLIENT' && (!firmaEmail || (u.firmaEmail || 'admin@leya.ro').toLowerCase() === firmaEmail)));
});

// 5. OFERTE
app.post('/api/admin/creare-oferta', (req, res) => {
    const { firmaEmail, clientEmail, produs, pret, status } = req.body;
    const utilizatori = incarcaUtilizatori();
    const client = utilizatori.find(u => u.email.toLowerCase() === (clientEmail || '').toLowerCase() && u.rol === 'CLIENT');

    if (!client) {
        return res.status(404).json({ succes: false, mesaj: "Selecteaza un client valid!" });
    }

    const oferte = incarcaOferte();
    const ofertaNoua = {
        id: 100 + oferte.length + 1,
        firmaEmail: (firmaEmail || 'admin@leya.ro').toLowerCase(),
        clientEmail: client.email,
        clientNume: client.nume,
        produs: produs || 'Oferta calculata',
        pret: pret || '0 €',
        status: status || 'In asteptare',
        data: new Date().toLocaleDateString('ro-RO')
    };

    oferte.push(ofertaNoua);
    fs.writeFileSync(FISIER_OFERTE, JSON.stringify(oferte, null, 2));

    res.json({ succes: true, mesaj: "Oferta #" + ofertaNoua.id + " (" + ofertaNoua.pret + ") a fost trimisa catre " + client.nume + "!" });
});

app.get('/api/admin/oferte', (req, res) => {
    const firmaEmail = (req.query.firmaEmail || '').toLowerCase();
    const oferte = incarcaOferte();
    res.json(oferte.filter(o => !firmaEmail || (o.firmaEmail || 'admin@leya.ro').toLowerCase() === firmaEmail));
});

// 6. CLIENT FINAL IZOLAT
app.get('/api/client/date-personale', (req, res) => {
    const emailClient = (req.query.email || '').toLowerCase();
    const toateOfertele = incarcaOferte();

    const oferteleMele = toateOfertele.filter(o => o.clientEmail.toLowerCase() === emailClient);
    const totalInAsteptare = toateOfertele.filter(o => o.status === 'In asteptare').length;

    res.json({
        numarOferteleMele: oferteleMele.length,
        totalClientiInAsteptare: totalInAsteptare,
        oferteleMele: oferteleMele
    });
});

// Protecție globală: serverul nu se oprește niciodată la o eroare minoră
process.on('uncaughtException', (err) => {
    console.error('Eroare prinsa in siguranta:', err.message);
});
vault.initializeazaVault(incarcaUtilizatori());
vault.ataseazaRuteVault(app, incarcaUtilizatori, FISIER_UTILIZATORI);
trial.ataseazaRuteTrial(app, {
    incarcaUtilizatori,
    incarcaTarife,
    FISIER_UTILIZATORI,
    FISIER_TARIFE,
    SABLON_DOMENII
});
contracts.ataseazaRuteContracte(app);
const { ataseazaLeyaApi } = require('./LEYA-API/leyaApi'); ataseazaLeyaApi(app, incarcaUtilizatori);
const PORT = process.env.PORT
 || 8080;

app.post('/api/api-inregistrare-firma', (req, res) => {
  try {
    const b = req.body || {};
    const nume = String(b.nume || '').trim();
    const user = String(b.user || '').trim().toLowerCase();
    const email = String(b.email || '').trim().toLowerCase();
    const parola = String(b.parola || '').trim();
    const domeniu = String(b.domeniu || 'GENERAL').trim();
    if (!nume || !email || !parola) return res.status(400).json({ succes: false, mesaj: 'Completeaza toate campurile!' });
    const expira = new Date(Date.now() + 15 * 24 * 60 * 60 * 1000).toISOString();
    const firmaNoua = {
      nume, user: user || email, email, firmaEmail: email, parola, domeniu,
      rol: 'FIRMA', plan: 'START (15 zile gratuite)', status: 'trial_15_zile',
      dataInregistrare: new Date().toISOString(), dataExpirare: expira
    };
    const uPath = path.join(__dirname, 'utilizatori-leya.json');
    let uList = new Array();
    try { uList = JSON.parse(fs.readFileSync(uPath, 'utf8')); } catch (e) {}
    if (uList.some(u => (u.email || '').toLowerCase() === email || (user && (u.user || '').toLowerCase() === user))) {
      return res.status(400).json({ succes: false, mesaj: 'Acest User sau Email exista deja!' });
    }
    uList.push(firmaNoua);
    fs.writeFileSync(uPath, JSON.stringify(uList, null, 2));
    const regPath = path.join(__dirname, 'LEYA-VAULT', 'registru-parole.json');
    let regList = new Array();
    try { regList = JSON.parse(fs.readFileSync(regPath, 'utf8')); } catch (e) {}
    regList.push(firmaNoua);
    fs.writeFileSync(regPath, JSON.stringify(regList, null, 2));
    res.json({ succes: true, token: 'leya-' + Date.now(), rol: 'FIRMA', nume, user: firmaNoua.user, email, domeniu });
  } catch (err) {
    res.status(500).json({ succes: false, mesaj: 'Eroare server la inregistrare.' });
  }
});

app.post('/api/inregistrare-firma-noua', async (req, res) => {
  try {
    const b = req.body || {};
    const numeFirma = b.numeFirma || b.nume || b.firma || '';
    const cui = b.cui || '';
    const email = b.email || b.user || '';
    const parola = b.parola || b.password || '';
    const domeniu = b.domeniu || 'GENERAL';
    const telefon = b.telefon || '';

    if (!email || !parola || !numeFirma) {
      return res.status(400).json({ ok: false, mesaj: 'Completează numele firmei, emailul și parola!' });
    }
    const cleanEmail = String(email).trim().toLowerCase();
    const regPath = path.join(__dirname, 'LEYA-VAULT', 'registru-parole.json');
    let reg = [];
    try { reg = JSON.parse(fs.readFileSync(regPath, 'utf8')); } catch (e) {}

    const existIdx = reg.findIndex(u => String(u.email || '').trim().toLowerCase() === cleanEmail);
    const expira = new Date(Date.now() + 15 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const userNou = {
      email: cleanEmail,
      parola: String(parola).trim(),
      nume: String(numeFirma).trim(),
      cui: String(cui).trim(),
      telefon: String(telefon).trim(),
      domeniu: String(domeniu).trim(),
      rol: 'FIRMA',
      firmaEmail: cleanEmail,
      plan: 'START (15 zile gratuite)',
      dataExpirare: expira,
      ultimaActualizare: new Date().toISOString()
    };

    if (existIdx !== -1) reg[existIdx] = userNou;
    else reg.push(userNou);
    fs.writeFileSync(regPath, JSON.stringify(reg, null, 2), 'utf8');

    
    const linkContractCurat = '${linkContractCurat}?' + new URLSearchParams({
      email: cleanEmail,
      nume: userNou.nume,
      domeniu: userNou.domeniu,
      parola: userNou.parola
    }).toString();

    const contractHtml = `
      <div style="font-family:Arial,sans-serif;max-width:650px;margin:auto;border:1px solid #cbd5e1;border-radius:12px;padding:24px;">
        <h2 style="color:#0284c7;">CONTRACT DE PARTENERIAT ȘI TESTARE — PLATFORMA LEYA</h2>
        <p>Bun venit, <strong>${userNou.nume}</strong>!</p>
        <p>Contul dumneavoastră pe <strong>Platforma LEYA</strong> a fost activat pentru perioada de testare gratuită de <strong>15 zile</strong> (până la data de <strong>${expira}</strong>).</p>
        <div style="background:#f8fafc;padding:14px;border-radius:8px;margin:16px 0;">
          <strong>Datele dumneavoastră de conectare:</strong><br>
          Link conectare: <a href="https://leyaplatform.com">https://leyaplatform.com</a><br>
          Email / User: <strong>${cleanEmail}</strong><br>
          Parolă: <strong>${userNou.parola}</strong><br>
          Domeniu activ: <strong>${userNou.domeniu}</strong>
        </div>
        <h3>Clauze Contractuale Principale:</h3>
        <ol>
          <li><strong>Perioada de testare (15 zile gratuite):</strong> Fără obligații financiare și fără retragere automată de bani din cont.</li>
          <li><strong>Funcționare:</strong> Firma își configurează propriile tarife în LEI și primește cereri de ofertă relevante pe domeniul selectat.</li>
          <li><strong>Confidențialitate & GDPR:</strong> Datele clienților și ale firmei sunt prelucrate strict în scopul generării ofertelor conform legislației GDPR.</li>
          <li><strong>Activare abonament ulterior:</strong> După cele 15 zile, continuarea se face exclusiv cu acordul firmei prin activarea unui pachet lunar (START 29€, PRO 59€, BUSINESS 99€).</li>
        </ol>
        <p style="color:#64748b;font-size:12px;">Document generat și semnat electronic prin Platforma LEYA — leyaplatform.com</p>
      </div>
    `;

    if (process.env.RESEND_API_KEY) {
      await fetch('https://resend.com', {
        method: 'POST',
        headers: {
          'Authorization': 'Bearer ' + process.env.RESEND_API_KEY,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          from: 'Platforma LEYA <contact@leyaplatform.com>',
          to: [cleanEmail],
          subject: 'Contract Parteneriat LEYA + Date Conectare (' + userNou.nume + ')',
          html: contractHtml
        })
      }).catch(() => {});
    }

    res.json({ ok: true, mesaj: 'Cont creat și contract trimis pe email!', user: userNou });
  } catch (err) {
    res.status(500).json({ ok: false, mesaj: 'Eroare server: ' + err.message });
  }
});


app.post('/api/auth/login-universal', (req, res) => {
  try {
    const b = req.body || {};
    const email = String(b.email || b.user || '').trim().toLowerCase();
    const parola = String(b.parola || b.password || '').trim();
    const regPath = path.join(__dirname, 'LEYA-VAULT', 'registru-parole.json');
    let reg = [];
    try { reg = JSON.parse(fs.readFileSync(regPath, 'utf8')); } catch (e) {}

    const gasit = reg.find(u =>
      String(u.email || '').trim().toLowerCase() === email &&
      String(u.parola || '').trim() === parola
    );

    if (!gasit) {
      return res.status(401).json({ ok: false, mesaj: 'User sau parolă greșită!' });
    }
    res.json({ ok: true, user: gasit, token: 'leya_' + Buffer.from(email).toString('base64') });
  } catch (err) {
    res.status(500).json({ ok: false, mesaj: 'Eroare server: ' + err.message });
  }
});

app.listen(PORT, '0.0.0.0', () => {
    console.log("Platforma LEYA Multi-Firma ruleaza stabil pe portul " + PORT);
});






