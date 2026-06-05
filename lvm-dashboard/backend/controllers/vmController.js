const { exec } = require('child_process');
const util = require('util');
const pool = require('../db');
const execPromise = util.promisify(exec);

// Regex for valid VM names (only alphanumeric and hyphens)
const VM_NAME_REGEX = /^[a-zA-Z0-9-]+$/;

exports.createVm = async (req, res) => {
    try {
        let { name, cpus, memory, disk, vm_name, user_id } = req.body;

        if (!user_id) {
            return res.status(400).json({ error: 'Missing required field: user_id' });
        }

        // If frontend sends 'vm_name' instead of 'name'
        if (vm_name && !name) {
            name = vm_name;
        }

        // Apply defaults if not provided
        if (!cpus) cpus = 1;
        if (!memory) memory = '1G';
        if (!disk) disk = '5G';

        // Validation: required fields
        if (!name || !cpus || !memory || !disk) {
            return res.status(400).json({ error: 'Missing required fields: name, cpus, memory, disk' });
        }

        // Validation: Security / Sanitization (Prevent Shell Injection)
        if (!VM_NAME_REGEX.test(name)) {
            return res.status(400).json({ error: 'Invalid VM name format. Use only alphanumeric characters and hyphens.' });
        }

        // Validation: CPU Constraints
        const parsedCpus = parseInt(cpus, 10);
        if (isNaN(parsedCpus) || parsedCpus !== 1) {
            return res.status(400).json({ error: 'Invalid CPU allocation. Strict limit: exactly 1 CPU core allowed.' });
        }

        // Validation: Memory Constraints
        // Memory format should be like '512M' or '1G' or '2G'
        if (!/^\d+[MG]$/.test(memory)) {
            return res.status(400).json({ error: 'Invalid memory format. Use suffixes like M or G (e.g., 512M, 1G, 2G).' });
        }

        if (memory.endsWith('G')) {
            const memoryValue = parseInt(memory.slice(0, -1), 10);
            if (memoryValue > 2) {
                return res.status(400).json({ error: 'Invalid memory allocation. Strict limit: Max 2G allowed.' });
            }
        } else if (memory.endsWith('M')) {
            const memoryValue = parseInt(memory.slice(0, -1), 10);
            if (memoryValue > 2048) {
                return res.status(400).json({ error: 'Invalid memory allocation. Strict limit: Max 2048M allowed.' });
            }
        }

        // Validation: Disk format
        if (!/^\d+[MG]$/.test(disk)) {
            return res.status(400).json({ error: 'Invalid disk format. Use suffixes like M or G (e.g., 5G).' });
        }

        // Resource Limit Check
        let newMemoryGb = 1.0;
        if (memory.endsWith('G')) {
            newMemoryGb = parseFloat(memory.slice(0, -1));
        } else if (memory.endsWith('M')) {
            newMemoryGb = parseFloat(memory.slice(0, -1)) / 1024.0;
        }
        newMemoryGb = parseFloat(newMemoryGb.toFixed(2));

        let newDiskGb = 5;
        if (disk.endsWith('G')) {
            newDiskGb = parseInt(disk.slice(0, -1), 10);
        }

        const sumQuery = 'SELECT SUM(ram_gb) as total_ram FROM virtual_machines WHERE user_id = $1';
        const sumResult = await pool.query(sumQuery, [user_id]);
        const currentTotalRam = parseFloat(sumResult.rows[0].total_ram || 0);

        if (currentTotalRam + newMemoryGb > 6) {
            return res.status(400).json({ error: 'Resource Limit Exceeded: Maximum 6GB RAM allowed per user.' });
        }

        // Execute multipass command safely. Inputs are thoroughly validated.
        const multipassPath = '"C:\\Program Files\\Multipass\\bin\\multipass.exe"';
        const command = `${multipassPath} launch --name ${name} --cpus ${parsedCpus} --memory ${memory} --disk ${disk}`;
        
        console.log(`Executing: ${command}`);
        const { stdout, stderr } = await execPromise(command);

        // Sometimes multipass outputs warnings to stderr, so we don't immediately fail.
        // We log it and proceed if it doesn't indicate a fatal error, but for safety:
        if (stderr && stderr.toLowerCase().includes('launch failed')) {
            console.error('Multipass stderr:', stderr);
            return res.status(500).json({ error: 'Failed to create VM in Multipass' });
        }

        // Extract IP address and status from multipass info
        const infoCommand = `${multipassPath} info ${name} --format json`;
        const { stdout: infoStdout } = await execPromise(infoCommand);
        const info = JSON.parse(infoStdout);
        const vmInfo = info.info[name];
        
        const ip = (vmInfo.ipv4 && vmInfo.ipv4.length > 0) ? vmInfo.ipv4[0] : 'Unknown';
        const status = vmInfo.state || 'Running';

        // Insert into database
        const insertQuery = `
            INSERT INTO virtual_machines (vm_name, ip_address, cpu_cores, ram_gb, status, user_id, ssh_user, disk_gb)
            VALUES ($1, $2, $3, $4, $5, $6, 'ubuntu', $7)
            RETURNING *;
        `;
        const values = [name, ip, parsedCpus, newMemoryGb, status, user_id, newDiskGb];
        
        const result = await pool.query(insertQuery, values);

        // Log Activity
        const activityQuery = `
            INSERT INTO activity_logs (user_id, action, vm_name, ram_gb)
            VALUES ($1, 'CREATED', $2, $3);
        `;
        await pool.query(activityQuery, [user_id, name, newMemoryGb]);

        return res.status(201).json(result.rows[0]);
    } catch (error) {
        console.error('Error creating VM:', error);
        return res.status(500).json({ error: 'Internal Server Error', details: error.message });
    }
};

