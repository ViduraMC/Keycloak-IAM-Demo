# Setup and Integration Guide

This guide walks you through setting up Keycloak in Docker, configuring Google Social Login (OAuth 2.0), provisioning a NeonDB Postgres database, and running the full-stack React + Express application.

---

## 📋 Prerequisites
Ensure you have the following installed on your machine:
* **Docker & Docker Compose** (to run Keycloak & Mailpit)
* **Node.js (v18+) & npm** (to run the React frontend and Express backend)
* A web browser (Google Chrome or Firefox recommended for testing SSO)

---

## 🚀 Step 1: Boot the Infrastructure (Keycloak & Mailpit)

First, let's start Keycloak and Mailpit. From the root directory of your workspace, open a terminal (PowerShell or Git Bash) and run:

```powershell
docker compose up -d
```

This starts two containers:
1. **Keycloak** on `http://localhost:8080` (OIDC Identity Provider)
2. **Mailpit** on `http://localhost:8025` (local SMTP testing server)

*Keycloak will automatically import our configuration from `keycloak-import/realm-export.json` on startup.*

---

## 🔑 Step 2: Configure Google Social Login

To allow users to sign in with Google, you need to obtain OAuth credentials.

### A. Google Cloud Console Setup
1. Go to the [Google Cloud Console](https://console.cloud.google.com/).
2. Log in with your Google account.
3. Click the project dropdown in the top bar and select **New Project**. Name it `Keycloak-IAM-Demo` and click **Create**.
4. Go to **APIs & Services** > **OAuth consent screen** via the left sidebar.
5. Select **External** and click **Create**.
6. Fill in the required fields:
   * **App name**: `Nexus IAM Portal`
   * **User support email**: *Your Gmail address*
   * **Developer contact information**: *Your Gmail address*
   * Click **Save and Continue** (skip Scopes and Test Users by clicking **Save and Continue** until you are back at the dashboard).
7. Go to **APIs & Services** > **Credentials**.
8. Click **+ Create Credentials** at the top, and select **OAuth client ID**.
9. Select **Web application** as the Application type.
10. Under **Authorized redirect URIs**, click **ADD URI** and paste this exact address:
    ```text
    http://localhost:8080/realms/demo-realm/broker/google/endpoint
    ```
11. Click **Create**.
12. Copy the **Client ID** and **Client Secret** displayed in the popup.

### B. Add Credentials in Keycloak
1. Open the Keycloak Admin Console at [http://localhost:8080/admin](http://localhost:8080/admin).
2. Log in with the default credentials:
   * **Username**: `admin`
   * **Password**: `admin`
3. Hover over the dropdown in the top-left corner and ensure **demo-realm** is selected (do not configure this in the `master` realm).
4. Click **Identity Providers** in the left sidebar menu.
5. Click on **Google** in the provider list.
6. Under the settings tab, locate the fields for **Client ID** and **Client Secret**.
7. Paste your copied credentials from the Google Cloud Console.
8. Scroll down and click **Save**.

---

## 💾 Step 3: Set Up NeonDB & User Sync

We will now connect our Express backend to **NeonDB** so that registered Keycloak users are synced to your database in real-time.

### A. Create a NeonDB Database
1. Go to [Neon.tech](https://neon.tech/) and sign up or sign in.
2. Click **Create a Project**.
3. Set your project details:
   * **Project Name**: `keycloak-demo-sync`
   * **PostgreSQL Version**: `PostgreSQL 16`
   * **Region**: *Select the region closest to you*
4. Click **Create Project**.
5. Once created, copy the **Connection String** shown in the dashboard. Choose **Node.js** or **Connection String** from the connection details.
   * *Example string format:* `postgresql://username:password@ep-cool-feather-a5xxxxxx.us-east-2.aws.neon.tech/neondb?sslmode=require`

### B. Configure and Launch the Backend Server
1. Go to the `server/` directory in your workspace.
2. Open the `.env` file.
3. Replace the `DATABASE_URL` value with your copied NeonDB connection string:
   ```env
   PORT=5000
   DATABASE_URL=postgresql://[user]:[password]@[host]/[dbname]?sslmode=require
   KEYCLOAK_URL=http://localhost:8080
   KEYCLOAK_REALM=demo-realm
   ```
4. Open a new terminal window in the `server` directory and run:
   ```powershell
   npm install
   npm run dev
   ```
5. The server will launch on port `5000`. It connects to NeonDB, verifies SSL, and **automatically creates the `users` table** in your database if it does not exist.
   * *You should see standard logs stating:* `🚀 Express backend server listening on port 5000` and `✅ "users" table initialized and verified.`

---

## 🖥️ Step 4: Run the Client App

Finally, launch the React frontend web application.

1. Open a new terminal in the root directory (where `package.json` is located).
2. Run the following commands to install dependencies and start the Vite dev server:
   ```powershell
   npm install
   npm run dev
   ```
3. Open [http://localhost:5173](http://localhost:5173) in your web browser.

---

## 🧪 Step 5: Verify the Features

Here is how to test each required functionality:

### 1. Multi-Factor Authentication (OTP Code)
1. On the client homepage ([http://localhost:5173](http://localhost:5173)), click **Authenticate via Keycloak**.
2. Keycloak redirects you to the login screen. Log in with the pre-created test user:
   * **Username**: `demo-user`
   * **Password**: `password123`
3. Because the user is configured to require OTP on first login, Keycloak will display a **Mobile Authenticator Setup** screen with a **QR Code**.
4. Open an Authenticator app on your phone (Google Authenticator, Authy, Microsoft Authenticator, or 2FAS).
5. Scan the QR code, name the account, and type the 6-digit **OTP Code** shown on your phone into the Keycloak page.
6. Click **Submit** to verify.

### 2. User Database Synchronization (NeonDB)
1. After submitting the OTP code, Keycloak redirects you back to our React application.
2. The React client automatically sends the OIDC access token to our Express backend.
3. The backend validates the token, extracts the profile (ID, Email, Names), and performs an `UPSERT` on NeonDB.
4. On the React dashboard, you will see a badge saying **Synced to NeonDB** and you will see `demo-user` listed under the **NeonDB Synced Users** table!
5. Open your NeonDB dashboard SQL editor and run `SELECT * FROM users;` to verify the user record is saved in your remote database.

### 3. Single Sign-On (SSO)
1. Once logged in on the dashboard, click the **Launch SSO Window** button in the "Test Single Sign-On" card.
2. This opens the React app in a new browser tab/window.
3. Because Keycloak has placed an active SSO cookie in the browser, clicking **Authenticate via Keycloak** in the new tab will log you in **instantly** without asking for your password or OTP code again.

### 4. Google Sign-In
1. On the dashboard, click **Log Out** to clear the session.
2. Click **Authenticate via Keycloak** again.
3. On the Keycloak login screen, you will now see a **Google** button under the login form (provided you completed Step 2).
4. Click **Google** and authenticate with any Google account.
5. Upon redirect back to the React app, you will see your Google Account username and email.
6. The Express server will validate the Google-signed token and sync this new user to your **NeonDB** database as well!
