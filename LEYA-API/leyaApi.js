const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const BASE_STORAGE = fs.existsSync('/data') ? '/data' : path.join(__dirname, '..');
const DIR_ARHIVA = path.join(BASE_STORAGE, 'LEYA-ARHIVA-DOSARE');
if (!fs.existsSync(DIR_ARHIVA)) {
  fs.mkdirSync(DIR_ARHIVA, { recursive: true });
}
function arhiveazaPermanent(tipDosar, inregistrare) {
  try {
    const fisier = path.join(DIR_ARHIVA, 'dosar_' + tipDosar + '.json');
    let lista = [];
    if (fs.existsSync(fisier)) lista = JSON.parse(fs.readFileSync(fisier, 'utf8'));
    lista.push(Object.assign({ arhivatLa: new Date().toISOString() }, inregistrare));
    fs.writeFileSync(fisier, JSON.stringify(lista, null, 2), 'utf8');
  } catch (e) {}
}
const DIR_FIRME = path.join(BASE_STORAGE, 'LEYA-FIRME-IZOLATE');
const FISIER_INDEX_FIRME = path.join(BASE_STORAGE, 'firme-leya.json');

if (!fs.existsSync(DIR_FIRME)) {
  fs.mkdirSync(DIR_FIRME, { recursive: true });
}

function citesteFirme() {
  try {
    if (fs.existsSync(FISIER_INDEX_FIRME)) {
      return JSON.parse(fs.readFileSync(FISIER_INDEX_FIRME, 'utf8'));
    }
  } catch (e) {}
  return [];
}

function salveazaFirmaIzolata(dateFirma) {
  const email = String(dateFirma.email || dateFirma.firmaEmail || '').trim().toLowerCase();
  const parola = String(dateFirma.parola || dateFirma.parolaFirma || '').trim();
  const nume = String(dateFirma.nume || dateFirma.numeFirma || 'Firma Partenera').trim();
  const domeniu = String(dateFirma.domeniu || 'CURATENIE').trim().toUpperCase();
  const cui = String(dateFirma.cui || '').trim();
  const telefon = String(dateFirma.telefon || '').trim();
  const slug = email.replace(/[^a-z0-9]/g, '_');

  const dirDom = path.join(DIR_FIRME, domeniu); if (!fs.existsSync(dirDom)) fs.mkdirSync(dirDom, { recursive: true }); const fisierPropriu = path.join(dirDom, 'firma_' + slug + '.json');
  const profilIzolat = {
    id: 'LEYA-' + Date.now().toString().slice(-6),
    nume: nume,
    email: email,
    parola: parola,
    domeniu: domeniu,
    cui: cui,
    telefon: telefon,
    rol: 'FIRMA',
    plan: 'START (29 EUR/luna - 15 zile gratuite)',
    dataInregistrare: new Date().toISOString(),
    dataExpirare: new Date(Date.now() + 15 * 86400000).toISOString(),
    cereri: [],
    oferte: [],
    tarife: []
  };

  fs.writeFileSync(fisierPropriu, JSON.stringify(profilIzolat, null, 2), 'utf8');

  const lista = citesteFirme().filter(function(x) {
    return String(x.email || '').toLowerCase() !== email;
  });
  lista.push(profilIzolat);
  fs.writeFileSync(FISIER_INDEX_FIRME, JSON.stringify(lista, null, 2), 'utf8');
  arhiveazaPermanent('firme_si_contracte', profilIzolat);
  return profilIzolat;
}