exports.getVms = async (req, res) => {
    try {
        const { user_id } = req.query;
        let query, values;
        if (user_id) {
            query = 'SELECT * FROM virtual_machines WHERE user_id = $1 ORDER BY id ASC;';
            values = [user_id];
        } else {
            query = 'SELECT * FROM virtual_machines ORDER BY id ASC;';
            values = [];
        }
        const result = await pool.query(query, values);
        return res.status(200).json(result.rows);
    } catch (error) {
        console.error('Error fetching VMs:', error);
        return res.status(500).json({ error: 'Internal Server Error' });
    }
};

exports.deleteVm = async (req, res) => {
    try {
        const { id } = req.params;

        // 1. Get the VM details from db
        const selectQuery = 'SELECT * FROM virtual_machines WHERE id = $1;';
        const selectResult = await pool.query(selectQuery, [id]);

        if (selectResult.rows.length === 0) {
            return res.status(404).json({ error: 'VM not found' });
        }

        const vm = selectResult.rows[0];
        const name = vm.vm_name; // Use vm_name from virtual_machines

        // 2. Delete from Multipass
        const multipassPath = '"C:\\Program Files\\Multipass\\bin\\multipass.exe"';
        try {
            // Delete command
            const deleteCommand = `${multipassPath} delete ${name}`;
            console.log(`Executing: ${deleteCommand}`);
            await execPromise(deleteCommand);

            // Purge command
            const purgeCommand = `${multipassPath} purge`;
            console.log(`Executing: ${purgeCommand}`);
            await execPromise(purgeCommand);
        } catch (mpError) {
            console.warn(`Multipass deletion failed/warning for ${name}:`, mpError.message);
            // We proceed to delete from DB anyway so the user doesn't get stuck if Multipass state is out of sync.
        }

        // 3. Delete from DB
        const deleteQuery = 'DELETE FROM virtual_machines WHERE id = $1 RETURNING *;';
        await pool.query(deleteQuery, [id]);

        // Log Activity
        const activityQuery = `
            INSERT INTO activity_logs (user_id, action, vm_name, ram_gb)
            VALUES ($1, 'DELETED', $2, $3);
        `;
        await pool.query(activityQuery, [vm.user_id, vm.vm_name, vm.ram_gb]);

        return res.status(200).json({ message: 'VM deleted successfully', vm });
    } catch (error) {
        console.error('Error deleting VM:', error);
        return res.status(500).json({ error: 'Internal Server Error', details: error.message });
    }
};

exports.updatePassword = async (req, res) => {
    try {
        const { id } = req.params;
        const { password } = req.body;

        if (!password) {
            return res.status(400).json({ error: 'Password is required' });
        }

        const selectQuery = 'SELECT * FROM virtual_machines WHERE id = $1;';
        const selectResult = await pool.query(selectQuery, [id]);

        if (selectResult.rows.length === 0) {
            return res.status(404).json({ error: 'VM not found' });
        }

        const vm = selectResult.rows[0];
        const name = vm.vm_name;

        // Update password in Multipass VM
        const multipassPath = '"C:\\Program Files\\Multipass\\bin\\multipass.exe"';
        const command = `${multipassPath} exec ${name} -- sudo bash -c "echo 'ubuntu:${password}' | chpasswd"`;
        
        console.log(`Executing: ${command}`);
        await execPromise(command);

        // Update password in DB
        const updateQuery = 'UPDATE virtual_machines SET ssh_key = $1 WHERE id = $2 RETURNING *;';
        const updateResult = await pool.query(updateQuery, [password, id]);

        return res.status(200).json({ message: 'Password updated successfully', vm: updateResult.rows[0] });
    } catch (error) {
        console.error('Error updating password:', error);
        return res.status(500).json({ error: 'Internal Server Error', details: error.message });
    }
};

exports.getActivityLogs = async (req, res) => {
    try {
        const { user_id } = req.params;
        const query = 'SELECT * FROM activity_logs WHERE user_id = $1 ORDER BY created_at DESC;';
        const result = await pool.query(query, [user_id]);
        return res.status(200).json(result.rows);
    } catch (error) {
        console.error('Error fetching activity logs:', error);
        return res.status(500).json({ error: 'Internal Server Error', details: error.message });
    }
};
