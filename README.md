# Nexus IAM - Keycloak OIDC & NeonDB Synchronization Portal

Nexus IAM is a full-stack premium OIDC Identity and Access Management (IAM) demonstration. It showcases seamless integration of **Keycloak** (OIDC Identity Provider) with a React single-page application, an Express.js backend, and a **Neon PostgreSQL** database.

The application allows users to authenticate securely, configures Multi-Factor Authentication (OTP/TOTP) and Google Social Login, and automatically synchronizes profile details into a NeonDB PostgreSQL database on successful login.

---

## 🚀 Key Features

*   **Secure OIDC Authentication**: Built-in authentication using standard Keycloak OIDC flow (`keycloak-js`).
*   **Multi-Factor Authentication (MFA/TOTP)**: Enforced required actions on user login to prompt Google Authenticator / FreeOTP setup.
*   **Google Social Login**: Pre-integrated Google Sign-In Identity Provider configuration.
*   **NeonDB User Synchronization**: Automated backend synchronization to Neon PostgreSQL on login using verified JWT token signatures.
*   **Real-time Synced Users Table**: Interactive table to view users stored inside the Neon database.
*   **Single Sign-On (SSO)**: Test SSO sessions directly across multiple windows.
*   **Local Mail Capturing**: Fully integrated local Mailpit service to capture emails sent by Keycloak (e.g., reset passwords).

---

## 🛠️ Architecture & Tech Stack

```mermaid
graph TD
    Client[React Client - localhost:5173] <-->|OIDC Auth / Token| Keycloak[Keycloak IDP - localhost:8080]
    Client -->|HTTP GET/POST + JWT Bearer| Backend[Express Backend - localhost:5000]
    Backend -->|JWT Signature Verify| Keycloak
    Backend <-->|SQL Sync / Fetch| NeonDB[(Neon PostgreSQL Cloud DB)]
    Keycloak -->|SMTP | Mailpit[Mailpit Mail Server - localhost:8025]
```

### Frontend
*   **React** (built with **Vite**)
*   **Keycloak JS** client adapter
*   **Lucide React** icons
*   **Vanilla CSS** styled with glassmorphic, premium tech aesthetics (dark mode)

### Backend
*   **Node.js & Express.js**
*   `jsonwebtoken` & `jwks-rsa` for dynamic JWKS signature validation against Keycloak
*   `pg` (node-postgres) for PostgreSQL connections

### Infrastructure & External Services
*   **Docker & Docker Compose** (Keycloak & Mailpit)
*   **NeonDB** Serverless PostgreSQL

---

## 📦 Project Structure

```
├── docker-compose.yml          # Container configuration for Keycloak & Mailpit
├── keycloak-import/
│   └── realm-export.json       # Pre-configured demo-realm export
├── scripts/
│   ├── fix-keycloak-client.mjs # Script to patch post-logout redirect URIs in Keycloak
│   └── check-user-otp.mjs      # Script to enforce TOTP/MFA for demo-user
├── server/
│   ├── index.js                # Express app & token validation middleware
│   ├── db.js                   # Postgres database pool & table initialization
│   ├── package.json            # Node backend dependencies
│   └── .env.example            # Environment template for secrets
├── src/
│   ├── App.jsx                 # React main dashboard
│   ├── index.css               # Premium CSS design styles
│   └── main.jsx                # React Entry point
├── index.html                  # HTML entry with font imports
├── vite.config.js              # Vite application config
├── setup_guide.md              # Offline setup instructions
└── README.md                   # Project overview & quickstart
```

---

## 🚦 Getting Started & Run Guide

### Prerequisites
1.  **Docker Desktop** installed and running.
2.  **Node.js (v18+)** installed.
3.  A **Neon Database** account.

### Step 1: Start Docker Services
Bring up Keycloak and Mailpit containers:
```bash
docker compose up -d
```

### Step 2: Configure Client Rules
Initialize your local Keycloak container with correct redirect and required actions:
```bash
node scripts/fix-keycloak-client.mjs
node scripts/check-user-otp.mjs
```

### Step 3: Configure Express Backend
1.  Navigate to the `server` directory:
    ```bash
    cd server
    ```
2.  Create your local `.env` configuration file:
    ```bash
    cp .env.example .env
    ```
3.  Open the newly created `.env` file and replace the `DATABASE_URL` with your actual **Neon Database connection string**.
4.  Install dependencies and start the backend development server:
    ```bash
    npm install
    npm run dev
    ```

### Step 4: Configure & Start React Client
1.  Return to the root directory and install dependencies:
    ```bash
    cd ..
    npm install
    ```
2.  Start the client application:
    ```bash
    npm run dev
    ```
3.  Open your browser and navigate to **[http://localhost:5173](http://localhost:5173)**.

---

## 🛡️ Authentication Credentials

*   **Keycloak Admin Portal**: [http://localhost:8080](http://localhost:8080) (Credentials: `admin` / `admin`)
*   **Mailpit SMTP Portal**: [http://localhost:8025](http://localhost:8025)
*   **Demo User Account**:
    *   *Username*: `demo-user`
    *   *Password*: `demo-pass`
    *   *(Will prompt to set up Google Authenticator TOTP on first login)*
