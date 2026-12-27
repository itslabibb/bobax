import test from 'node:test';
import assert from 'node:assert/strict';
import { GET } from '../api/roblox.mjs';
import { quote, checkoutUrl } from '../public/calculator.js';
import { orderUrl } from '../public/store.js';

const request = name => GET(new Request('http://localhost/api/roblox?username=' + encodeURIComponent(name)));
const user = { name: 'Example', displayName: 'Test', id: 1357 };
const imageUrl = 'https://tr.rbxcdn.com/example.png';

test('budget rounds down to whole packages for each delivery method', () => {
  assert.deepEqual(quote(100000, 'budget', 'username'), { amount: 600, total: 90000, minimum: 15000 });
  assert.deepEqual(quote(100000, 'budget', 'gamepass'), { amount: 700, total: 91000, minimum: 13000 });
  assert.equal(quote(13000, 'budget', 'username').amount, 0);
  assert.equal(quote(13000, 'budget', 'gamepass').amount, 100);
  assert.equal(quote(999999999, 'budget', 'gamepass').amount, 100000);
});

test('invalid quantities have no price and valid choices carry into checkout', () => {
  for (const quantity of [0, 1, 123, 100100]) {
    assert.equal(quote(quantity, 'amount', 'username').total, 0);
  }
  assert.equal(checkoutUrl(500, 'username'), 'checkout.html?paket=500&metode=username');
  assert.equal(checkoutUrl(700, 'gamepass'), 'checkout.html?paket=custom&metode=gamepass&jumlah=700');
});

test('reject invalid usernames before sending any request', async t => {
  const upstream = t.mock.method(globalThis, 'fetch', () => { throw new Error('unexpected'); });
  for (const name of ['', 'two words', '_bad', 'too__many', 'a'.repeat(21)]) {
    assert.equal((await request(name)).status, 400);
  }
  assert.equal(upstream.mock.callCount(), 0);
});

test('resolve one exact username and request the matching avatar', async t => {
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    if (String(url).startsWith('https://users.roblox.com/')) {
      assert.equal(options.method, 'POST');
      assert.deepEqual(JSON.parse(options.body), { usernames: ['example'], excludeBannedUsers: true });
      return Response.json({ data: [user] });
    }
    assert.equal(url.origin, 'https://thumbnails.roblox.com');
    assert.equal(url.searchParams.get('userIds'), '1357');
    return Response.json({ data: [{ state: 'Completed', targetId: 1357, imageUrl }] });
  });
  const response = await request('@example');
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { username: 'Example', displayName: 'Test', id: 1357, avatarUrl: imageUrl });
});

test('a missing account is distinct from an unavailable service or mismatched user', async t => {
  const upstream = t.mock.method(globalThis, 'fetch', async () => Response.json({ data: [] }));
  assert.equal((await request('Example')).status, 404);
  upstream.mock.mockImplementation(async () => new Response(null, { status: 429 }));
  assert.equal((await request('Example')).status, 429);
  upstream.mock.mockImplementation(async () => Response.json({ data: [user] }));
  assert.equal((await request('OtherAccount')).status, 502);
  upstream.mock.mockImplementation(async () => { throw new Error('timeout'); });
  assert.equal((await request('Example')).status, 502);
});

test('missing, untrusted or unrelated images still return the correct profile', async t => {
  let thumbnail;
  t.mock.method(globalThis, 'fetch', async url => {
    if (String(url).startsWith('https://users.roblox.com/')) return Response.json({ data: [user] });
    return Response.json({ data: [thumbnail] });
  });
  for (thumbnail of [
    { targetId: 1357, state: 'Pending' },
    { targetId: 1358, state: 'Completed', imageUrl },
    { targetId: 1357, state: 'Completed', imageUrl: 'https://example.org/avatar.png' },
  ]) {
    const result = await (await request('Example')).json();
    assert.equal(result.id, user.id);
    assert.equal(result.avatarUrl, null);
  }
});

test('draft includes the resolved ID only when available', () => {
  const order = { amount: 700, method: 'gamepass', username: 'Example', gamepass: '456', custom: true };
  const message = data => new URL(orderUrl(data)).searchParams.get('text');
  const verified = message({ ...order, userId: user.id });
  assert.match(verified, /ID Roblox: 1357/);
  assert.match(verified, /Total: Rp91.000/);
  assert.doesNotMatch(message(order), /ID Roblox/);
});
