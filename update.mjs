// ดึงราคารายวันย้อนหลัง 5 ปีของหุ้นใน tickers.txt แล้วเขียนลง data.js
import { readFile, writeFile } from 'node:fs/promises';
const at = f => new URL(f, import.meta.url);
const list = [...new Set((await readFile(at('tickers.txt'), 'utf8')).toUpperCase().split(/[\s,]+/).filter(Boolean))];
const r = x => +x.toFixed(x < 10 ? 4 : 2), out = {}, bad = [];
// ลองซ้ำสูงสุด 3 ครั้ง เผื่อเน็ตสะดุดหรือโดนจำกัดความถี่
const get = async u => { for (let k = 1; ; k++) { try { const res = await fetch(u, { headers: { 'User-Agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(15000) }); if (res.ok) return await res.json(); throw Error('HTTP ' + res.status); } catch (e) { if (k === 3 || e.message === 'HTTP 404') throw e; await new Promise(r => setTimeout(r, k * 3000)); } } };
for (const s of list) {
  try {
    const u = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(s.replace('.', '-'))}?range=5y&interval=1d&events=div`;
    const c = (await get(u)).chart.result[0], q = c.indicators.quote[0];
    const day = t => new Date((t + c.meta.gmtoffset) * 1000).toISOString().slice(0, 10);
    const rows = [];
    c.timestamp.forEach((t, i) => {
      if (q.close[i] == null || q.open[i] == null) return;
      const row = [day(t), r(q.open[i]), r(q.high[i]), r(q.low[i]), r(q.close[i]), Math.round(q.volume[i] / 1000)];
      if (rows.length && rows.at(-1)[0] === row[0]) rows[rows.length - 1] = row; else rows.push(row);
    });
    // ตลาดยังไม่ปิด: ตัดแท่งของวันนี้ออก เก็บเฉพาะราคาปิดจริง
    const g = c.meta.currentTradingPeriod?.regular;
    if (g && Date.now() / 1000 < g.end && rows.at(-1)?.[0] === day(g.start)) rows.pop();
    if (rows.length < 30) throw Error('ข้อมูลน้อยเกินไป');
    out[s] = { name: c.meta.longName || s, etf: c.meta.instrumentType === 'ETF', rows,
      div: Object.values(c.events?.dividends || {}).map(d => [day(d.date), d.amount]).sort() };
    console.log(s.padEnd(6), rows.length, 'วัน ถึง', rows.at(-1)[0], rows.at(-1)[4]);
  } catch (e) { bad.push(s); console.log(s.padEnd(6), 'ดึงไม่ได้:', e.message); }
  if (bad.length === 3 && !Object.keys(out).length) break; // สามตัวแรกล้มหมด แหล่งข้อมูลน่าจะล่ม
}
if (!Object.keys(out).length) { console.log('ไม่ได้ข้อมูลเลย ไม่แก้ไฟล์เดิม'); process.exit(1); }
if (bad.length && process.env.GITHUB_ACTIONS) console.log('::warning::ดึงไม่ได้ ใช้ราคาเดิม: ' + bad.join(' '));
if (bad.length) {   // เก็บข้อมูลเดิมของตัวที่ดึงไม่ได้ไว้
  try { const old = JSON.parse((await readFile(at('data.js'), 'utf8')).replace(/^window\.DATA=/, '').replace(/;\s*$/, ''));
    for (const s of bad) if (old[s]) out[s] = old[s]; } catch {}
}
await writeFile(at('data.js'), 'window.DATA={\n' + Object.entries(out).map(([k, v]) => JSON.stringify(k) + ':' + JSON.stringify(v)).join(',\n') + '\n};\n');
console.log('เสร็จแล้ว รีเฟรชหน้าเว็บได้เลย');
