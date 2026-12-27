import { parseUsername } from './username.mjs';

export function setupProfile(input) {
  const profile = document.getElementById('profile');
  const button = document.getElementById('lookup');
  const title = document.getElementById('profile-name');
  const avatar = document.getElementById('avatar');
  const link = document.getElementById('profile-link');
  const detail = document.getElementById('avatar-status');
  const status = document.getElementById('lookup-status');
  const error = document.getElementById('username-error');
  let timer;
  let active;
  let account = null;
  let unavailableFor = null;

  function reset() {
    clearTimeout(timer);
    active?.abort();
    active = null;
    account = null;
    unavailableFor = null;
    profile.hidden = true;
    profile.classList.remove('loading');
    avatar.hidden = true;
    avatar.onerror = null;
    avatar.removeAttribute('src');
    link.hidden = true;
    link.removeAttribute('href');
    button.disabled = false;
    button.textContent = 'Cek akun';
    error.hidden = true;
    error.textContent = '';
    status.textContent = '';
    input.removeAttribute('aria-invalid');
  }

  function invalid(message) {
    profile.hidden = true;
    error.textContent = message;
    error.hidden = false;
    input.setAttribute('aria-invalid', 'true');
  }

  async function lookup() {
    reset();
    const name = parseUsername(input.value);
    if (!name) {
      invalid('Masukkan username Roblox yang benar, 3–20 karakter tanpa spasi.');
      input.focus();
      return;
    }
    const request = new AbortController();
    active = request;
    button.disabled = true;
    profile.classList.add('loading');
    profile.hidden = false;
    title.textContent = status.textContent = 'Mencari akun…';
    detail.textContent = '@' + name;
    const timeout = setTimeout(() => request.abort(), 10000);
    try {
      const result = await fetch('/api/roblox?username=' + encodeURIComponent(name), {
        signal: request.signal,
        credentials: 'omit',
      });
      const user = await result.json();
      if (request !== active) return;
      if (result.status === 404 && user.error === 'not_found') {
        invalid('Akun tidak ditemukan. Periksa username, bukan nama tampilan.');
        return;
      }
      if (!result.ok || user.username?.toLowerCase() !== name.toLowerCase() ||
          !Number.isSafeInteger(user.id) || user.id < 1) throw new Error('Lookup unavailable');
      account = user;
      title.textContent = user.displayName;
      link.querySelector('span').textContent = '@' + user.username;
      link.href = 'https://www.roblox.com/users/' + user.id + '/profile';
      link.hidden = false;
      detail.textContent = 'Pastikan ini akun tujuanmu.';
      status.textContent = 'Akun ditemukan. ' + user.displayName + ', @' + user.username;
      function noImage() {
        if (account !== user) return;
        avatar.hidden = true;
        detail.textContent = 'Avatar belum tersedia. Cek profil atau coba lagi.';
        button.textContent = 'Coba lagi';
      }
      if (user.avatarUrl) {
        avatar.alt = 'Avatar Roblox @' + user.username;
        avatar.onerror = noImage;
        avatar.src = user.avatarUrl;
        avatar.hidden = false;
      } else {
        noImage();
      }
    } catch {
      if (request !== active) return;
      unavailableFor = name;
      title.textContent = status.textContent = 'Roblox belum bisa dihubungi';
      detail.textContent = 'Coba lagi atau konfirmasi @' + name + ' langsung dengan admin lewat WhatsApp.';
      button.textContent = 'Coba lagi';
    } finally {
      clearTimeout(timeout);
      if (request === active) {
        profile.classList.remove('loading');
        button.disabled = false;
        active = null;
      }
    }
  }

  input.addEventListener('input', () => {
    reset();
    if (input.value.startsWith('@')) input.value = input.value.slice(1);
    if (parseUsername(input.value)) timer = setTimeout(lookup, 600);
  });
  input.addEventListener('keydown', event => {
    if (event.key === 'Enter') {
      event.preventDefault();
      if (!active) void lookup();
    }
  });
  button.addEventListener('click', lookup);
  if (input.value) void lookup();

  // An early submit only looks up the account. Let the buyer review it before leaving.
  return function recipient() {
    const name = parseUsername(input.value);
    if (name && account?.username.toLowerCase() === name.toLowerCase()) return account;
    if (name && name === unavailableFor) return { username: name };
    if (!active) void lookup();
    input.focus();
    return null;
  };
}
