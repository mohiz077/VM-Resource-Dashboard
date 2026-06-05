const pool = require('./db');

async function migrate() {
    try {
        const query = `
            CREATE TABLE IF NOT EXISTS activity_logs (
                id SERIAL PRIMARY KEY,
                user_id INT REFERENCES users(id) ON DELETE CASCADE,
                action VARCHAR(50) NOT NULL,
                vm_name VARCHAR(100) NOT NULL,
                ram_gb FLOAT,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            );
        `;
        await pool.query(query);
        console.log('activity_logs table created successfully!');
    } catch (err) {
        console.error('Error creating activity_logs table:', err);
    } finally {
        pool.end();
    }
}

migrate();
