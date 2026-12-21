const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const { timingSafeEqual } = require('node:crypto');

function setup() {
  const claimed = new Set();
  const delivered = [];
  const pushes = [];
  const device = { device_id: 'device', scope: 'guest', city: 'Jakarta', telegram_chat_id: '123', push_subscription: null };
  const db = {
    from(table) {
      if (table === 'notification_devices') return { select: () => ({ eq: () => ({ order: () => ({ order: () => ({ range: async () => ({ data: [device], error: null }) }) }) }) }) };
      if (table === 'app_settings') return { select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { value: {} }, error: null }) }) }) };
      if (table === 'notification_deliveries') return { update: () => ({ eq: () => ({ eq: async () => ({ error: null }) }) }) };
      throw new Error(`Unexpected table ${table}`);
    },
    async rpc(name, args) {
      const key = `${args.p_destination}:${args.p_event_key}`;
      if (claimed.has(key)) return { data: false, error: null };
      claimed.add(key);
      return { data: true, error: null };
    },
  };
  const secret = 'a'.repeat(32);
  const context = {
    NextResponse: { json: (body, options) => ({ body, status: options?.status || 200 }) },
    timingSafeEqual, Buffer, Request, Date, Intl, AbortSignal,
    process: { env: { NOTIFICATION_CRON_SECRET: secret, TELEGRAM_BOT_TOKEN: 'test' } },
    webpush: { setVapidDetails() {}, async sendNotification(subscription, payload, options) { pushes.push({ subscription, payload, options }); } }, getSupabaseAdmin: () => db,
    getSchedule: async () => ({ ok: true, json: async () => ({ timeZone: 'Asia/Jakarta', schedule: [] }) }),
    dueNotifications: () => [{ title: 'Dzuhur', message: 'Jakarta', key: 'prayer:2026-03-01:Dzuhur', expiresAt: new Date(Date.now() + 60000).toISOString() }],
    fetch: async (url, options) => { delivered.push(JSON.parse(options.body)); return { ok: true, json: async () => ({ ok: true }) }; },
    console,
  };
  vm.createContext(context);
  const source = fs.readFileSync('src/app/api/notifications/run/route.js', 'utf8')
    .replace(/^import .*;$/gm, '')
    .replace('export async function POST', 'async function POST');
  vm.runInContext(`${source}\nglobalThis.run = POST;`, context);
  return { run: context.run, secret, delivered, device, pushes, env: context.process.env };
}

test('endpoint cron menolak permintaan tanpa rahasia', async () => {
  const { run } = setup();
  const result = await run(new Request('http://localhost/api/notifications/run', { method: 'POST' }));
  assert.equal(result.status, 401);
});

test('pemanggilan scheduler berulang tidak mengirim Telegram dua kali', async () => {
  const { run, secret, delivered } = setup();
  const request = () => new Request('http://localhost/api/notifications/run', { method: 'POST', headers: { authorization: `Bearer ${secret}` } });
  const first = await run(request());
  const second = await run(request());
  assert.equal(first.status, 200);
  assert.equal(first.body.sent, 1);
  assert.equal(second.body.sent, 0);
  assert.equal(delivered.length, 1);
});

test('Web Push tetap dikirim dan memiliki batas kedaluwarsa', async () => {
  const { run, secret, device, pushes, env } = setup();
  device.telegram_chat_id = null;
  device.push_subscription = { endpoint: 'https://fcm.googleapis.com/test', keys: { p256dh: 'test', auth: 'test' } };
  env.VAPID_PUBLIC_KEY = 'test'; env.VAPID_PRIVATE_KEY = 'test'; env.VAPID_SUBJECT = 'mailto:test@example.com';
  const request = new Request('http://localhost/api/notifications/run', { method: 'POST', headers: { authorization: `Bearer ${secret}` } });
  const result = await run(request);
  assert.equal(result.status, 200);
  assert.equal(pushes.length, 1);
  assert.ok(pushes[0].options.TTL >= 0 && pushes[0].options.TTL <= 60);
});
