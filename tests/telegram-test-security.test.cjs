const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const DEVICE_ID = 'c31bf4b7-e00c-4d38-9375-bbe9cb5950f9';

function setup({ user = null, device = { telegram_chat_id: 'verified-chat' }, allowed = true, rpcError = null } = {}) {
  const queries = {};
  const sent = [];
  let claims = 0;
  const db = {
    from() {
      const query = {
        select() { return query; },
        eq(key, value) { queries[key] = value; return query; },
        async maybeSingle() { return { data: device, error: null }; },
      };
      return query;
    },
    async rpc(name, args) {
      claims++;
      assert.equal(name, 'claim_telegram_test');
      assert.equal(args.p_chat_id, 'verified-chat');
      return { data: allowed, error: rpcError };
    },
  };
  const context = {
    NextResponse: { json: (body, options) => ({ body, status: options?.status || 200 }) },
    getCurrentUser: async () => ({ user }), getSupabaseAdmin: () => db,
    process: { env: { TELEGRAM_BOT_TOKEN: 'private-token' } },
    fetch: async (url, options) => { sent.push(JSON.parse(options.body)); return { ok: true, json: async () => ({ ok: true }) }; },
    AbortSignal, console,
  };
  vm.createContext(context);
  const source = fs.readFileSync('src/app/api/telegram/test/route.js', 'utf8')
    .replace(/^import .*;$/gm, '').replace('export async function POST', 'async function POST');
  vm.runInContext(`${source}\nglobalThis.run = POST;`, context);
  const request = ({ cookie = DEVICE_ID, site = 'same-origin' } = {}) => ({
    headers: new Headers({ 'sec-fetch-site': site }),
    cookies: { get: () => cookie ? { value: cookie } : undefined },
    json: async () => ({ chatId: 'attacker-controlled' }),
  });
  return { run: context.run, request, queries, sent, getClaims: () => claims };
}

test('menolak permintaan tanpa cookie perangkat dan permintaan lintas situs', async () => {
  const { run, request, sent } = setup();
  assert.equal((await run(request({ cookie: null }))).status, 401);
  assert.equal((await run(request({ site: 'cross-site' }))).status, 403);
  assert.equal(sent.length, 0);
});

test('pesan tes hanya memakai tujuan perangkat terverifikasi dan scope akun', async () => {
  const { run, request, queries, sent } = setup({ user: { id: 'user-123' } });
  assert.equal((await run(request())).status, 200);
  assert.equal(queries.device_id, DEVICE_ID);
  assert.equal(queries.scope, 'user:user-123');
  assert.equal(queries.active, true);
  assert.equal(sent[0].chat_id, 'verified-chat');
});

test('tamu hanya dapat mengirim ketika perangkat sudah terhubung', async () => {
  const missing = setup({ device: null });
  assert.equal((await missing.run(missing.request())).status, 404);
  assert.equal(missing.getClaims(), 0);
  const guest = setup();
  assert.equal((await guest.run(guest.request())).status, 200);
  assert.equal(guest.queries.scope, 'guest');
});

test('batas frekuensi dan kegagalan database menghentikan pengiriman', async () => {
  const limited = setup({ allowed: false });
  assert.equal((await limited.run(limited.request())).status, 429);
  assert.equal(limited.sent.length, 0);
  const missingMigration = setup({ rpcError: { message: 'missing function' } });
  assert.equal((await missingMigration.run(missingMigration.request())).status, 503);
  assert.equal(missingMigration.sent.length, 0);
});

test('endpoint forward lama tidak lagi mengirim pesan', async () => {
  const context = { NextResponse: { json: (body, options) => ({ body, status: options?.status || 200 }) } };
  vm.createContext(context);
  const source = fs.readFileSync('src/app/api/telegram/forward/route.js', 'utf8')
    .replace(/^import .*;$/gm, '').replace('export async function POST', 'async function POST');
  vm.runInContext(`${source}\nglobalThis.run = POST;`, context);
  assert.equal((await context.run()).status, 410);
});
