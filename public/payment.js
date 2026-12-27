import { store, formatAmount, formatPrice, invoiceTime, orderMessage, whatsappLink } from './store.js?v=6';
import { readInvoice, countdown } from './invoice.js?v=6';

const byId = id => document.getElementById(id);
const invoice = readInvoice(new URLSearchParams(location.search).get('id'));
if (invoice) {
  renderInvoice(invoice);
} else {
  byId('missing-invoice').hidden = false;
}

function renderInvoice(order) {
  const { id, createdAt, expiresAt, amount, method, custom, notes, gamepass, userId, username, rate, total } = order;
  document.title = 'Invoice ' + id + ' — ' + store.name;
  byId('invoice-id').textContent = id;
  byId('pay-total').textContent = formatPrice(total);
  byId('payment-deadline').textContent = 'Batas pembayaran ' + invoiceTime(expiresAt);
  const rows = [
    ['Dibuat', invoiceTime(createdAt)],
    ['Akun Roblox', '@' + username],
    ['ID Roblox', userId],
    ['Paket', formatAmount(amount) + ' Robux' + (custom ? ' (custom)' : '')],
    ['Pengiriman', store.methods[method].name],
    ['ID Gamepass', gamepass],
    ['Tarif', formatPrice(rate) + ' / 100 Robux'],
    ['Catatan', notes],
  ];
  for (const [key, value] of rows) {
    if (!value) continue;
    const row = document.createElement('div');
    const label = document.createElement('dt');
    const content = document.createElement('dd');
    label.textContent = key;
    content.textContent = value;
    row.append(label, content);
    byId('invoice-details').append(row);
  }
  const message = orderMessage(order);
  byId('whatsapp-order').href = whatsappLink(message);
  byId('draft-text').textContent = message;
  byId('renew').href = 'checkout.html?' + new URLSearchParams({
    paket: custom ? 'custom' : amount, metode: method, jumlah: amount,
  });
  byId('print-invoice').addEventListener('click', () => window.print());
  copyButton('copy-amount', String(total), 'Nominal disalin');
  copyButton('copy-id', id, 'Nomor invoice disalin');
  copyButton('copy-draft', message, 'Draf disalin');
  setupProof(message);
  setupPaymentWindow(order);
  byId('invoice').hidden = false;
}

let noticeTimeout;
function notify(text) {
  const notice = byId('copy-status');
  notice.textContent = text;
  clearTimeout(noticeTimeout);
  noticeTimeout = setTimeout(() => { notice.textContent = ''; }, 3500);
}

function copyButton(id, text, label) {
  const button = byId(id);
  if (!navigator.clipboard?.writeText) {
    button.hidden = true;
    return;
  }
  button.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(text);
      notify(label);
    } catch {
      notify('Tidak bisa menyalin. Pilih dan salin teks secara manual.');
    }
  });
}

function setupPaymentWindow(order) {
  const poster = byId('poster');
  const image = byId('qr-image');
  const download = byId('download-qr');
  const active = byId('pay-active');
  const expired = byId('pay-expired');
  const timer = byId('timer');
  const card = timer.closest('.payment-card');
  const expand = byId('expand-qr');
  const status = byId('timer-status');
  let interval;
  let ended = false;
  const tick = () => {
    if (ended) return;
    const { seconds, text } = countdown(order);
    timer.textContent = text;
    card.classList.toggle('ending', seconds <= 120);
    if (seconds > 0) return;
    ended = true;
    clearInterval(interval);
    if (poster.open) poster.close();
    active.hidden = true;
    expired.hidden = false;
    byId('copy-amount').hidden = true;
    byId('timer-label').textContent = 'Waktu habis';
    status.textContent = 'Waktu habis. Jika sudah membayar, kirim bukti ke admin tanpa membayar lagi.';
  };
  expand.addEventListener('click', () => {
    tick();
    if (ended) return;
    poster.querySelector('img').src = image.src;
    poster.showModal();
  });
  download.addEventListener('click', event => {
    tick();
    if (ended) event.preventDefault();
  });
  poster.addEventListener('click', event => {
    if (event.target === poster) poster.close();
  });
  tick();
  if (!ended) {
    active.hidden = false;
    image.addEventListener('error', () => {
      expand.hidden = download.hidden = true;
      byId('qr-error').hidden = false;
      active.querySelector('.scan-note').hidden = true;
    });
    image.src = download.href;
    interval = setInterval(tick, 500);
    document.addEventListener('visibilitychange', tick);
    window.addEventListener('pageshow', tick);
    window.addEventListener('focus', tick);
  }
}

