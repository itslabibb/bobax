import { store, validAmount } from './store.js?v=6';
import { parseUsername } from './username.mjs';

const prefix = 'bibbux.invoice.';
export class InvoiceError extends Error {}

export function readInvoice(id) {
  if (!/^BB-[A-F0-9]{18}$/.test(id)) return null;
  try {
    const invoice = JSON.parse(sessionStorage.getItem(prefix + id));
    if (!invoice || invoice.id !== id || !Object.hasOwn(store.methods, invoice.method) ||
        !validAmount(invoice.amount) || !Number.isSafeInteger(invoice.rate) || invoice.rate <= 0 ||
        invoice.total !== invoice.amount / 100 * invoice.rate || invoice.total > store.qrisMax ||
        !Number.isSafeInteger(invoice.createdAt) || !Number.isSafeInteger(invoice.expiresAt) ||
        invoice.expiresAt <= invoice.createdAt || !Number.isFinite(invoice.clockOffset) ||
        !parseUsername(invoice.username)) return null;
    return invoice;
  } catch {
    return null;
  }
}

export async function createInvoice(order) {
  const response = await fetch('/api/invoice', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(order),
    signal: AbortSignal.timeout(12000),
  });
  if (!response.ok) throw new InvoiceError('Invoice gagal dibuat. Periksa pesanan dan coba lagi.');
  const invoice = await response.json();
  if (invoice.total !== order.amount / 100 * store.methods[order.method].per100) {
    throw new InvoiceError('Harga berubah. Muat ulang halaman dan periksa total sebelum membayar.');
  }
  // Retain the server's time base if the buyer's clock is off.
  invoice.clockOffset = invoice.createdAt - Date.now();
  try {
    sessionStorage.setItem(prefix + invoice.id, JSON.stringify(invoice));
  } catch {
    throw new InvoiceError('Aktifkan penyimpanan situs di browser atau hubungi admin untuk memesan.');
  }
  return 'payment.html?id=' + encodeURIComponent(invoice.id);
}

export function countdown(invoice, now = Date.now()) {
  const seconds = Math.max(0, Math.ceil((invoice.expiresAt - now - invoice.clockOffset) / 1000));
  const pad = number => String(number).padStart(2, '0');
  return {
    seconds,
    text: pad(Math.floor(seconds / 60)) + ':' + pad(seconds % 60),
  };
}
