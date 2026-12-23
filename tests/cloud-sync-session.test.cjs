const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

function setup(sessionResult) {
  const storage = new Map([
    ['__ruang_taqwa_active_user', 'user-1'],
    ['__ruang_taqwa_guest_snapshot', { guestData: 'guest' }],
    ['accountData', 'account'],
  ]);
  const localforage = {
    getItem: async (key) => storage.get(key) ?? null,
    setItem: async (key, value) => storage.set(key, value),
    removeItem: async (key) => storage.delete(key),
    keys: async () => [...storage.keys()],
  };
  let onAuthChange;
  const events = [];
  const supabase = {
    auth: {
      getSession: async () => sessionResult,
      onAuthStateChange: (callback) => { onAuthChange = callback; return { data: { subscription: { unsubscribe() {} } } }; },
    },
    from: () => ({ select: () => ({ eq: async () => ({ data: [] }) }) }),
  };
  const context = {
    useState: () => [false, () => {}], useEffect: (effect) => effect(), localforage,
    getSupabaseBrowser: () => supabase, isAccountFeatureKey: () => false,
    window: { addEventListener() {}, removeEventListener() {}, dispatchEvent(event) { events.push(event.type); } },
    Event: class Event { constructor(type) { this.type = type; } }, setTimeout, console: { error() {} }, Promise,
  };
  vm.createContext(context);
  const source = fs.readFileSync('src/components/CloudSync.jsx', 'utf8')
    .replace(/^import .*;$/gm, '')
    .replace('export default function CloudSync()', 'function CloudSync()')
    .replace(/  return storageError \? <div[^\n]+\n/, '  return null;\n');
  vm.runInContext(`${source}\nCloudSync();`, context);
  return { storage, events, emit: (session = null) => onAuthChange('INITIAL_SESSION', session) };
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 20));

test('kegagalan memeriksa sesi awal tidak menghapus data akun atau memulihkan tamu', async () => {
  const { storage, emit } = setup({ data: { session: null }, error: new Error('network error') });
  emit();
  await settle();
  assert.equal(storage.get('__ruang_taqwa_active_user'), 'user-1');
  assert.equal(storage.get('accountData'), 'account');
  assert.equal(storage.has('guestData'), false);
});

test('sesi kosong yang berhasil diperiksa memulihkan data tamu', async () => {
  const { storage, emit } = setup({ data: { session: null }, error: null });
  emit();
  await settle();
  assert.equal(storage.has('__ruang_taqwa_active_user'), false);
  assert.equal(storage.has('accountData'), false);
  assert.equal(storage.get('guestData'), 'guest');
});

test('pemulihan data akun memberi tahu tracker tanpa memicu pembaruan profil', async () => {
  const { events, emit } = setup({ data: { session: { user: { id: 'user-1' } } }, error: null });
  emit({ user: { id: 'user-1' } });
  await settle();
  assert.deepEqual(events, ['account_data_restored']);
});
