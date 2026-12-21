const test = require('node:test');
const assert = require('node:assert/strict');
const { readFile } = require('node:fs/promises');
const path = require('node:path');

test('redirect login tetap pada origin dan mempertahankan halaman tujuan', async () => {
  const source = await readFile(path.join(__dirname, '../src/lib/safeRedirect.js'), 'utf8');
  const { safeRedirectPath } = await import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`);
  assert.equal(safeRedirectPath('/user'), '/user');
  assert.equal(safeRedirectPath('/admin?tab=users#list'), '/admin?tab=users#list');
  for (const value of [null, '', 'https://example.com', '//example.com/user', '/.//example.com', '/\\example.com', '/\nLocation: https://example.com']) {
    assert.equal(safeRedirectPath(value), '/');
  }
});
