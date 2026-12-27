// Shared by checkout and the server. Only public Roblox usernames are accepted.
export function parseUsername(value) {
  const name = value.trim().replace(/^@/, '');
  return name.length >= 3 && name.length <= 20 && /^[a-z0-9]+(?:_[a-z0-9]+)?$/i.test(name)
    ? name : null;
}
