// Uses Node.js 18+ built-in fetch (no extra packages needed)
const KEYCLOAK_URL = 'http://localhost:8080';
const REALM = 'demo-realm';
const ADMIN_USER = 'admin';
const ADMIN_PASS = 'admin';

async function testUpdateClient() {
  console.log('Step 1: Getting admin access token...');

  // 1. Get admin token from the master realm
  const tokenRes = await fetch(
    `${KEYCLOAK_URL}/realms/master/protocol/openid-connect/token`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'password',
        client_id: 'admin-cli',
        username: ADMIN_USER,
        password: ADMIN_PASS,
      }),
    }
  );
  const tokenData = await tokenRes.json();
  if (!tokenData.access_token) {
    console.error('❌ Failed to get admin token. Is Keycloak running?', tokenData);
    process.exit(1);
  }
  const adminToken = tokenData.access_token;
  console.log('✅ Got admin token');

  // 2. List all clients to find demo-client
  console.log('\nStep 2: Finding demo-client...');
  const clientsRes = await fetch(
    `${KEYCLOAK_URL}/admin/realms/${REALM}/clients`,
    { headers: { Authorization: `Bearer ${adminToken}` } }
  );
  const clients = await clientsRes.json();
  const demoClient = clients.find(c => c.clientId === 'demo-client');
  if (!demoClient) {
    console.error('❌ demo-client not found in demo-realm!');
    process.exit(1);
  }
  console.log(`✅ Found demo-client. Internal ID: ${demoClient.id}`);
  console.log('Current client keys:', Object.keys(demoClient));
  console.log('Current attributes:', demoClient.attributes);

  // 3. Try setting post.logout.redirect.uris to +
  console.log('\nStep 3: Trying to set post.logout.redirect.uris attribute to +...');
  const testClient = {
    ...demoClient,
    attributes: {
      ...demoClient.attributes,
      'post.logout.redirect.uris': '+'
    }
  };

  const updateRes = await fetch(
    `${KEYCLOAK_URL}/admin/realms/${REALM}/clients/${demoClient.id}`,
    {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${adminToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(testClient),
    }
  );

  console.log('Response Status:', updateRes.status);
  if (updateRes.status !== 204) {
    const errText = await updateRes.text();
    console.log('Error payload:', errText);
  } else {
    console.log('✅ Top-level postLogoutRedirectUris update SUCCEEDED!');
  }
}

testUpdateClient().catch(err => {
  console.error('Unexpected error:', err);
});
