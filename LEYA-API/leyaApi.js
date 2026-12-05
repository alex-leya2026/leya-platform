const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

let nodemailer = null;
try { nodemailer = require('nodemailer'); } catch (e) {}

async function trimiteEmailLeya(destinatar, subiect, htmlContinut) {
  const userGmail = process.env.LEYA_GMAIL_USER || 'leyaplatform@gmail.com';
  const passGmail = process.env.LEYA_GMAIL_PASS || '';
  arhiveazaPermanent('emailuri_trimise', { deLa: userGmail, catre: destinatar, subiect: subiect, status: passGmail ? 'TRIMIS_GMAIL' : 'IN_ASTEPTARE_PAROLA_APP' });
  const brevoKey = process.env.BREVO_API_KEY || '';
  if (brevoKey) {
    try {
      const r = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: { 'accept': 'application/json', 'api-key': brevoKey, 'content-type': 'application/json' },
        body: JSON.stringify({
          sender: { name: 'Platforma LEYA', email: userGmail },
          to: [{ email: destinatar }, { email: userGmail }],
          subject: subiect,
          htmlContent: htmlContinut
        })
      });
      return r.ok;
    } catch (e) { return false; }
  }
  if (!nodemailer || !passGmail) return false;
  try {
    const transporter = nodemailer.createTransport({
      host: 'smtp.gmail.com', port: 465, secure: true,
      auth: { user: userGmail, pass: passGmail }
    });
    await transporter.sendMail({
      from: '"Platforma LEYA" <' + userGmail + '>',
      to: destinatar,
      cc: userGmail,
      subject: subiect,
      html: htmlContinut
    });
    return true;
  } catch (err) {
    console.error('Eroare trimitere email LEYA:', err.message);
    return false;
  }
}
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
    const linkContract = 'https://leyaplatform.com' + encodeURIComponent(firma.email) + '&nume=' + encodeURIComponent(firma.nume) + '&domeniu=' + encodeURIComponent(firma.domeniu);
    const htmlContract = `
      <div style="font-family:Arial,sans-serif; max-width:600px; margin:0 auto; padding:24px; border:1px solid #e2e8f0; border-radius:12px;">
        <h2 style="color:#0284c7; margin-top:0;">Bun venit în Platforma LEYA, ${firma.nume}!</h2>
        <p style="color:#334155; line-height:1.6;">Contul tău izolat pe domeniul <strong>${firma.domeniu}</strong> a fost activat cu <strong>15 zile complet gratuite</strong>.</p>
        <p style="color:#334155; line-height:1.6;"><strong>Fără nicio obligație după cele 15 zile:</strong> Nu se retrage nicio sumă automat și nu ești obligat să activezi un abonament — colaborăm mai departe doar dacă ești pe deplin mulțumit de platforma LEYA.</p>
        <p style="color:#334155; line-height:1.6;">Te rugăm să verifici și să semnezi electronic Contractul de Colaborare accesând butonul de mai jos:</p>
        <p style="margin:24px 0;"><a href="${linkContract}" style="background:#059669; color:#fff; padding:13px 22px; text-decoration:none; border-radius:8px; font-weight:bold;"> Verifică și Semnează Contractul</a></p>
        <p style="font-size:12px; color:#64748b;">Echipa Platforma LEYA • Contact: leyaplatform@gmail.com</p>
      </div>`;
    trimiteEmailLeya(firma.email, 'Contract de Colaborare LEYA (15 Zile Gratuite) — ' + firma.nume, htmlContract);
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

    // Salvare tarife proprii ale firmei (vizibile apoi si in panoul Administratorului)
    app.post('/api/contracte/semneaza', function(req, res) {
    const inreg = {
      firma: req.body.firma || '',
      email: req.body.email || '',
      domeniu: req.body.domeniu || '',
      semnatar: req.body.semnatar || '',
      notificareEmail: 'leyaplatform@gmail.com',
      status: 'SEMNAT_ELECTRONIC'
    };
    arhiveazaPermanent('contracte_semnate', inreg);
    trimiteEmailLeya(inreg.email, 'Contract Semnat Electronic - Platforma LEYA (' + inreg.firma + ')', '<p>Bună ziua,</p><p>Confirmăm semnarea electronică a Contractului de Colaborare LEYA de către <strong>' + inreg.semnatar + '</strong> pentru firma <strong>' + inreg.firma + '</strong> (Domeniu: ' + inreg.domeniu + ').</p><p>Perioada de 15 zile gratuite este activă fără nicio obligație ulterioară.</p><p>Echipa LEYA • leyaplatform@gmail.com</p>');
    const gasit = cautaFirmaDupaEmail(inreg.email);
    if (gasit) {
      gasit.firma.contractSemnat = inreg;
      fs.writeFileSync(gasit.cale, JSON.stringify(gasit.firma, null, 2), 'utf8');
    }
    return res.json({ succes: true });
  });

  app.post('/api/firma/salveaza-tarife', function(req, res) {
    const email = String(req.body.email || '').trim().toLowerCase();
    const tarife = req.body.tarife || [];
    const gasit = cautaFirmaDupaEmail(email);
    if (!gasit) return res.json({ succes: false, mesaj: 'Firma nu a fost găsită.' });
    gasit.firma.tarife = tarife;
    gasit.firma.actualizatTarifeLa = new Date().toISOString();
    fs.writeFileSync(gasit.cale, JSON.stringify(gasit.firma, null, 2), 'utf8');
    arhiveazaPermanent('tarife_firme', { firma: gasit.firma.nume, email: gasit.firma.email, domeniu: gasit.firma.domeniu, tarife: tarife });
    return res.json({ succes: true, mesaj: 'Tarifele au fost salvate și sincronizate cu Administratorul!' });
  });

  // Calcul automat oferta pe baza tarifelor firmei si trimitere spre aprobare in folderul firmei
  app.post('/api/oferte/calculeaza-automat', function(req, res) {
    const emailFirma = String(req.body.emailFirma || '').trim().toLowerCase();
    const cantitate = Number(req.body.cantitate || 1);
    const serviciu = String(req.body.serviciu || 'Serviciu Standard');
    const clientRef = String(req.body.clientRef || 'Client LEYA #' + Math.floor(1000 + Math.random() * 9000));
    const gasit = cautaFirmaDupaEmail(emailFirma);
    if (!gasit) return res.json({ succes: false, mesaj: 'Firma selectată nu există.' });
    const tarifGasit = (gasit.firma.tarife || []).find(t => String(t.denumire || '').toLowerCase().includes(serviciu.toLowerCase())) || (gasit.firma.tarife || [])[0];
    const pretUnitar = tarifGasit ? Number(tarifGasit.pret || 0) : Number(req.body.pretUnitar || 0);
    const total = Math.round(pretUnitar * cantitate * 100) / 100;
    const ofertaNoua = {
      id: 'OF-' + Date.now(),
      clientRef: clientRef,
      serviciu: tarifGasit ? tarifGasit.denumire : serviciu,
      cantitate: cantitate,
      pretUnitar: pretUnitar,
      total: total,
      status: 'ASTEPTARE_APROBARE_FIRMA',
      data: new Date().toISOString()
    };
    gasit.firma.oferte = gasit.firma.oferte || [];
    gasit.firma.oferte.unshift(ofertaNoua);
    fs.writeFileSync(gasit.cale, JSON.stringify(gasit.firma, null, 2), 'utf8');
    arhiveazaPermanent('oferte_generate', Object.assign({ firma: gasit.firma.nume, emailFirma: gasit.firma.email }, ofertaNoua));
    return res.json({ succes: true, oferta: ofertaNoua });
  });

  // Aprobare oferta de catre Firma -> gata de trimis de Admin la client
  app.post('/api/oferte/aproba-firma', function(req, res) {
    const emailFirma = String(req.body.emailFirma || '').trim().toLowerCase();
    const ofertaId = String(req.body.ofertaId || '');
    const gasit = cautaFirmaDupaEmail(emailFirma);
    if (!gasit) return res.json({ succes: false, mesaj: 'Firma nu a fost găsită.' });
    const of = (gasit.firma.oferte || []).find(o => o.id === ofertaId);
    if (!of) return res.json({ succes: false, mesaj: 'Oferta nu a fost găsită.' });
    of.status = 'APROBATA_DE_FIRMA_GATA_DE_TRIMIS_CLIENT';
    of.aprobataLa = new Date().toISOString();
    fs.writeFileSync(gasit.cale, JSON.stringify(gasit.firma, null, 2), 'utf8');
    arhiveazaPermanent('oferte_aprobate', Object.assign({ firma: gasit.firma.nume, emailFirma: gasit.firma.email }, of));
    return res.json({ succes: true, oferta: of });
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

  app.post('/api/contracte/trimite-email', async (req, res) => {
    const firma = String(req.body.firma || 'Firmă Parteneră').trim();
    const email = String(req.body.email || '').trim();
    const domeniu = String(req.body.domeniu || 'GENERAL').trim();
    const link = String(req.body.link || 'https://leyaplatform.com').trim();
    const brevoKey = process.env.BREVO_API_KEY || '';
    const senderEmail = process.env.LEYA_GMAIL_USER || 'leyaplatform@gmail.com';
    if (!brevoKey) return res.json({ succes: false, mesaj: 'Lipsește BREVO_API_KEY în Railway.' });
    try {
      const r = await fetch('https://api' + '.brevo' + '.com/v3/smtp/email', {
        method: 'POST',
        headers: { 'accept': 'application/json', 'api-key': brevoKey, 'content-type': 'application/json' },
        body: JSON.stringify({
          sender: { name: 'Platforma LEYA', email: senderEmail },
          to: [{ email: email }, { email: senderEmail }],
          subject: 'Contract de Colaborare Platforma LEYA (15 Zile Gratuite) - ' + firma,
          htmlContent: '<div style="font-family:Arial,sans-serif;max-width:600px;padding:20px;border:1px solid #cbd5e1;border-radius:10px;"><h2 style="color:#0284c7;">Bun venit în Platforma LEYA, ' + firma + '!</h2><p>Beneficiați de <strong>15 zile complet gratuite</strong> fără nicio obligație ulterioară.</p><p><a href="' + link + '" style="background:#059669;color:#fff;padding:12px 20px;text-decoration:none;border-radius:8px;font-weight:bold;display:inline-block;">Deschide și Confirmă Contractul</a></p><p style="font-size:12px;color:#64748b;">Echipa Platforma LEYA • leyaplatform@gmail.com</p></div>'
        })
      });
      const txt = await r.text();
      return res.json({ succes: r.ok, status: r.status, detaliu: txt });
    } catch (e) {
      return res.json({ succes: false, mesaj: e.message });
    }
  });
module.exports = { ataseazaLeyaApi: ataseazaLeyaApi, salveazaFirmaIzolata: salveazaFirmaIzolata };







