// Ubah harga, paket, atau kontak toko di sini.
export const store = {
  name: 'Bib_Bux',
  whatsapp: '6281934170566',
  discord: 'https://discord.gg/uuMpxmRDmr',
  custom: { min: 100, max: 100000, step: 100 },
  packages: [
    { amount: 100, name: 'Starter' },
    { amount: 500, name: 'Favorit' },
    { amount: 1000, name: 'Sultan' },
  ],
  methods: {
    username: {
      name: 'Via Username',
      per100: 15000,
      hint: 'Pengiriman ke akun tujuan. Admin akan mengecek kelayakan akun dan limit pengiriman.',
    },
    gamepass: {
      name: 'Via Gamepass',
      per100: 13000,
      hint: 'Robux dari penjualan Gamepass dapat berstatus pending sebelum masuk ke saldo.',
    },
  },
};

const idNumber = new Intl.NumberFormat('id-ID');
export const formatAmount = (amount) => idNumber.format(amount);
export const formatPrice = (price) => `Rp${idNumber.format(price)}`;
export const priceFor = (amount, method) => amount / 100 * store.methods[method].per100;
export const whatsappLink = (message) => `https://wa.me/${store.whatsapp}?text=${encodeURIComponent(message)}`;

export function normalizeGamepass(value) {
  if (!value || /^[1-9]\d{0,19}$/.test(value)) return value;
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || !['roblox.com', 'www.roblox.com'].includes(url.host) ||
        url.username || url.password) return null;
    return url.pathname.match(/^\/game-pass\/([1-9]\d{0,19})(?:\/|$)/i)?.[1] ?? null;
  } catch {
    return null;
  }
}

export function orderUrl({ amount, method, username, userId, gamepass, custom, notes }) {
  const details = [
    ['Paket', `${formatAmount(amount)} Robux${custom ? ' (custom)' : ''}`],
    ['Metode', store.methods[method].name],
    ['Username Roblox', username],
  ];
  if (userId) details.push(['ID Roblox', userId]);
  if (method === 'gamepass' && gamepass) details.push(['ID Gamepass', gamepass]);
  details.push(['Total', formatPrice(priceFor(amount, method))]);
  if (notes) details.push(['Catatan', notes]);
  return whatsappLink([
    `Halo ${store.name}, saya mau pesan Robux.`,
    '',
    ...details.map(([label, value]) => `${label}: ${value}`),
    '',
    'Mohon konfirmasi stok dan cara pembayarannya. Terima kasih!',
  ].join('\n'));
}
