// Uses Node.js 18+ built-in fetch (no extra packages needed)
const KEYCLOAK_URL = 'http://localhost:8080';
const REALM = 'demo-realm';
const ADMIN_USER = 'admin';
const ADMIN_PASS = 'admin';

async function checkUserOtp() {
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

  // 2. Find user demo-user
  console.log('\nStep 2: Finding demo-user...');
  const usersRes = await fetch(
    `${KEYCLOAK_URL}/admin/realms/${REALM}/users?username=demo-user`,
    { headers: { Authorization: `Bearer ${adminToken}` } }
  );
  const users = await usersRes.json();
  const demoUser = users.find(u => u.username === 'demo-user');
  if (!demoUser) {
    console.error('❌ demo-user not found in demo-realm!');
    process.exit(1);
  }
  console.log(`✅ Found demo-user with internal id: ${demoUser.id}`);
  console.log('Current Required Actions:', demoUser.requiredActions);

  // 3. Update demo-user to force CONFIGURE_OTP and CONFIGURE_TOTP required actions
  console.log('\nStep 3: Ensuring OTP required actions are set...');
  const updatedUser = {
    ...demoUser,
    requiredActions: ['CONFIGURE_TOTP', 'CONFIGURE_OTP']
  };

  const updateRes = await fetch(
    `${KEYCLOAK_URL}/admin/realms/${REALM}/users/${demoUser.id}`,
    {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${adminToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(updatedUser),
    }
  );

  if (updateRes.status === 204) {
    console.log('✅ demo-user updated successfully! CONFIGURE_OTP action is now active.');
  } else {
    const err = await updateRes.text();
    console.error('❌ Failed to update user:', err);
    process.exit(1);
  }

  // 4. Verify update
  console.log('\nStep 4: Verifying update...');
  const verifyRes = await fetch(
    `${KEYCLOAK_URL}/admin/realms/${REALM}/users/${demoUser.id}`,
    { headers: { Authorization: `Bearer ${adminToken}` } }
  );
  const verifiedUser = await verifyRes.json();
  console.log('Verified Required Actions:', verifiedUser.requiredActions);
  console.log('\n🎉 Success! The user will be forced to setup OTP Authenticator on their next login.');
}

checkUserOtp().catch(err => {
  console.error('Unexpected error:', err);
  process.exit(1);
});
