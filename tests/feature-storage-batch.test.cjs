const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

function createStorage(user) {
  const calls = [];
  const db = {
    auth: { getSession: async () => ({ data: { session: user ? { user } : null }, error: null }) },
    from: (table) => {
      calls.push(['table', table]);
      return {
        select: (columns) => ({
          eq: (column, value) => ({
            in: async (keyColumn, keys) => {
              calls.push([columns, column, value, keyColumn, Array.from(keys)]);
              return { data: [{ key: 'ramadhan_tracker', value: { saved: true } }], error: null };
            },
          }),
        }),
      };
    },
  };
  const localforage = { getItem: async (key) => key === 'custom_habits' ? ['guest'] : null };
  const context = { localforage, getSupabaseBrowser: () => db, console };
  vm.createContext(context);
  const source = fs.readFileSync('src/lib/featureStorage.js', 'utf8')
    .replace(/^import .*;$/gm, '')
    .replace('export function isAccountFeatureKey', 'function isAccountFeatureKey')
    .replace('export default featureStorage;', 'globalThis.storage = featureStorage;');
  vm.runInContext(source, context);
  return { storage: context.storage, calls };
}

test('batch akun memuat semua kunci dalam satu permintaan yang dibatasi user', async () => {
  const { storage, calls } = createStorage({ id: 'user-1' });
  const result = await storage.getItems(['ramadhan_tracker', 'custom_habits']);
  assert.equal(result.ramadhan_tracker.saved, true);
  assert.equal(calls.length, 2);
  assert.deepEqual(calls[1], ['key,value', 'user_id', 'user-1', 'key', ['ramadhan_tracker', 'custom_habits']]);
});

test('batch tamu membaca penyimpanan lokal tanpa permintaan database', async () => {
  const { storage, calls } = createStorage(null);
  const result = await storage.getItems(['ramadhan_tracker', 'custom_habits']);
  assert.equal(result.ramadhan_tracker, null);
  assert.equal(result.custom_habits[0], 'guest');
  assert.equal(calls.length, 0);
});
