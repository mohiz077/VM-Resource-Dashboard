const pool = require('../db');

exports.signup = async (req, res) => {
    try {
        const { username, password } = req.body;
        if (!username || !password) {
            return res.status(400).json({ error: 'Username and password are required' });
        }

        // Simple auth without JWT as requested
        const insertQuery = `
            INSERT INTO users (username, password_hash)
            VALUES ($1, $2)
            RETURNING id, username;
        `;
        const result = await pool.query(insertQuery, [username, password]);
        
        return res.status(201).json({ user: result.rows[0] });
    } catch (error) {
        if (error.code === '23505') { // unique violation in postgres
            return res.status(400).json({ error: 'Username already exists' });
        }
        console.error('Error during signup:', error);
        return res.status(500).json({ error: 'Internal Server Error' });
    }
};

exports.login = async (req, res) => {
    try {
        const { username, password } = req.body;
        if (!username || !password) {
            return res.status(400).json({ error: 'Username and password are required' });
        }

        const query = 'SELECT * FROM users WHERE username = $1;';
        const result = await pool.query(query, [username]);

        if (result.rows.length === 0) {
            return res.status(401).json({ error: 'Invalid credentials' });
        }

        const user = result.rows[0];
        // Simple password check without bcrypt as per request (or simple matching)
        if (user.password_hash !== password) {
            return res.status(401).json({ error: 'Invalid credentials' });
        }

        return res.status(200).json({ user: { id: user.id, username: user.username } });
    } catch (error) {
        console.error('Error during login:', error);
        return res.status(500).json({ error: 'Internal Server Error' });
    }
};
