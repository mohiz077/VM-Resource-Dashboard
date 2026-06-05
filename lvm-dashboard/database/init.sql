-- Create Users Table
CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    username VARCHAR(50) UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create VMs Table
CREATE TABLE IF NOT EXISTS virtual_machines (
    id SERIAL PRIMARY KEY,
    user_id INT REFERENCES users(id) ON DELETE CASCADE,
    vm_name VARCHAR(100) UNIQUE NOT NULL,
    ip_address VARCHAR(45),
    cpu_cores INT DEFAULT 1,
    ram_gb INT DEFAULT 1,
    status VARCHAR(20) DEFAULT 'creating', -- creating, running, stopped
    ssh_user VARCHAR(50) DEFAULT 'ubuntu',
    ssh_key TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);