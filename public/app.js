import { store, formatAmount, formatPrice, priceFor, whatsappLink, normalizeGamepass, orderUrl, validAmount } from './store.js?v=6';
import { setupCalculator } from './calculator.js?v=6';
import { createInvoice, InvoiceError } from './invoice.js?v=6';
import { setupProfile } from './profile.js?v=6';

const byId = (id) => document.getElementById(id);
const adminUrl = whatsappLink(`Halo ${store.name}, saya ingin bertanya tentang top up Robux.`);
for (const link of document.querySelectorAll('.admin-link')) {
  link.href = adminUrl;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
}

const menu = document.querySelector('.menu');
const nav = byId('site-nav');
function toggleMenu(open) {
  menu.setAttribute('aria-expanded', open);
  nav.classList.toggle('open', open);
}
menu.addEventListener('click', () => toggleMenu(!nav.classList.contains('open')));
document.addEventListener('click', event => {
  if (!menu.contains(event.target)) toggleMenu(false);
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && nav.classList.contains('open')) {
    toggleMenu(false);
    menu.focus();
  }
});

const catalog = byId('package-list');
if (catalog) {
  setupCatalog(catalog);
  const refreshCalculator = setupCalculator(byId('calculator'));
  void startStockUpdates(snapshot => {
    displayStock(snapshot);
    refreshCalculator(snapshot);
  });
}
const checkout = byId('order-form');
if (checkout) setupCheckout(checkout);

async function startStockUpdates(refresh) {
  let onlineSource = null;
  if (!['127.0.0.1', 'localhost', '[::1]'].includes(location.hostname)) {
    try {
      const response = await fetch('./stock-source.json');
      if (response.ok && (await response.json()).online === true) onlineSource = './stock-online.json';
    } catch {
      // A static deployment can still show its bundled snapshot.
    }
  }
  const load = async () => {
    const snapshot = await loadStock(onlineSource);
    refresh(snapshot);
  };
  await load();
  window.setInterval(load, onlineSource ? 300_000 : 60_000);
}

async function readStockSnapshot(onlineSource) {
  if (onlineSource) {
    try {
      const response = await fetch(onlineSource, {
        cache: 'no-store',
        credentials: 'omit',
        signal: AbortSignal.timeout(7000),
      });
      if (response.ok) return await response.json();
    } catch {
      // Show the date of the last bundled snapshot if live stock is unavailable.
    }
  }
  const response = await fetch('./stock.json', { cache: 'no-store' });
  if (!response.ok) throw new Error('Stok tidak dapat dimuat');
  return response.json();
}

async function loadStock(onlineSource) {
  try {
    const { available, transferEstimate, checkedAt } = await readStockSnapshot(onlineSource);
    const checked = Date.parse(checkedAt);
    if (!Number.isSafeInteger(available) || available < 0 || !Number.isFinite(checked) ||
        (transferEstimate !== null && (!Number.isSafeInteger(transferEstimate) ||
          transferEstimate < 0 || transferEstimate > available))) {
      throw new Error('Data stok tidak valid');
    }
    return { available, transferEstimate, checked };
  } catch {
    return null;
  }
}

function displayStock(snapshot) {
  const status = byId('stock-status');
  const state = byId('stock-state');
  byId('stock-values').hidden = !snapshot;
  byId('stock-note').hidden = !snapshot;
  if (!snapshot) {
    status.textContent = 'Stok belum tersedia. Konfirmasi ke admin lewat WhatsApp.';
    state.textContent = '';
    return;
  }
  const { available, transferEstimate, checked } = snapshot;
  const timestamp = new Intl.DateTimeFormat('id-ID', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Jakarta',
  }).format(checked);
  const age = Date.now() - checked;
  const stale = age > 3600_000 || age < -60_000;
  status.textContent = (stale ? 'Data terakhir ' : 'Dicek ') + timestamp + ' WIB';
  state.textContent = stale ? 'Cek ke admin' : available < store.custom.min ? 'Habis' : 'Tersedia';
  state.classList.toggle('available', !stale && available >= store.custom.min);
  byId('stock-available').textContent = formatAmount(available) + ' Robux';
  byId('stock-transfer').textContent = transferEstimate === null
    ? 'Cek ke admin'
    : formatAmount(transferEstimate) + ' Robux';
}

