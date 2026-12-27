import test from 'node:test';
import assert from 'node:assert/strict';
import { POST } from '../api/invoice.mjs';
import { countdown, readInvoice } from '../public/invoice.js';
import { store, orderMessage, orderUrl } from '../public/store.js';

const order = {
  username: 'Example', userId: 42, amount: 500, method: 'username',
  custom: false, notes: '', gamepass: '',
};
function create(changes = {}) {
  return POST(new Request('http://localhost/api/invoice', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...order, ...changes }),
  }));
}

test('equal payments get distinct references and server prices with no client-supplied payment status', async () => {
  const [a, b] = await Promise.all([create({ total: 1, paid: true, rate: 1, expiresAt: 0 }), create()]);
  assert.equal(a.status, 201);
  assert.equal(a.headers.get('cache-control'), 'no-store');
  const first = await a.json();
  const second = await b.json();
  assert.notEqual(first.id, second.id);
  assert.match(first.id, /^BB-[A-F0-9]{18}$/);
  assert.equal(first.total, 75000);
  assert.equal(first.total, second.total);
  assert.equal(first.rate, 15000);
  assert.equal(first.expiresAt - first.createdAt, store.invoiceMinutes * 60000);
  assert.equal('paid' in first, false);
});

test('invalid orders and payments over the QRIS limit do not get a payment invoice', async () => {
  for (const bad of [
    { username: 'bad name' }, { userId: -7 }, { method: '__proto__' }, { method: {} },
    { amount: 250, custom: true }, { amount: 600 }, { amount: -100 }, { notes: 'X'.repeat(301) },
    { method: 'gamepass', gamepass: 'https://example.com/game-pass/5' },
  ]) assert.equal((await create(bad)).status, 400);
  assert.equal((await create({ amount: 66700, custom: true })).status, 422);
  assert.equal((await create({ amount: 66600, custom: true })).status, 201);
});

test('the WhatsApp draft contains the entire invoice and never includes the receipt file', async () => {
  const invoice = await (await create({
    method: 'gamepass', amount: 700, custom: true, notes: 'A & B + C',
    gamepass: 'https://www.roblox.com/game-pass/5678/test',
  })).json();
  const draft = orderMessage(invoice);
  const url = new URL(orderUrl(invoice));
  assert.equal(url.hostname, 'wa.me');
  assert.equal(url.searchParams.get('text'), draft);
  assert.equal(url.pathname.slice(1) === store.whatsapp, true);
  for (const value of [invoice.id, 'WIB', '700 Robux', 'Via Gamepass', 'Example',
    'ID Roblox: 42', 'ID Gamepass: 5678', 'QRIS', 'Rp91.000', 'A & B + C']) {
    assert.ok(draft.includes(value));
  }
  assert.doesNotMatch(draft, /data:image|lunas|terverifikasi/i);
});

test('the payment window survives a reload and ends at the original deadline', async t => {
  const invoice = await (await create()).json();
  invoice.clockOffset = 120000;
  const serialized = JSON.stringify(invoice);
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'sessionStorage');
  Object.defineProperty(globalThis, 'sessionStorage', {
    value: { getItem: key => key.endsWith(invoice.id) ? serialized : null }, configurable: true,
  });
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, 'sessionStorage', previous);
    else delete globalThis.sessionStorage;
  });
  const restored = readInvoice(invoice.id);
  assert.deepEqual(restored, invoice);
  assert.equal(readInvoice('bad-ref'), null);
  const end = invoice.expiresAt - invoice.clockOffset;
  assert.equal(countdown(restored, end - 61000).text, '01:01');
  assert.equal(countdown(restored, end - 1).text, '00:01');
  assert.equal(countdown(restored, end).text, '00:00');
  assert.equal(countdown(restored, end + 10000).seconds, 0);
});