function setupProof(message) {
  const picker = byId('proof-file');
  const preview = byId('proof-preview');
  const selection = byId('proof-selection');
  const share = byId('share-proof');
  const copy = byId('copy-proof');
  const error = byId('proof-error');
  const canCopy = Boolean(navigator.clipboard?.write && window.ClipboardItem);
  const canShare = Boolean(navigator.share && navigator.canShare);
  if (!canCopy && !canShare) return;
  byId('proof-option').hidden = false;
  let file = null;

  function reset() {
    if (preview.src) URL.revokeObjectURL(preview.src);
    preview.removeAttribute('src');
    file = null;
    picker.value = '';
    selection.hidden = share.hidden = copy.hidden = error.hidden = true;
    byId('proof-name').textContent = '';
  }
  function showError(text) {
    error.hidden = false;
    error.textContent = text;
  }
  byId('remove-proof').addEventListener('click', () => {
    reset();
    picker.focus();
  });
  picker.addEventListener('change', async () => {
    const chosen = picker.files[0];
    if (!chosen) return;
    reset();
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(chosen.type) ||
        !chosen.size || chosen.size > 5 * 1024 * 1024) {
      showError('Pilih JPG, PNG atau WebP berukuran maksimal 5 MB.');
      return;
    }
    file = chosen;
    preview.src = URL.createObjectURL(file);
    try {
      await preview.decode();
    } catch {
      if (file !== chosen) return;
      reset();
      showError('Foto tidak dapat dibuka. Pilih foto lain.');
      return;
    }
    if (file !== chosen) return;
    selection.hidden = false;
    byId('proof-name').textContent = file.name;
    share.hidden = !(canShare && navigator.canShare({ files: [file], text: message }));
    copy.hidden = !canCopy || preview.naturalWidth * preview.naturalHeight > 16_000_000;
    byId('proof-action').textContent = [
      'Tombol Buka WhatsApp admin hanya memuat teks.',
      share.hidden ? '' : 'Saat berbagi, pilih WhatsApp dan chat admin Bib_Bux. Periksa foto dan teks sebelum mengirim.',
      copy.hidden ? '' : 'Di WhatsApp Web, kirim draf dulu, lalu tempel foto dengan Ctrl+V atau ⌘V.',
      share.hidden && copy.hidden ? 'Lampirkan foto langsung di chat.' : '',
    ].filter(Boolean).join(' ');
  });
  share.addEventListener('click', async () => {
    if (!file) return;
    error.hidden = true;
    try {
      await navigator.share({ files: [file], text: message });
    } catch (reason) {
      if (reason.name !== 'AbortError') showError('Bagikan foto langsung di chat WhatsApp admin.');
    }
  });
  copy.addEventListener('click', async () => {
    if (!file) return;
    error.hidden = true;
    try {
      // Clipboard image support varies. Use PNG locally without uploading the receipt.
      const canvas = document.createElement('canvas');
      canvas.width = preview.naturalWidth;
      canvas.height = preview.naturalHeight;
      canvas.getContext('2d').drawImage(preview, 0, 0);
      const png = new Promise((resolve, reject) => {
        canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('PNG')), 'image/png');
      });
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': png })]);
      notify('Foto disalin. Tempel di chat WhatsApp admin.');
    } catch {
      showError('Foto tidak bisa disalin. Lampirkan langsung di chat WhatsApp admin.');
    }
  });
}