function setupCatalog(container) {
  byId('discord-link').href = store.discord;
  document.querySelector('[data-username-rate]').textContent = formatPrice(store.methods.username.per100);
  document.querySelector('[data-gamepass-rate]').textContent = formatPrice(store.methods.gamepass.per100);
  const packages = [...store.packages, { amount: null, name: 'Nominal pilihanmu' }];
  const cards = packages.map(({ amount, name }, index) => {
    const isCustom = amount === null;
    const price = priceFor(amount ?? store.custom.min, 'username');
    const passPrice = priceFor(amount ?? store.custom.min, 'gamepass');
    const card = document.createElement('article');
    const featured = amount === 500;
    card.className = featured ? 'product-card featured' : 'product-card';
    card.innerHTML = `
      <div class="card-top"><span></span>${featured ? '<span class="featured-tag">★</span>' : ''}</div>
      <div class="product-visual" aria-hidden="true">
        ${index > 0 && !isCustom ? '<img class="coin-back" src="assets/robuks.png" alt="" width="64" height="71">' : ''}
        <img src="assets/robuks.png" alt="" width="81" height="90">
        <span>${isCustom ? '+' : '✦'}</span>
      </div>
      <h3></h3>
      <dl class="product-price">
        <div><dt>Username</dt><dd></dd></div>
        <div><dt>Gamepass</dt><dd></dd></div>
      </dl>
      <a class="button ${featured ? 'primary' : 'secondary'}">Pilih Paket</a>`;
    const title = isCustom ? 'Custom Robux' : `${formatAmount(amount)} Robux`;
    card.querySelector('.card-top span').textContent = isCustom
      ? 'MULAI ' + formatAmount(store.custom.min) + ' ROBUX' : name.toUpperCase();
    card.querySelector('h3').textContent = title;
    const [userPrice, gamePrice] = card.querySelectorAll('dd');
    userPrice.textContent = formatPrice(price);
    gamePrice.textContent = formatPrice(passPrice);
    const link = card.querySelector('a');
    link.href = `checkout.html?paket=${isCustom ? 'custom' : amount}`;
    link.setAttribute('aria-label', `Pilih ${title}`);
    container.append(card);
    return { card, group: isCustom ? 'both' : Math.min(price, passPrice) >= 100000 ? 'large' : 'small' };
  });

  function selectFilter(filter) {
    let count = 0;
    for (const { card, group } of cards) {
      card.hidden = filter !== 'all' && group !== 'both' && filter !== group;
      if (!card.hidden) count++;
    }
    for (const button of document.querySelectorAll('.filter')) {
      const active = button.dataset.filter === filter;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-pressed', String(active));
    }
    byId('package-count').textContent = `${count} paket ditampilkan`;
  }
  for (const button of document.querySelectorAll('.filter')) {
    button.addEventListener('click', () => selectFilter(button.dataset.filter));
  }
  selectFilter('all');
}

function showError(input, errorId, message = '') {
  const error = byId(errorId);
  error.textContent = message;
  error.hidden = !message;
  if (message) input.setAttribute('aria-invalid', 'true');
  else input.removeAttribute('aria-invalid');
}

