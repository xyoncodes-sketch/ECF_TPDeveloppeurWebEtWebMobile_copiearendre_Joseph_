// Serveur API pour Vite & Gourmand
const express = require('express');
const mysql = require('mysql2');
const path = require('path');
const bcrypt = require('bcryptjs');
const app = express();

app.use(express.json());
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'index.html'));
});

// Connexion Base de Données
const db = mysql.createPool({
    host: 'database',
    user: 'root',
    password: 'securepass',
    database: 'vite_gourmand_db',
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
});

// API: Récupérer les menus
app.get('/api/menus', (req, res) => {
    let query = `
        SELECT 
            m.id, m.title, m.description, m.price, m.min_people, m.conditions, m.stock, m.image_url,
            t.name as theme,
            d.name as diet,
            (
                SELECT JSON_ARRAYAGG(
                    JSON_OBJECT(
                        'name', dish.name, 
                        'type', dish.type,
                        'allergens', (
                            SELECT JSON_ARRAYAGG(a.name)
                            FROM dish_allergens da
                            JOIN allergens a ON a.id = da.allergen_id
                            WHERE da.dish_id = dish.id
                        )
                    )
                )
                FROM menu_dishes md
                JOIN dishes dish ON dish.id = md.dish_id
                WHERE md.menu_id = m.id
            ) as dishes
        FROM menus m
        LEFT JOIN themes t ON m.theme_id = t.id
        LEFT JOIN diets d ON m.diet_id = d.id
        WHERE 1=1
    `;

    const params = [];

    // Filters
    if (req.query.max_price) {
        query += ' AND m.price <= ?';
        params.push(req.query.max_price);
    }
    if (req.query.min_price) {
        query += ' AND m.price >= ?';
        params.push(req.query.min_price);
    }
    if (req.query.theme) {
        query += ' AND t.name = ?';
        params.push(req.query.theme);
    }
    if (req.query.diet) {
        query += ' AND d.name = ?';
        params.push(req.query.diet);
    }
    if (req.query.min_people) {
        query += ' AND m.min_people >= ?';
        params.push(req.query.min_people);
    }

    db.query(query, params, (err, results) => {
        if (err) {
            return res.status(500).json({ error: err.message });
        }
        // Ensure dishes is parsed as JSON (MySQL driver might return string)
        const formatted = results.map(row => ({
            ...row,
            dishes: typeof row.dishes === 'string' ? JSON.parse(row.dishes) : row.dishes
        }));
        res.json(formatted);
    });
});

// API: Passer une commande
app.post('/api/orders', (req, res) => {
    const { customer_name, customer_email, menu_id, quantity } = req.body;
    
    db.query(
        'INSERT INTO orders (customer_name, customer_email, menu_id, quantity) VALUES (?, ?, ?, ?)', 
        [customer_name, customer_email, menu_id, quantity], 
        (err, result) => {
            if (err) return res.status(500).json({ error: err.message });
            res.json({ success: true, orderId: result.insertId });
        }
    );
});

// API: Récupérer les commandes (Filtres pour employés)
app.get('/api/orders', (req, res) => {
    let query = 'SELECT o.*, m.title as menu_title FROM orders o JOIN menus m ON o.menu_id = m.id WHERE 1=1';
    const params = [];

    if (req.query.status) {
        query += ' AND o.status = ?';
        params.push(req.query.status);
    }
    if (req.query.client) {
        query += ' AND o.customer_name LIKE ?';
        params.push(`%${req.query.client}%`);
    }
    
    query += ' ORDER BY o.order_date DESC';

    db.query(query, params, (err, results) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(results);
    });
});

// API: Mettre à jour le statut d'une commande
app.put('/api/orders/:id/status', (req, res) => {
    const { status } = req.body;
    const { id } = req.params;

    db.query('UPDATE orders SET status = ? WHERE id = ?', [status, id], (err, result) => {
        if (err) return res.status(500).json({ error: err.message });
        
        // Simulation envoi mail pour retour matériel
        if (status === 'en attente du retour de matériel') {
            console.log(`[MAIL] Envoi à la commande #${id}: "Merci de restituer le matériel sous 10 jours ouvrés, sinon 600€ de frais seront appliqués."`);
        }

        res.json({ success: true });
    });
});

// API: Annuler une commande
app.put('/api/orders/:id/cancel', (req, res) => {
    const { reason, contact_method } = req.body;
    const { id } = req.params;

    if (!reason || !contact_method) {
        return res.status(400).json({ error: 'Motif et méthode de contact requis.' });
    }

    db.query(
        'UPDATE orders SET status = ?, cancellation_reason = ?, contact_method = ? WHERE id = ?', 
        ['annulée', reason, contact_method, id], 
        (err, result) => {
            if (err) return res.status(500).json({ error: err.message });
            res.json({ success: true });
        }
    );
});

// API: Gestion des Horaires
app.get('/api/schedules', (req, res) => {
    db.query('SELECT * FROM schedules', (err, results) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(results);
    });
});

app.put('/api/schedules/:id', (req, res) => {
    const { morning_open, morning_close, afternoon_open, afternoon_close } = req.body;
    db.query(
        'UPDATE schedules SET morning_open=?, morning_close=?, afternoon_open=?, afternoon_close=? WHERE id=?',
        [morning_open, morning_close, afternoon_open, afternoon_close, req.params.id],
        (err) => {
            if (err) return res.status(500).json({ error: err.message });
            res.json({ success: true });
        }
    );
});

// API: Supprimer un menu (Employé)
app.delete('/api/menus/:id', (req, res) => {
    db.query('DELETE FROM menus WHERE id = ?', [req.params.id], (err) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ success: true });
    });
});

// API: Inscription
app.post('/api/register', async (req, res) => {
    const { lastname, firstname, gsm, address, email, password } = req.body;

    // Password validation (10 chars, 1 special, 1 upper, 1 lower, 1 digit)
    const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[\W_]).{10,}$/;
    if (!passwordRegex.test(password)) {
        return res.status(400).json({ error: 'Le mot de passe ne respecte pas les critères de sécurité.' });
    }

    try {
        const hash = await bcrypt.hash(password, 10);
        db.query(
            'INSERT INTO users (lastname, firstname, gsm, address, email, password_hash) VALUES (?, ?, ?, ?, ?, ?)',
            [lastname, firstname, gsm, address, email, hash],
            (err, result) => {
                if (err) return res.status(500).json({ error: err.message });
                console.log(`Email de bienvenue envoyé à ${email}`); // Simulation
                res.json({ success: true });
            }
        );
    } catch (e) {
        res.status(500).json({ error: 'Erreur serveur' });
    }
});

// API: Connexion
app.post('/api/login', (req, res) => {
    const { email, password } = req.body;
    db.query('SELECT * FROM users WHERE email = ?', [email], async (err, results) => {
        if (err) return res.status(500).json({ error: err.message });
        if (results.length === 0) return res.status(401).json({ error: 'Identifiants incorrects' });

        const user = results[0];
        const match = await bcrypt.compare(password, user.password_hash);
        
        if (match) {
            const { password_hash, ...userData } = user;
            res.json({ success: true, user: userData });
        } else {
            res.status(401).json({ error: 'Identifiants incorrects' });
        }
    });
});

// API: Mot de passe oublié
app.post('/api/forgot-password', (req, res) => {
    const { email } = req.body;
    // Simulation d'envoi de mail
    console.log(`Lien de réinitialisation envoyé à ${email}`);
    res.json({ success: true, message: 'Si ce mail existe, un lien a été envoyé.' });
});

app.listen(3000, () => {
    console.log('Server running on port 3000');
});