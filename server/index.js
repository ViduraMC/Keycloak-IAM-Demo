import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import jwt from 'jsonwebtoken';
import jwksClient from 'jwks-rsa';
import { initDb, query } from './db.js';

dotenv.config();

const app = express();
const port = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

// Initialize database connection
await initDb();

// JWKS client to retrieve Keycloak's public keys dynamically for token verification
const jwksUri = `${process.env.KEYCLOAK_URL}/realms/${process.env.KEYCLOAK_REALM}/protocol/openid-connect/certs`;
const client = jwksClient({
  jwksUri: jwksUri,
  cache: true,
  rateLimit: true,
  jwksRequestsPerMinute: 10
});

// Helper function to extract signing key from JWKS
function getKey(header, callback) {
  client.getSigningKey(header.kid, function (err, key) {
    if (err) {
      console.error('Error fetching signing key from JWKS:', err);
      callback(err, null);
    } else {
      const signingKey = key.getPublicKey() || key.rsaPublicKey;
      callback(null, signingKey);
    }
  });
}

// Authentication middleware using Keycloak access token
const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ error: 'Access token required' });
  }

  // Verify the JWT token signature using the retrieved Keycloak public keys
  jwt.verify(token, getKey, { algorithms: ['RS256'] }, (err, decoded) => {
    if (err) {
      console.error('JWT Verification failed:', err.message);
      return res.status(403).json({ error: 'Invalid or expired access token' });
    }
    req.user = decoded;
    next();
  });
};

// Sync Endpoint: Upsert user details from verified Keycloak JWT into NeonDB
app.post('/api/auth/sync', authenticateToken, async (req, res) => {
  // Extract standard OIDC claims from Keycloak token
  const { sub, preferred_username, email, given_name, family_name } = req.user;

  try {
    const result = await query(
      `INSERT INTO users (id, username, email, first_name, last_name, synced_at)
       VALUES ($1, $2, $3, $4, $5, CURRENT_TIMESTAMP)
       ON CONFLICT (id) DO UPDATE 
       SET username = EXCLUDED.username,
           email = EXCLUDED.email,
           first_name = EXCLUDED.first_name,
           last_name = EXCLUDED.last_name,
           synced_at = CURRENT_TIMESTAMP
       RETURNING *`,
      [sub, preferred_username || '', email || '', given_name || '', family_name || '']
    );

    console.log(`👤 User successfully synchronized with DB: ${preferred_username || email}`);
    res.json({
      message: 'User synchronized successfully',
      user: result.rows[0]
    });
  } catch (error) {
    console.error('❌ SQL execution failed during user sync:', error.message);
    res.status(500).json({ error: 'Database sync failed', details: error.message });
  }
});

// Users Endpoint: Return all synchronized users from the database
app.get('/api/users', async (req, res) => {
  try {
    const result = await query('SELECT * FROM users ORDER BY synced_at DESC');
    res.json(result.rows);
  } catch (error) {
    console.error('❌ Failed to retrieve users from DB:', error.message);
    res.status(500).json({ error: 'Database retrieval failed', details: error.message });
  }
});

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', keycloak: jwksUri });
});

app.listen(port, () => {
  console.log(`🚀 Express backend server listening on port ${port}`);
});