function setupCheckout(form) {
  const params = new URLSearchParams(window.location.search);
  const selected = params.get('paket');
  const custom = selected === 'custom';
  const pack = store.packages.find(({ amount }) => String(amount) === selected);
  if (!pack && !custom) {
    byId('missing-package').hidden = false;
    return;
  }

  const quantity = byId('custom-amount');
  const username = byId('username');
  const gamepass = byId('gamepass-input');
  const recipient = setupProfile(username);
  const submit = form.querySelector('.order-button');
  const submitText = submit.querySelector('span');
  const error = byId('order-error');
  let submitting = false;
  const method = params.get('metode');
  form.elements.method.value = method === 'gamepass' ? 'gamepass' : 'username';
  for (const [key, settings] of Object.entries(store.methods)) {
    byId('rate-' + key).textContent = formatPrice(settings.per100) + ' / 100';
  }
  let snapshot = null;
  const getAmount = () => custom ? quantity.valueAsNumber : pack.amount;
  const getMethod = () => form.elements.method.value;
  if (custom) {
    const { min, max, step } = store.custom;
    quantity.min = String(min);
    quantity.max = String(max);
    quantity.step = String(step);
    const initial = Number(params.get('jumlah'));
    quantity.value = String(validAmount(initial) ? initial : min);
    quantity.disabled = false;
    quantity.required = true;
    byId('custom-field').hidden = false;
    byId('custom-hint').textContent = `Kelipatan ${formatAmount(step)}, dari ${formatAmount(min)} sampai ${formatAmount(max)} Robux.`;
  }
  byId('summary-package').textContent = custom ? 'Paket custom' : pack.name;

  function updateSummary() {
    const method = getMethod();
    const settings = store.methods[method];
    const amount = getAmount();
    const valid = !custom || quantity.validity.valid;
    gamepass.disabled = method !== 'gamepass';
    byId('gamepass-field').hidden = gamepass.disabled;
    if (gamepass.disabled) showError(gamepass, 'gamepass-error');
    byId('method-hint').textContent = settings.hint;
    byId('selected-amount').textContent = valid ? `${formatAmount(amount)} Robux` : 'Paket custom';
    byId('selected-rate').textContent = `${formatPrice(settings.per100)} / 100 Robux`;
    byId('selected-method').textContent = settings.name;
    byId('selected-price').textContent = valid ? formatPrice(priceFor(amount, method)) : '—';
    byId('mobile-price').textContent = byId('selected-price').textContent;
    const oversized = valid && priceFor(amount, method) > store.qrisMax;
    if (!submitting) submitText.textContent = oversized ? 'Hubungi admin' : 'Buat invoice QRIS';
    byId('order-hint').textContent = oversized
      ? 'Batas QRIS per transaksi ' + formatPrice(store.qrisMax) + '. Kurangi jumlah atau hubungi admin sebelum membayar.'
      : 'Bayar lewat QRIS, lalu kirim invoice dan bukti bayar ke WhatsApp admin.';
    const warning = form.querySelector('.stock-warning');
    const limit = method === 'username' ? snapshot?.transferEstimate ?? snapshot?.available : snapshot?.available;
    warning.hidden = !(valid && amount > limit);
    warning.textContent = warning.hidden ? '' : 'Jumlah melebihi estimasi stok terakhir. Cek ketersediaan dengan admin.';
  }

  void startStockUpdates(data => {
    snapshot = data;
    updateSummary();
  });
  form.addEventListener('change', updateSummary);
  quantity.addEventListener('input', updateSummary);
  gamepass.addEventListener('input', () => showError(gamepass, 'gamepass-error'));

  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (submitting) return;
    error.hidden = true;
    const account = recipient();
    if (!account) return;
    const method = getMethod();
    const passId = method === 'gamepass' ? normalizeGamepass(gamepass.value.trim()) : '';
    if (passId === null) {
      showError(gamepass, 'gamepass-error', 'Masukkan ID angka atau link Gamepass dari roblox.com.');
      gamepass.focus();
      return;
    }
    const order = {
      amount: getAmount(),
      method,
      username: account.username,
      userId: account.id,
      gamepass: passId,
      custom,
      notes: byId('notes').value.trim(),
    };
    if (priceFor(order.amount, method) > store.qrisMax) {
      location.assign(orderUrl(order));
      return;
    }
    submitting = true;
    submit.disabled = true;
    form.querySelector('.checkout-form').inert = true;
    submitText.textContent = 'Membuat invoice…';
    try {
      location.assign(await createInvoice(order));
    } catch (reason) {
      error.textContent = reason instanceof InvoiceError ? reason.message
        : 'Invoice gagal dibuat. Periksa pesanan dan coba lagi atau hubungi admin.';
      error.hidden = false;
      resetSubmit();
      error.scrollIntoView({ block: 'center' });
    }
  });
  function resetSubmit() {
    submitting = false;
    submit.disabled = false;
    form.querySelector('.checkout-form').inert = false;
    updateSummary();
  }
  window.addEventListener('pageshow', resetSubmit);
  updateSummary();
  form.hidden = false;
}
