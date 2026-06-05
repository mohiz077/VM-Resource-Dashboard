# VM Management Dashboard - Technical Specification

## 1. Executive Summary
The VM Management Dashboard is a lightweight, secure web application designed to create and manage Canonical Multipass VMs locally. Built specifically for constrained host environments, the system enforces strict resource limits (max 2GB RAM, 1 CPU core per VM) to ensure host stability. The backend will interact securely with the Multipass CLI using Node.js, while all VM state and metadata will be persisted in a Dockerized PostgreSQL database.

## 2. Requirements

### Functional Requirements
- **VM Creation**: Provide a `POST /api/vms/create` endpoint to provision new Multipass VMs.
- **VM Listing**: Provide a `GET /api/vms` endpoint to retrieve a list of all managed VMs and their details.
- **Data Persistence**: Store VM metadata (Name, IP Address, Allocated CPUs, Allocated Memory, and Status) in a PostgreSQL database.
- **Resource Validation**: The backend must proactively reject any VM creation request that exceeds 2GB of RAM or 1 CPU core.

### Non-Functional Requirements
- **Host Constraints (CRITICAL)**: The host laptop has 8GB RAM and a 2-core CPU. The system must strictly enforce limits to prevent host freezing or crashes.
- **Security**: Strict input sanitization is mandatory to prevent Shell Command Injection when using `child_process.exec` to interact with the Multipass CLI.
- **Isolation**: The database layer must run in an isolated Docker container.

## 3. Architecture & Tech Stack

### Backend
- **Framework**: Node.js with Express.js.
- **Database**: PostgreSQL (deployed via Docker Compose).
- **ORM / Query Builder**: `pg` (node-postgres) with parameterized queries for security.
- **CLI Interaction**: Native `child_process` using strict shell character escaping and validation before executing `multipass launch`.

### API Structure
- `POST /api/vms/create`
  - **Payload**: `{ "name": "dev-node", "cpus": 1, "memory": "2G", "disk": "5G" }`
  - **Action**: Validates resource constraints, executes `multipass launch --name dev-node --cpus 1 --memory 2G`, retrieves IP, and inserts into DB.
- `GET /api/vms`
  - **Response**: `[{ "id": 1, "name": "dev-node", "ip": "192.168.64.2", "cpus": 1, "memory": "2G", "status": "Running" }]`

### Security Measures
- Regex validation for VM names (e.g., `^[a-zA-Z0-9-]+$`).
- Exact matching and integer casting for CPU counts (`cpus === 1`).
- Exact matching or parsing for memory strings to ensure they do not exceed `2G`.
- Never passing raw user input to `exec`.

## 4. State Management
- **Database as Source of Truth**: The PostgreSQL DB will track all managed VMs, maintaining metadata and the last known status.
- **Reconciliation**: While the DB holds the historical and managed state, the actual source of truth for "Running" vs "Stopped" states is the Multipass hypervisor. Future enhancements could include a background job or a wrapper around `GET /api/vms` that syncs DB state with `multipass info`.

## User Review Required
> [!IMPORTANT]
> Please review the architecture, tech stack, and API design above. Ensure the strict resource validation perfectly aligns with your host's capabilities before we proceed to coding.
