import pg from 'pg';
import dotenv from 'dotenv';

dotenv.config();

const { Pool } = pg;
const connectionString = process.env.DATABASE_URL;

console.log('Initializing Database Connection Pool...');

// NeonDB typically requires SSL. We automatically configure it if sslmode=require is in the connection string.
const isNeon = connectionString && (connectionString.includes('neon.tech') || connectionString.includes('sslmode=require'));

if (isNeon) {
  console.log('✅ Connecting to NeonDB (PostgreSQL) with SSL enabled...');
} else {
  console.log('⚠️ Connecting to standard PostgreSQL (no SSL or default connection)...');
}

const pool = new Pool({
  connectionString,
  ssl: isNeon ? { rejectUnauthorized: false } : false
});

// Test the database connection and initialize the user table
export const initDb = async () => {
  try {
    const client = await pool.connect();
    console.log('🚀 Database connected successfully!');
    
    await client.query(`
      CREATE TABLE IF NOT EXISTS users (
        id VARCHAR(255) PRIMARY KEY,
        username VARCHAR(255),
        email VARCHAR(255) UNIQUE,
        first_name VARCHAR(255),
        last_name VARCHAR(255),
        synced_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);
    
    console.log('✅ "users" table initialized and verified.');
    client.release();
  } catch (error) {
    console.error('❌ Database connection or initialization failed:');
    console.error(error.message);
    console.log('\n👉 NOTE: You can run Keycloak and the frontend even without DB connection. Update your NeonDB connection string in server/.env to enable user synchronization.');
  }
};

export const query = (text, params) => pool.query(text, params);
export default pool;
