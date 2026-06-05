const pool = require('./db');

async function test() {
    try {
        const res = await pool.query("INSERT INTO virtual_machines (vm_name, ip_address, cpu_cores, ram_gb, status, user_id, ssh_user, disk_gb) VALUES ('Test-VM', '127.0.0.1', 1, 0.5, 'running', 1, 'ubuntu', 4) RETURNING *;");
        console.log(res.rows[0]);
    } catch (err) {
        console.error(err);
    } finally {
        pool.end();
    }
}
test();
