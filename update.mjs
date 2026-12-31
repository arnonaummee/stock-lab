// ดึงราคาของหุ้นใน tickers.txt แล้วเขียนลง data.js: รายวัน 5 ปี และรายเดือนตั้งแต่เข้าตลาด
// XAU = ทองคำ ใช้สัญญาฟิวเจอร์ส COMEX (USD ต่อออนซ์) และเก็บในชื่อ "ทอง"
import { readFile, writeFile } from 'node:fs/promises';
const at = f => new URL(f, import.meta.url);
const list = [...new Set((await readFile(at('tickers.txt'), 'utf8')).toUpperCase().split(/[\s,]+/).filter(Boolean))];
const r = x => +x.toFixed(x < 10 ? 4 : 2), out = {}, bad = [];
// ลองซ้ำสูงสุด 3 ครั้ง เผื่อเน็ตสะดุดหรือโดนจำกัดความถี่
const get = async u => { for (let k = 1; ; k++) { try { const res = await fetch(u, { headers: { 'User-Agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(15000) }); if (res.ok) return await res.json(); throw Error('HTTP ' + res.status); } catch (e) { if (k === 3 || e.message === 'HTTP 404') throw e; await new Promise(r => setTimeout(r, k * 3000)); } } };
const now = Math.floor(Date.now() / 1000), from5 = new Date((now - 5 * 365.25 * 86400) * 1000).toISOString().slice(0, 10);
const url = s => `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(s)}?period1=0&period2=${now}&interval=1d&events=div`;
for (const t of list) {
  const gold = t === 'XAU', s = gold ? 'ทอง' : t;
  try {
    const u = url(gold ? 'GC=F' : t.replace('.', '-'));
    const c = (await get(u)).chart.result[0], q = c.indicators.quote[0];
    const day = t => new Date((t + c.meta.gmtoffset) * 1000).toISOString().slice(0, 10);
    const adj = c.indicators.adjclose?.[0].adjclose || q.close, month = new Map(), rows = [];
    // ทองซื้อขายเกือบ 24 ชม. นับว่าจบวันเมื่อเลย 17:00 น. นิวยอร์ก
    const ny = new Date((now + c.meta.gmtoffset) * 1000), today = ny.toISOString().slice(0, 10), open = gold && ny.getUTCHours() < 17;
    c.timestamp.forEach((t, i) => {
      if (q.close[i] == null || q.open[i] == null) return;
      const d = day(t); if (gold && (d > today || d === today && open)) return;
      if (adj[i] > 0) month.set(d.slice(0, 7), +adj[i].toPrecision(6));
      if (d < from5) return;
      const row = [day(t), r(q.open[i]), r(q.high[i]), r(q.low[i]), r(q.close[i]), Math.round(q.volume[i] / 1000)];
      if (rows.length && rows.at(-1)[0] === row[0]) rows[rows.length - 1] = row; else rows.push(row);
    });
    // ตลาดยังไม่ปิด: ตัดแท่งของวันนี้ออก เก็บเฉพาะราคาปิดจริง
    const g = c.meta.currentTradingPeriod?.regular;
    if (!gold && g && Date.now() / 1000 < g.end && rows.at(-1)?.[0] === day(g.start)) rows.pop();
    if (rows.length < 30) throw Error('ข้อมูลน้อยเกินไป');
    out[s] = { name: gold ? 'ทองคำ USD ต่อออนซ์' : c.meta.longName || s, etf: gold || c.meta.instrumentType === 'ETF', rows, lt: [...month],
      div: Object.values(c.events?.dividends || {}).map(d => [day(d.date), d.amount]).sort() };
    console.log(s.padEnd(6), rows.length, 'วัน ถึง', rows.at(-1)[0], rows.at(-1)[4]);
  } catch (e) { bad.push(s); console.log(s.padEnd(6), 'ดึงไม่ได้:', e.message); }
  if (bad.length === 3 && !Object.keys(out).length) break; // สามตัวแรกล้มหมด แหล่งข้อมูลน่าจะล่ม
}
if (!Object.keys(out).length) { console.log('ไม่ได้ข้อมูลเลย ไม่แก้ไฟล์เดิม'); process.exit(1); }
if (bad.length && process.env.GITHUB_ACTIONS) console.log('::warning::ดึงไม่ได้ ใช้ราคาเดิม: ' + bad.join(' '));
if (bad.length) {   // เก็บข้อมูลเดิมของตัวที่ดึงไม่ได้ไว้
  try { const old = JSON.parse((await readFile(at('data.js'), 'utf8')).replace(/^window\.DATA=/, '').replace(/^window\.FX=.*$/m, '').replace(/;\s*$/, ''));
    for (const s of bad) if (old[s]) out[s] = old[s]; } catch {}
}
let fx = '';
try { const c = (await get(url('USDTHB=X').replace('period1=0', 'period1=' + (now - 864000)))).chart.result[0], v = c.indicators.quote[0].close, i = v.findLastIndex(x => x > 0); fx = `window.FX=${JSON.stringify([new Date(c.timestamp[i] * 1000).toISOString().slice(0, 10), +v[i].toFixed(3)])};\n`; console.log('ค่าเงิน', v[i]); }
catch (e) { console.log('ดึงค่าเงินไม่ได้:', e.message); fx = (await readFile(at('data.js'), 'utf8').catch(() => '')).match(/^window\.FX=.*;$/m)?.[0] || ''; if (fx) fx += '\n'; }
await writeFile(at('data.js'), 'window.DATA={\n' + Object.entries(out).map(([k, v]) => JSON.stringify(k) + ':' + JSON.stringify(v)).join(',\n') + '\n};\n' + fx);
console.log('เสร็จแล้ว รีเฟรชหน้าเว็บได้เลย');
