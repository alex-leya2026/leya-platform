const express = require('express');
const app = express();

app.use(express.json());
app.use(express.static('.')); // Permite browserului sa vada fisierele HTML/CSS din folder

// BAZA DE DATE SIMULATĂ (Datele pentru testare)
const utilizatoriSimulati = [
    { email: 'patron@construct.ro', parola: '123456', firma: 'Firma Constructii SRL' }
];

// 1. ENDPOINT PENTRU CONECTARE (LOGIN)
app.post('/api/auth/login', (req, res) => {
    const { email, parola } = req.body;
    const utilizator = utilizatoriSimulati.find(u => u.email === email && u.parola === parola);
    
    if (utilizator) {
        return res.json({ 
            succes: true, 
            mesaj: `Autentificare reusita! Bine ai venit in LEYA, ${utilizator.firma}.` 
        });
    } else {
        return res.status(401).json({ 
            succes: false, 
            mesaj: "E-mail sau parola incorecta. Te rugam sa verifici datele." 
        });
    }
});

// 2. ENDPOINT PENTRU RESETARE PAROLĂ ("Am uitat parola")
app.post('/api/auth/forgot-password', (req, res) => {
    const { email } = req.body;
    console.log(`[LEYA SECURITATE]: S-a cerut resetarea parolei pentru: ${email}`);
    return res.json({ 
        succes: true, 
        mesaj: "Daca e-mailul exista in LEYA, un link securizat de resetare a fost trimis!" 
    });
});

// 3. ENDPOINT PENTRU DECIZIA PATRONULUI (Aproba sau Mai trebuie lucrat)
app.post('/api/oferta/:idCerere/decizie', (req, res) => {
    const idCerere = req.params.idCerere;
    const actiunePatron = req.body.actiune; // 'TRIMITE_CLIENT' sau 'REVIZUIRE'

    console.log(`[LEYA Log]: Procesam cererea #${idCerere} cu actiunea: ${actiunePatron}`);

    if (actiunePatron === 'TRIMITE_CLIENT') {
        return res.json({ 
            succes: true, 
            mesaj: `Oferta #${idCerere} a fost aprobata de dumneavoastra si expediata automat prin PDF catre client!` 
        });
    } 
    
    if (actiunePatron === 'REVIZUIRE') {
        return res.json({ 
            succes: true, 
            mesaj: `Oferta #${idCerere} a fost trimisa la revizuire. Campurile au fost deblocate pentru a putea lucra din nou pe ea.` 
        });
    }

    res.status(400).json({ succes: false, mesaj: "Actiune necunoscuta." });
});

// PORNIREA FIXĂ PE PORTUL 8080
app.listen(8080, () => {
    console.log(`🚀 Serverul platformei LEYA ruleaza cu succes pe http://127.0.0.1:8080`);
});
     