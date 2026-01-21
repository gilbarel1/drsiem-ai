# 🧠 DrSIEM.ai  

**Autonomous Multi-Agent System for SIEM Rule Automation and Optimization**

---

## 🔍 Overview

**DrSIEM.ai** is a **multi-agent system (MAS)** that automates the lifecycle of **Security Information and Event Management (SIEM)** rules.  
The system coordinates specialized AI agents to handle rule generation, optimization, translation, and explainability — transforming manual, time-consuming security operations into an adaptive and intelligent workflow.

---

## 🎯 Objectives

- Automate SIEM rule creation, optimization, and translation.
- Integrate **Cyber Threat Intelligence (CTI)** feeds into rule workflows.
- Reduce false positives and improve detection accuracy.
- Provide **explainable results** and analyst-friendly interaction.
- Support cross-platform SIEM deployment (Splunk, QRadar).

---

## ⚙️ System Architecture

The system is built as a **multi-agent microservices framework**, managed by a central **Orchestrator**.

**Main Components:**

| Agent                    | Function                                                     |
| ------------------------ | ------------------------------------------------------------ |
| **CTI Agent**            | Receives CTI data and automatically generates corresponding SIEM detection rules. |
| **RuleGen Agent**        | Generates detection rules based on MITRE ATT&CK Tactics, Techniques and Procedures (TTPs). |
| **Optimizer Agent**      | Analyzes a given SIEM rule against an existing rule repository to identify redundancy or overlap. |
| **Translator Agent**     | Converts SIGMA rules into Splunk SPL and QRadar AQL and vice versa. |
| **TTP Agent**            | Maps a given SIEM rule to its relevant MITRE ATT&CK TTPs.    |
| **Orchestrator**         | Routes user requests and coordinates agents through APIs or message queues. |
| **Frontend (Dashboard)** | React-based UI for rule management, visualization, and testing. |


## Quick Start

Follow these steps to get the project up and running.

### 1. Install Dependencies
From the root directory, run:
```bash
bun install
```

### 2. Set Up the Database
We use Postgres via Docker.
1. Navigate to the `postgres` directory.
2. Create a `.env` file and set your `POSTGRES_PASSWORD`.
3. Start the database:
   ```bash
   docker compose up -d
   ```

### 3. Configure Environment Variables
You'll need to set up `.env` files for both the backend and frontend.

**Backend (`/backend/.env`):**
Copy the example and fill in your keys:
```bash
cp backend/.env.example backend/.env
```
*Make sure to set `DATABASE_URL` (e.g., `postgresql://admin:YOUR_PASSWORD@localhost:5432/dr-siem`).*

**Frontend (`/frontend/.env`):**
Create a new `.env` file and add:
```env
VITE_BACKEND_URL=http://localhost:3002
VITE_FRONTEND_URL=http://localhost:3003
```

### 4. Push Database Schema
Sync your database schema using Drizzle:
```bash
cd backend
bunx drizzle-kit push
```

### 5. Run the Project
You can run everything at once from the root:
```bash
bun dev
```

Alternatively, you can run them individually:
- **Backend**: `cd backend && bun dev`
- **Frontend**: `cd frontend && bun dev`

---


