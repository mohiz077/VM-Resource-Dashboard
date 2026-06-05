const pool = require('./db');

async function fix() {
    try {
        await pool.query('ALTER TABLE virtual_machines ALTER COLUMN ram_gb TYPE FLOAT;');
        await pool.query('ALTER TABLE virtual_machines ADD COLUMN IF NOT EXISTS disk_gb INT DEFAULT 5;');
        console.log('Database schema updated successfully.');
    } catch (err) {
        console.error('Error updating schema:', err);
    } finally {
        pool.end();
    }
}

fix();
