const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

function response(kind, url) {
  const cookies = new Map();
  return {
    kind, url, headers: new Headers(), cookieValues: cookies,
    cookies: { set: (name, value, options) => cookies.set(name, { value, options }) },
  };
}

function setup({ pathname = '/', user = { id: 'user-1' }, role = 'superadmin', refresh = true } = {}) {
  const NextResponse = {
    next: () => response('next'),
    redirect: (url) => response('redirect', url),
  };
  const createServerClient = (_url, _key, options) => ({
    auth: { async getUser() {
      if (refresh) {
        options.cookies.setAll([{ name: 'auth.0', value: 'new-part-0', options: { path: '/' } }], { 'Cache-Control': 'private, no-store', Pragma: 'no-cache' });
        options.cookies.setAll([{ name: 'auth.1', value: 'new-part-1', options: { path: '/' } }], {});
      }
      return { data: { user } };
    } },
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { role } }) }) }) }),
  });
  const context = { NextResponse, createServerClient, process: { env: { NEXT_PUBLIC_SUPABASE_URL: 'https://example.test', NEXT_PUBLIC_SUPABASE_ANON_KEY: 'public' } }, Map, Object };
  vm.createContext(context);
  const source = fs.readFileSync('src/proxy.js', 'utf8')
    .replace(/^import .*;$/gm, '')
    .replace('export async function proxy', 'async function proxy')
    .replace('export const config', 'const config');
  vm.runInContext(`${source}\nglobalThis.run = proxy;`, context);
  const requestCookies = new Map();
  const request = {
    cookies: { getAll: () => [], set: (name, value) => requestCookies.set(name, value) },
    nextUrl: { pathname, clone: () => new URL(`https://app.test${pathname}`) },
  };
  return { run: context.run, request, requestCookies };
}

test('cookie dan header anti-cache dari refresh diteruskan pada halaman biasa', async () => {
  const { run, request, requestCookies } = setup();
  const result = await run(request);
  assert.equal(result.kind, 'next');
  assert.equal(result.cookieValues.get('auth.0').value, 'new-part-0');
  assert.equal(result.cookieValues.get('auth.1').value, 'new-part-1');
  assert.equal(requestCookies.get('auth.1'), 'new-part-1');
  assert.equal(result.headers.get('cache-control'), 'private, no-store');
  assert.equal(result.headers.get('pragma'), 'no-cache');
});

test('redirect admin tetap membawa cookie dan header hasil refresh', async () => {
  const { run, request } = setup({ pathname: '/admin', role: 'user' });
  const result = await run(request);
  assert.equal(result.kind, 'redirect');
  assert.equal(result.url.pathname, '/');
  assert.equal(result.cookieValues.get('auth.0').value, 'new-part-0');
  assert.equal(result.cookieValues.get('auth.1').value, 'new-part-1');
  assert.equal(result.headers.get('cache-control'), 'private, no-store');
});

test('akses admin tanpa sesi tetap dialihkan ke login', async () => {
  const { run, request } = setup({ pathname: '/admin', user: null, refresh: false });
  const result = await run(request);
  assert.equal(result.url.pathname, '/auth/login');
  assert.equal(result.url.searchParams.get('next'), '/admin');
});
