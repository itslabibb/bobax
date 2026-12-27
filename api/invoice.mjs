import { randomUUID } from 'node:crypto';
import { store, priceFor, validAmount, normalizeGamepass } from '../public/store.js';
import { parseUsername } from '../public/username.mjs';

function reply(status, body) {
  return Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
}

// A reference for manual reconciliation, never evidence of payment.
export async function POST(request) {
  if (request.headers.get('content-type')?.split(';')[0].trim() !== 'application/json') {
    return reply(415, { error: 'invalid_request' });
  }
  if (Number(request.headers.get('content-length')) > 4096) return reply(413, { error: 'too_large' });
  const order = await request.json().catch(() => null);
  if (!order || typeof order.method !== 'string' || !Object.hasOwn(store.methods, order.method) ||
      !validAmount(order.amount) || typeof order.custom !== 'boolean' ||
      (!order.custom && !store.packages.some(pack => pack.amount === order.amount)) ||
      typeof order.username !== 'string' || typeof order.notes !== 'string' || order.notes.length > 300 ||
      (order.userId != null && (!Number.isSafeInteger(order.userId) || order.userId <= 0))) {
    return reply(400, { error: 'invalid_order' });
  }
  const { method, amount, custom } = order;
  const username = parseUsername(order.username);
  const gamepass = method === 'gamepass' ? normalizeGamepass(String(order.gamepass ?? '')) : '';
  if (!username || gamepass === null) return reply(400, { error: 'invalid_recipient' });

  const total = priceFor(amount, method);
  if (total > store.qrisMax) return reply(422, { error: 'qris_limit' });
  const createdAt = Date.now();
  return reply(201, {
    id: 'BB-' + randomUUID().replaceAll('-', '').slice(0, 18).toUpperCase(),
    createdAt,
    expiresAt: createdAt + store.invoiceMinutes * 60_000,
    username,
    userId: order.userId ?? null,
    method,
    amount,
    custom,
    gamepass,
    notes: order.notes.trim(),
    rate: store.methods[method].per100,
    total,
  });
}
