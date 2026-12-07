import { readFile, writeFile } from 'node:fs/promises';
import { setTimeout as wait } from 'node:timers/promises';
import { pathToFileURL } from 'node:url';
import { put } from '@vercel/blob';
import { readMonitorStock } from '../update-stock.mjs';

const blobName = 'bibbux-stock.json';
const publicRoute = '/stock-online.json';
const minute = 60_000;
const vercelConfig = new URL('../vercel.json', import.meta.url);
const sourceConfig = new URL('../public/stock-source.json', import.meta.url);

export function stockRewrite(blobUrl) {
  const url = new URL(blobUrl);
  if (url.protocol !== 'https:' || !/^[a-z0-9-]+\.public\.blob\.vercel-storage\.com$/i.test(url.host) ||
      url.pathname !== `/${blobName}` || url.username || url.password || url.search || url.hash) {
    throw new Error('Gunakan Vercel Blob dengan akses Public untuk stok.');
  }
  return { source: publicRoute, destination: url.href };
}

export function needsUpload(report, lastReport, now = Date.now()) {
  if (now - Date.parse(report.checkedAt) > 15 * minute) return false;
  if (!lastReport) return true;
  return report.available !== lastReport.available ||
    report.transferEstimate !== lastReport.transferEstimate ||
    Date.parse(report.checkedAt) - Date.parse(lastReport.checkedAt) >= 45 * minute;
}

async function configureWebsite(url) {
  const rule = stockRewrite(url);
  const config = JSON.parse(await readFile(vercelConfig, 'utf8'));
  const existing = config.rewrites ?? [];
  if (!existing.some(({ source, destination }) => source === rule.source && destination === rule.destination)) {
    config.rewrites = [...existing.filter(({ source }) => source !== publicRoute), rule];
    await writeFile(vercelConfig, JSON.stringify(config, null, 2) + '\n');
    console.log('Rute stok online siap. Commit dan push konfigurasi ini sekali saja.');
  }
  const source = JSON.parse(await readFile(sourceConfig, 'utf8'));
  if (!source.online) await writeFile(sourceConfig, '{\n  "online": true\n}\n');
}

async function run() {
  const token = process.env.BLOB_READ_WRITE_TOKEN?.trim();
  const interval = Number(process.env.BIBBUX_STOCK_INTERVAL_MINUTES ?? '5');
  if (!token) throw new Error('Isi BLOB_READ_WRITE_TOKEN di file .env.stock lokal.');
  if (!Number.isSafeInteger(interval) || interval < 5 || interval > 60) {
    throw new Error('Interval harus berupa angka bulat antara 5 dan 60 menit.');
  }

  console.log(`Sinkronisasi stok aktif setiap ${interval} menit. Biarkan jendela ini terbuka.`);
  let lastReport;
  do {
    try {
      const report = await readMonitorStock();
      if (Date.now() - Date.parse(report.checkedAt) > 15 * minute) {
        console.log('Menunggu saldo terbaru. Aktifkan Otomatis 5 menit di Bibbux Monitor.');
      } else if (needsUpload(report, lastReport)) {
        const { url } = await put(blobName, JSON.stringify(report), {
          token,
          access: 'public',
          contentType: 'application/json',
          addRandomSuffix: false,
          allowOverwrite: true,
          cacheControlMaxAge: 60,
          abortSignal: AbortSignal.timeout(20_000),
        });
        await configureWebsite(url);
        lastReport = report;
        console.log('Total stok berhasil dikirim ke Vercel Blob.');
      }
    } catch {
      console.error('Sinkronisasi gagal. Periksa Bibbux Monitor, koneksi, dan token Blob. Akan dicoba ulang.');
    }
    await wait(interval * minute);
  } while (true);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await run().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
