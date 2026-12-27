import { parseUsername } from '../public/username.mjs';

function reply(status, data, ttl = 0) {
  return Response.json(data, {
    status,
    headers: {
      'Cache-Control': ttl ? 'public, max-age=' + ttl : 'no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}

async function avatarFor(id) {
  const url = new URL('https://thumbnails.roblox.com/v1/users/avatar-headshot');
  url.search = new URLSearchParams({ userIds: id, size: '180x180', format: 'Png', isCircular: 'false' });
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(3000), redirect: 'error' });
    if (!response.ok) return null;
    const thumb = (await response.json()).data?.[0];
    if (thumb?.targetId !== id || thumb.state !== 'Completed') return null;
    const image = new URL(thumb.imageUrl);
    if (image.origin === 'https://tr.rbxcdn.com' && !image.username && !image.password) return image.href;
  } catch {
    // A pending or unavailable image should not hide a valid account.
  }
  return null;
}

export async function GET(request) {
  const name = parseUsername(new URL(request.url).searchParams.get('username') ?? '');
  if (!name) return reply(400, { error: 'invalid_username' });

  try {
    const response = await fetch('https://users.roblox.com/v1/usernames/users', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ usernames: [name], excludeBannedUsers: true }),
      redirect: 'error',
      signal: AbortSignal.timeout(5000),
    });
    if (response.status === 429) return reply(429, { error: 'rate_limited' });
    if (!response.ok) return reply(502, { error: 'unavailable' });
    const { data } = await response.json();
    if (!Array.isArray(data)) return reply(502, { error: 'unavailable' });
    const user = data[0];
    if (!user) return reply(404, { error: 'not_found' }, 20);
    if (!Number.isSafeInteger(user.id) || user.id < 1 ||
        user.name?.toLowerCase() !== name.toLowerCase()) {
      return reply(502, { error: 'unavailable' });
    }
    const avatarUrl = await avatarFor(user.id);
    return reply(200, {
      id: user.id,
      username: user.name,
      displayName: user.displayName || user.name,
      avatarUrl,
    }, avatarUrl ? 120 : 0);
  } catch {
    return reply(502, { error: 'unavailable' });
  }
}
