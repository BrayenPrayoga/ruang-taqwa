const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

function setup(user) {
  const calls = [];
  const db = {
    auth: { getUser: async () => { calls.push('auth'); return { data: { user } }; } },
    from: () => {
      calls.push('profile');
      return { select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { role: 'superadmin' } }) }) }) };
    },
  };
  const context = {
    process: { env: { NEXT_PUBLIC_SUPABASE_URL: 'https://example.test', NEXT_PUBLIC_SUPABASE_ANON_KEY: 'test' } },
    cookies: async () => ({}), createServerClient: () => db,
  };
  vm.createContext(context);
  const source = fs.readFileSync('src/lib/supabase/server.js', 'utf8')
    .replace(/^import .*;$/gm, '')
    .replace(/export /g, '');
  vm.runInContext(`${source}\nglobalThis.getCurrentUser = getCurrentUser;`, context);
  return { getCurrentUser: context.getCurrentUser, calls };
}

test('permintaan identitas saja tetap memverifikasi pengguna tanpa membaca profil', async () => {
  const { getCurrentUser, calls } = setup({ id: 'user-1' });
  const result = await getCurrentUser({ includeProfile: false });
  assert.equal(result.user.id, 'user-1');
  assert.equal(result.profile, null);
  assert.deepEqual(calls, ['auth']);
});

test('permintaan biasa tetap mengambil profil untuk pemeriksaan peran', async () => {
  const { getCurrentUser, calls } = setup({ id: 'admin-1' });
  const result = await getCurrentUser();
  assert.equal(result.profile.role, 'superadmin');
  assert.deepEqual(calls, ['auth', 'profile']);
});
