import { readFile, rename, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { setTimeout as wait } from 'node:timers/promises';

const source = 'http://127.0.0.1:4317/api/state';
const target = new URL('./public/stock.json', import.meta.url);
const unsignedInteger = (value) => Number.isSafeInteger(value) && value >= 0;

export function publicStock(accounts, now = Date.now()) {
  const connected = accounts.filter((account) => account.user);
  if (!connected.length) throw new Error('Belum ada akun terhubung di Bibbux Monitor.');

  let available = 0;
  let checkedAt = Infinity;
  let transferEstimate = 0;
  for (const { snapshot, error, monthlyLimit } of connected) {
    const checked = Date.parse(snapshot?.fetchedAt);
    if (error || !unsignedInteger(snapshot?.balance) || !Number.isFinite(checked)) {
      throw new Error('Data akun belum lengkap. Klik Perbarui semua di Bibbux Monitor.');
    }
    available += snapshot.balance;
    checkedAt = Math.min(checkedAt, checked);

    const history = snapshot.resetHistory;
    const used = history?.complete && !history.error && Array.isArray(history.transfers)
      ? history.transfers.filter(({ resetAt }) => Date.parse(resetAt) > now)
        .reduce((total, { amount }) => total + amount, 0)
      : snapshot.sent;
    if (!unsignedInteger(monthlyLimit) || !unsignedInteger(used)) {
      transferEstimate = null;
    } else if (transferEstimate !== null) {
      transferEstimate += Math.min(snapshot.balance, Math.max(0, monthlyLimit - used));
    }
  }

  // Only these totals and the timestamp may reach the storefront.
  return { available, transferEstimate, checkedAt: new Date(checkedAt).toISOString() };
}

export async function readMonitorStock() {
  const response = await fetch(source, { signal: AbortSignal.timeout(5000) });
  if (!response.ok) throw new Error('Bibbux Monitor belum bisa dibaca.');
  const { accounts } = await response.json();
  if (!Array.isArray(accounts)) throw new Error('Data Bibbux Monitor tidak siap.');
  return publicStock(accounts);
}

async function syncStock() {
  const report = await readMonitorStock();
  const contents = JSON.stringify(report, null, 2) + '\n';
  const previous = await readFile(target, 'utf8').catch((error) => {
    if (error.code !== 'ENOENT') throw error;
    return null;
  });
  if (previous === contents) return;
  const temporary = new URL(`./.stock-${process.pid}.tmp`, import.meta.url);
  await writeFile(temporary, contents);
  await rename(temporary, target);
  console.log('Stok katalog diperbarui.');
}

async function run(watch) {
  do {
    try {
      await syncStock();
    } catch (error) {
      console.error(error.message === 'fetch failed' ? 'Bibbux Monitor belum berjalan.' : error.message);
      if (!watch) {
        process.exitCode = 1;
        return;
      }
    }
    if (watch) await wait(30_000);
  } while (watch);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await run(process.argv.includes('--watch'));
}