function ataseazaLeyaApi(app, incarcaUtilizatori) {
  app.use('/api/trial', function(req, res, next) {
    if (req.method === 'POST' && req.body) {
      const email = String(req.body.email || req.body.firmaEmail || '').trim().toLowerCase();
      const parola = String(req.body.parola || req.body.parolaFirma || '').trim();
      if (email && parola) {
        salveazaFirmaIzolata(req.body);
      }
    }
    next();
  });

  const loginHandler = function(req, res, next) {
    try {
      const ident = String(req.body.email || req.body.user || req.body.username || '').trim().toLowerCase();
      const pass = String(req.body.parola || req.body.password || '').trim();
      if (!ident || !pass) return next();

      const firme = citesteFirme();
      const f = firme.find(function(x) {
        return (String(x.email || '').toLowerCase() === ident || String(x.nume || '').toLowerCase() === ident) &&
          String(x.parola || '') === pass;
      });

      if (f) {
        const exp = new Date(f.dataExpirare || Date.now() + 15 * 86400000);
        const zileRamase = Math.max(0, Math.ceil((exp - Date.now()) / 86400000));
        return res.json({
          succes: true,
          token: 'leya_' + crypto.randomBytes(16).toString('hex'),
          rol: 'FIRMA',
          nume: f.nume,
          email: f.email,
          domeniu: f.domeniu || 'CURATENIE',
          plan: f.plan,
          zileRamase: zileRamase
        });
      }

      if (typeof incarcaUtilizatori === 'function') {
        const lista = incarcaUtilizatori() || [];
        const u = lista.find(function(x) {
          return (String(x.email || '').toLowerCase() === ident || String(x.nume || '').toLowerCase() === ident) &&
            String(x.parola || '') === pass;
        });
        if (u) {
          return res.json({
            succes: true,
            token: 'leya_' + crypto.randomBytes(16).toString('hex'),
            rol: u.rol || 'ADMIN',
            nume: u.nume,
            email: u.email,
            domeniu: u.domeniu || 'TOATE',
            zileRamase: 15
          });
        }
      }
    } catch (e) {}
    next();
  };

  app.post('/api/auth/login', loginHandler);
  app.post('/api/login', loginHandler);

    app.post('/api/api-inregistrare-firma', function(req, res) {
    const email = String(req.body.email || '').trim().toLowerCase();
    const parola = String(req.body.parola || '').trim();
    if (!email || !parola) {
      return res.json({ succes: false, mesaj: 'Completează emailul și parola.' });
    }
    const firma = salveazaFirmaIzolata(req.body);
    try {
      const logNotif = path.join(__dirname, '..', 'notificari-email-leya.json');
      let listaN = [];
      if (fs.existsSync(logNotif)) listaN = JSON.parse(fs.readFileSync(logNotif, 'utf8'));
      listaN.push({
        deLa: 'leyaplatform@gmail.com',
        catreFirma: firma.email,
        copieAdmin: 'leyaplatform@gmail.com',
        subiect: 'Contract LEYA & Activare 15 Zile Gratuite — ' + firma.nume,
        data: new Date().toISOString()
      });
      fs.writeFileSync(logNotif, JSON.stringify(listaN, null, 2), 'utf8');
    } catch (e) {}

    return res.json({
      succes: true,
      token: 'leya_' + crypto.randomBytes(16).toString('hex'),
      rol: 'FIRMA',
      nume: firma.nume,
      email: firma.email,
      domeniu: firma.domeniu,
      zileRamase: 15
    });
  });

  app.get('/api/firma/date-proprii', function(req, res) {
    const email = String(req.query.email || '').trim().toLowerCase();
    const slug = email.replace(/[^a-z0-9]/g, '_');
    const dirDom = path.join(DIR_FIRME, domeniu); if (!fs.existsSync(dirDom)) fs.mkdirSync(dirDom, { recursive: true }); const fisierPropriu = path.join(dirDom, 'firma_' + slug + '.json');
    if (fs.existsSync(fisierPropriu)) {
      return res.json({ succes: true, firma: JSON.parse(fs.readFileSync(fisierPropriu, 'utf8')) });
    }
    res.json({ succes: false, mesaj: 'Profil firma neidentificat.' });
  });
}

module.exports = { ataseazaLeyaApi: ataseazaLeyaApi, salveazaFirmaIzolata: salveazaFirmaIzolata };




