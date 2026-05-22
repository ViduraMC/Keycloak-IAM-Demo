import React, { useState, useEffect } from 'react';
import Keycloak from 'keycloak-js';
import { 
  Shield, 
  Database, 
  Chrome, 
  Mail, 
  ExternalLink, 
  CheckCircle, 
  Copy, 
  RefreshCw, 
  LogOut, 
  User, 
  Lock, 
  ArrowRight,
  Server
} from 'lucide-react';

// Setup Keycloak instance
const keycloakConfig = {
  url: 'http://localhost:8080',
  realm: 'demo-realm',
  clientId: 'demo-client'
};

const keycloakInstance = new Keycloak(keycloakConfig);
let isKeycloakInitialized = false;

function App() {
  const [keycloak, setKeycloak] = useState(null);
  const [authenticated, setAuthenticated] = useState(!!sessionStorage.getItem('kc_token'));
  const [userInfo, setUserInfo] = useState(null);
  const [tokenParsed, setTokenParsed] = useState(null);
  const [dbUsers, setDbUsers] = useState([]);
  const [syncStatus, setSyncStatus] = useState('idle'); // 'idle', 'syncing', 'success', 'failed'
  const [tokenCopied, setTokenCopied] = useState(false);
  const [isLoadingUsers, setIsLoadingUsers] = useState(false);

  useEffect(() => {
    // If Keycloak has already been initialized (e.g. React StrictMode double rendering),
    // skip the init call and just set the React state variables.
    if (isKeycloakInitialized) {
      setKeycloak(keycloakInstance);
      setAuthenticated(keycloakInstance.authenticated);
      setTokenParsed(keycloakInstance.tokenParsed);
      if (keycloakInstance.authenticated) {
        // Update stored tokens
        sessionStorage.setItem('kc_token', keycloakInstance.token);
        sessionStorage.setItem('kc_idToken', keycloakInstance.idToken);
        sessionStorage.setItem('kc_refreshToken', keycloakInstance.refreshToken);

        keycloakInstance.loadUserInfo().then(profile => {
          setUserInfo(profile);
          syncUserWithDatabase(keycloakInstance.token, profile);
        });
      }
      return;
    }

    isKeycloakInitialized = true;

    // Retrieve stored tokens if they exist in sessionStorage (fixes page refresh redirect issue)
    const token = sessionStorage.getItem('kc_token');
    const idToken = sessionStorage.getItem('kc_idToken');
    const refreshToken = sessionStorage.getItem('kc_refreshToken');

    // Initialize Keycloak
    keycloakInstance.init({
      onLoad: 'check-sso',
      token: token || undefined,
      idToken: idToken || undefined,
      refreshToken: refreshToken || undefined,
      silentCheckSsoRedirectUri: window.location.origin + '/silent-check-sso.html',
      pkceMethod: 'S256',
      checkLoginIframe: false
    })
    .then(auth => {
      setKeycloak(keycloakInstance);
      setAuthenticated(auth);
      if (auth) {
        // Save/update tokens in sessionStorage
        sessionStorage.setItem('kc_token', keycloakInstance.token);
        sessionStorage.setItem('kc_idToken', keycloakInstance.idToken);
        sessionStorage.setItem('kc_refreshToken', keycloakInstance.refreshToken);

        setTokenParsed(keycloakInstance.tokenParsed);
        // Load User Details from OIDC Profile
        keycloakInstance.loadUserInfo().then(profile => {
          setUserInfo(profile);
          // Perform automatic sync with backend DB (NeonDB)
          syncUserWithDatabase(keycloakInstance.token, profile);
        });
      } else {
        // Clear stored tokens if Keycloak says we are not authenticated
        sessionStorage.removeItem('kc_token');
        sessionStorage.removeItem('kc_idToken');
        sessionStorage.removeItem('kc_refreshToken');
      }
    })
    .catch(err => {
      console.error('Error initializing Keycloak:', err);
      isKeycloakInitialized = false; // Reset flag on failure
      setAuthenticated(false);
      sessionStorage.removeItem('kc_token');
      sessionStorage.removeItem('kc_idToken');
      sessionStorage.removeItem('kc_refreshToken');
    });

    // Set up token refresh interval to keep the OIDC session alive and tokens updated
    const interval = setInterval(() => {
      if (keycloakInstance.authenticated) {
        keycloakInstance.updateToken(70).then(refreshed => {
          if (refreshed) {
            console.log('Token refreshed successfully');
            sessionStorage.setItem('kc_token', keycloakInstance.token);
            sessionStorage.setItem('kc_idToken', keycloakInstance.idToken);
            sessionStorage.setItem('kc_refreshToken', keycloakInstance.refreshToken);
            setTokenParsed(keycloakInstance.tokenParsed);
          }
        }).catch(err => {
          console.error('Failed to refresh token:', err);
        });
      }
    }, 60000); // Check every 60s

    return () => clearInterval(interval);
  }, []);

  // Sync authenticated user with database via Node.js Express server
  const syncUserWithDatabase = async (token, profile) => {
    setSyncStatus('syncing');
    try {
      const response = await fetch('http://localhost:5000/api/auth/sync', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });
      if (response.ok) {
        setSyncStatus('success');
        fetchDbUsers();
      } else {
        setSyncStatus('failed');
      }
    } catch (err) {
      console.error('Database Sync Failed:', err);
      setSyncStatus('failed');
    }
  };

  // Fetch all users synchronized in NeonDB
  const fetchDbUsers = async () => {
    setIsLoadingUsers(true);
    try {
      const response = await fetch('http://localhost:5000/api/users');
      if (response.ok) {
        const users = await response.json();
        setDbUsers(users);
      }
    } catch (err) {
      console.error('Failed to fetch users from NeonDB backend:', err);
    } finally {
      setIsLoadingUsers(false);
    }
  };

  const handleLogin = () => {
    console.log('Initiating Keycloak Login with:', keycloakInstance);
    keycloakInstance.login();
  };

  const handleLogout = () => {
    console.log('Initiating Keycloak Logout with:', keycloakInstance);
    // Clear all stored session tokens to prevent automatic login on next load
    sessionStorage.removeItem('kc_token');
    sessionStorage.removeItem('kc_idToken');
    sessionStorage.removeItem('kc_refreshToken');
    keycloakInstance.logout({ redirectUri: window.location.origin });
  };

  const copyToken = () => {
    if (keycloak && keycloak.token) {
      navigator.clipboard.writeText(keycloak.token);
      setTokenCopied(true);
      setTimeout(() => setTokenCopied(false), 2000);
    }
  };

  const testSSO = () => {
    window.open(window.location.href, '_blank');
  };

  return (
    <div className="container">
      {/* Top Header */}
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2.5rem', flexWrap: 'wrap', gap: '1rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div style={{ background: 'linear-gradient(135deg, var(--accent-purple) 0%, var(--accent-cyan) 100%)', padding: '10px', borderRadius: '12px', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 0 20px rgba(0,255,204,0.15)' }}>
            <Shield size={28} color="white" />
          </div>
          <div>
            <h1 style={{ fontSize: '1.75rem', fontFamily: 'Outfit, sans-serif', fontWeight: 700, letterSpacing: '-0.5px' }}>
              NEXUS <span className="gradient-text">IAM</span>
            </h1>
            <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>Keycloak OIDC + NeonDB Sync Portal</p>
          </div>
        </div>
      </header>

      {/* Main Workspace */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
        
        {/* Landing Panel if not Logged In */}
        {!authenticated ? (
          <div className="glass-panel" style={{ padding: '3.5rem 2rem', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1.5rem', background: 'radial-gradient(ellipse at center, rgba(168, 85, 247, 0.05) 0%, transparent 70%), var(--card-bg)' }}>
            <div style={{ position: 'relative' }}>
              <div style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, filter: 'blur(20px)', background: 'linear-gradient(135deg, var(--accent-purple), var(--accent-cyan))', opacity: 0.3, borderRadius: '50%' }}></div>
              <div className="float-animation" style={{ background: 'hsl(222, 47%, 12%)', border: '1px solid rgba(255,255,255,0.1)', padding: '24px', borderRadius: '50%', display: 'flex', justifyContent: 'center', alignItems: 'center', width: '90px', height: '90px', position: 'relative' }}>
                <Lock size={42} color="var(--accent-cyan)" />
              </div>
            </div>
            
            <h2 style={{ fontSize: '2.5rem', fontFamily: 'Outfit, sans-serif', fontWeight: 800, maxWidth: '650px', lineHeight: 1.2 }}>
              Identity & Access Management with <span className="gradient-text">Keycloak</span> & <span className="gradient-text">NeonDB</span>
            </h2>
            <p style={{ color: 'var(--text-secondary)', maxWidth: '580px', fontSize: '1.05rem', lineHeight: 1.6 }}>
              Secure your apps using OpenID Connect (OIDC). Experience Single Sign-On (SSO), Multi-Factor Authentication (OTP), and Google Social Login. Synchronize authenticated profiles to a Neon PostgreSQL database automatically on login.
            </p>
            
            <div style={{ display: 'flex', gap: '12px', marginTop: '1rem', flexWrap: 'wrap', justifyContent: 'center' }}>
              <button className="btn-primary" onClick={handleLogin}>
                Authenticate via Keycloak
                <ArrowRight size={18} />
              </button>
            </div>

            {/* Status Section for Local Stack */}
            <div style={{ display: 'flex', gap: '20px', marginTop: '2rem', flexWrap: 'wrap', justifyContent: 'center', fontSize: '0.85rem', color: 'var(--text-muted)' }}>
              <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <Server size={14} color="var(--accent-purple)" />
                Keycloak Server: <a href="http://localhost:8080" target="_blank" rel="noreferrer" style={{ color: 'inherit', textDecoration: 'underline' }}>http://localhost:8080</a>
              </span>
              <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <Mail size={14} color="var(--accent-orange)" />
                Mailpit (SMTP): <a href="http://localhost:8025" target="_blank" rel="noreferrer" style={{ color: 'inherit', textDecoration: 'underline' }}>http://localhost:8025</a>
              </span>
            </div>
          </div>
        ) : (
          /* Dashboard when Logged In */
          <div className="grid-cols-2">
            
            {/* Left Column: User Profile & JWT Token */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
              {/* Profile Details Card */}
              <div className="glass-panel" style={{ padding: '1.5rem', position: 'relative', overflow: 'hidden' }}>
                <div style={{ position: 'absolute', top: 0, right: 0, background: 'linear-gradient(225deg, rgba(0, 255, 204, 0.1) 0%, transparent 70%)', width: '120px', height: '120px', borderRadius: '0 16px 0 100%', pointerEvents: 'none' }}></div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1.5rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                    <div style={{ background: 'rgba(0, 255, 204, 0.1)', border: '1px solid rgba(0, 255, 204, 0.2)', padding: '12px', borderRadius: '12px', display: 'flex', alignItems: 'center', justifyContent: 'center', width: '50px', height: '50px' }}>
                      <User size={24} color="var(--accent-cyan)" />
                    </div>
                    <div>
                      <span className="badge badge-success" style={{ marginBottom: '4px' }}>
                        <CheckCircle size={10} /> Active OIDC Session
                      </span>
                      <h3 style={{ fontSize: '1.25rem', fontFamily: 'Outfit, sans-serif', fontWeight: 600 }}>User Session Details</h3>
                    </div>
                  </div>
                  <button className="btn-secondary" style={{ padding: '6px 12px', fontSize: '0.85rem' }} onClick={handleLogout}>
                    <LogOut size={14} /> Log Out
                  </button>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', fontSize: '0.9rem' }}>
                  <div style={{ display: 'flex', borderBottom: '1px solid rgba(255,255,255,0.03)', paddingBottom: '8px' }}>
                    <span style={{ color: 'var(--text-secondary)', width: '120px', fontWeight: 500 }}>Username:</span>
                    <span style={{ fontFamily: 'Fira Code, monospace', color: 'var(--accent-cyan)' }}>{userInfo?.preferred_username || tokenParsed?.preferred_username || 'N/A'}</span>
                  </div>
                  <div style={{ display: 'flex', borderBottom: '1px solid rgba(255,255,255,0.03)', paddingBottom: '8px' }}>
                    <span style={{ color: 'var(--text-secondary)', width: '120px', fontWeight: 500 }}>Email Address:</span>
                    <span style={{ color: 'var(--text-primary)' }}>{userInfo?.email || tokenParsed?.email || 'N/A'}</span>
                  </div>
                  <div style={{ display: 'flex', borderBottom: '1px solid rgba(255,255,255,0.03)', paddingBottom: '8px' }}>
                    <span style={{ color: 'var(--text-secondary)', width: '120px', fontWeight: 500 }}>Full Name:</span>
                    <span>
                      {userInfo?.given_name || tokenParsed?.given_name || ''} {userInfo?.family_name || tokenParsed?.family_name || ''}
                    </span>
                  </div>
                  <div style={{ display: 'flex', borderBottom: '1px solid rgba(255,255,255,0.03)', paddingBottom: '8px' }}>
                    <span style={{ color: 'var(--text-secondary)', width: '120px', fontWeight: 500 }}>Keycloak ID:</span>
                    <span style={{ fontSize: '0.8rem', fontFamily: 'Fira Code, monospace', color: 'var(--text-secondary)' }}>{keycloak?.subject}</span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', paddingTop: '8px' }}>
                    <span style={{ color: 'var(--text-secondary)', width: '120px', fontWeight: 500 }}>DB Sync Status:</span>
                    {syncStatus === 'syncing' && (
                      <span className="badge badge-warning" style={{ gap: '6px' }}>
                        <RefreshCw size={12} className="float-animation" /> Syncing with database...
                      </span>
                    )}
                    {syncStatus === 'success' && (
                      <span className="badge badge-success">
                        <CheckCircle size={12} /> Synced to NeonDB
                      </span>
                    )}
                    {syncStatus === 'failed' && (
                      <span className="badge badge-warning" style={{ background: 'rgba(239, 68, 68, 0.1)', color: 'hsl(346, 84%, 61%)', borderColor: 'rgba(239, 68, 68, 0.2)' }}>
                        ⚠️ Database sync failed
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* JWT Token Decoder */}
              <div className="glass-panel" style={{ padding: '1.5rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <Shield size={20} color="var(--accent-purple)" />
                    <h3 style={{ fontSize: '1.1rem', fontFamily: 'Outfit, sans-serif', fontWeight: 600 }}>OIDC Access Token</h3>
                  </div>
                  <button className="btn-neon" style={{ padding: '6px 12px', fontSize: '0.8rem' }} onClick={copyToken}>
                    {tokenCopied ? (
                      <>
                        <CheckCircle size={14} /> Copied!
                      </>
                    ) : (
                      <>
                        <Copy size={14} /> Copy Token
                      </>
                    )}
                  </button>
                </div>

                <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: '1rem' }}>
                  The Access Token is standard OIDC JWT signed by Keycloak. Below is the decoded token header and payload:
                </p>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  <pre style={{ maxHeight: '250px', overflowY: 'auto' }}>
                    {JSON.stringify(tokenParsed, null, 2)}
                  </pre>
                </div>
              </div>
            </div>

            {/* Right Column: Database Synchronization Table & SSO testing */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
              
              {/* Database Table */}
              <div className="glass-panel" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', minHeight: '320px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <Database size={22} color="var(--accent-cyan)" />
                    <div>
                      <h3 style={{ fontSize: '1.15rem', fontFamily: 'Outfit, sans-serif', fontWeight: 600 }}>NeonDB Synced Users</h3>
                      <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>Saved in table: <code>users</code></p>
                    </div>
                  </div>
                  <button 
                    onClick={fetchDbUsers} 
                    disabled={isLoadingUsers}
                    className="btn-secondary" 
                    style={{ padding: '8px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                    title="Refresh Database Records"
                  >
                    <RefreshCw size={14} className={isLoadingUsers ? 'float-animation' : ''} />
                  </button>
                </div>

                {/* Users Table */}
                <div style={{ flexGrow: 1, overflowX: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.85rem' }}>
                    <thead>
                      <tr style={{ borderBottom: '1px solid rgba(255,255,255,0.06)', color: 'var(--text-secondary)' }}>
                        <th style={{ padding: '8px 12px', fontWeight: 600 }}>Username</th>
                        <th style={{ padding: '8px 12px', fontWeight: 600 }}>Email Address</th>
                        <th style={{ padding: '8px 12px', fontWeight: 600 }}>Full Name</th>
                        <th style={{ padding: '8px 12px', fontWeight: 600 }}>Synced At</th>
                      </tr>
                    </thead>
                    <tbody>
                      {dbUsers.length === 0 ? (
                        <tr>
                          <td colSpan={4} style={{ padding: '24px 12px', textAlign: 'center', color: 'var(--text-muted)' }}>
                            No users synchronized yet. Try updating Database credentials or refresh list.
                          </td>
                        </tr>
                      ) : (
                        dbUsers.map(user => (
                          <tr key={user.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.03)', transition: 'background 0.2s ease' }} className="table-row-hover">
                            <td style={{ padding: '10px 12px', fontFamily: 'Fira Code, monospace', color: 'var(--accent-cyan)' }}>{user.username || 'N/A'}</td>
                            <td style={{ padding: '10px 12px' }}>{user.email || 'N/A'}</td>
                            <td style={{ padding: '10px 12px' }}>{user.first_name} {user.last_name}</td>
                            <td style={{ padding: '10px 12px', color: 'var(--text-muted)', fontSize: '0.8rem' }}>
                              {new Date(user.synced_at).toLocaleTimeString()}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
                
                {syncStatus === 'failed' && (
                  <div style={{ background: 'rgba(239, 68, 68, 0.05)', border: '1px solid rgba(239, 68, 68, 0.1)', padding: '12px', borderRadius: '8px', marginTop: '1rem', fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                    💡 Database sync failed. Make sure you set your actual <strong>DATABASE_URL</strong> connection string in <code>server/.env</code> and started the server!
                  </div>
                )}
              </div>

              {/* SSO Demo Actions */}
              <div className="glass-panel" style={{ padding: '1.5rem', background: 'radial-gradient(circle at 100% 100%, rgba(168, 85, 247, 0.04) 0%, transparent 60%), var(--card-bg)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '0.75rem' }}>
                  <Chrome size={20} color="var(--accent-cyan)" />
                  <h3 style={{ fontSize: '1.1rem', fontFamily: 'Outfit, sans-serif', fontWeight: 600 }}>Test Single Sign-On (SSO)</h3>
                </div>
                <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: '1.25rem', lineHeight: 1.5 }}>
                  Open this app in a new tab or window. Because Keycloak has logged you in and stored a session cookie, the new instance will authenticate instantly without prompting you for credentials again.
                </p>
                <button className="btn-neon" onClick={testSSO}>
                  Launch SSO Window
                  <ExternalLink size={16} />
                </button>
              </div>

            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default App;
