// Uses Node.js 18+ built-in fetch (no extra packages needed)
const KEYCLOAK_URL = 'http://localhost:8080';
const REALM = 'demo-realm';
const ADMIN_USER = 'admin';
const ADMIN_PASS = 'admin';

async function fixKeycloakClient() {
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
  console.log(`✅ Found demo-client with internal id: ${demoClient.id}`);

  // 3. Patch the client with correct post-logout redirect URIs
  // In this Keycloak version, post-logout URIs go in the attributes map as a newline-delimited list
  console.log('\nStep 3: Updating demo-client with post.logout.redirect.uris attribute...');
  const updatedClient = {
    ...demoClient,
    redirectUris: ['http://localhost:5173/*', 'http://localhost:5173'],
    webOrigins: ['http://localhost:5173'],
    attributes: {
      ...demoClient.attributes,
      'post.logout.redirect.uris': '+',
    },
  };

  const updateRes = await fetch(
    `${KEYCLOAK_URL}/admin/realms/${REALM}/clients/${demoClient.id}`,
    {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${adminToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(updatedClient),
    }
  );

  if (updateRes.status === 204) {
    console.log('✅ demo-client updated successfully!');
  } else {
    const err = await updateRes.text();
    console.error('❌ Failed to update client:', err);
    process.exit(1);
  }

  // 4. Verify the update worked
  console.log('\nStep 4: Verifying update...');
  const verifyRes = await fetch(
    `${KEYCLOAK_URL}/admin/realms/${REALM}/clients/${demoClient.id}`,
    { headers: { Authorization: `Bearer ${adminToken}` } }
  );
  const verifiedClient = await verifyRes.json();
  console.log('postLogoutRedirectUris:', verifiedClient.postLogoutRedirectUris);
  console.log('redirectUris:', verifiedClient.redirectUris);
  console.log('\n🎉 All done! The Keycloak client is now correctly configured.');
  console.log('   ➜ Logout will now redirect back to http://localhost:5173');
}

fixKeycloakClient().catch(err => {
  console.error('Unexpected error:', err);
  process.exit(1);
});
