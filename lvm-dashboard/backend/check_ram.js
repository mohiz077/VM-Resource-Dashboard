const pool = require('./db');

async function check() {
    try {
        const res = await pool.query('SELECT id, vm_name, ram_gb FROM virtual_machines;');
        console.log(res.rows);
    } catch (err) {
        console.error(err);
    } finally {
        pool.end();
    }
}
check();
