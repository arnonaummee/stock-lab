// สูตรคำนวณทั้งหมด ไม่ยุ่งกับหน้าจอ แถวราคา = [วันที่, เปิด, สูง, ต่ำ, ปิด, ปริมาณ(พัน)]
(g => {
  const sma = (a, n) => { let s = 0; return a.map((x, i) => { s += x; if (i >= n) s -= a[i - n]; return i >= n - 1 ? s / n : null; }); };
  // RSI และ ATR ใช้การเฉลี่ยแบบ Wilder
  const rsi = (c, n = 14) => { let u = 0, d = 0; return c.map((x, i) => {
    if (!i) return null;
    const m = x - c[i - 1], p = Math.max(m, 0), q = Math.max(-m, 0);
    if (i <= n) { u += p / n; d += q / n; if (i < n) return null; }
    else { u = (u * (n - 1) + p) / n; d = (d * (n - 1) + q) / n; }
    return u + d === 0 ? 50 : 100 * u / (u + d); }); };
  const atr = (R, n = 14) => { let a = 0; return R.map((r, i) => {
    if (!i) return null;
    const pc = R[i - 1][4], t = Math.max(r[2] - r[3], Math.abs(r[2] - pc), Math.abs(r[3] - pc));
    if (i <= n) { a += t / n; return i < n ? null : a; }
    return a = (a * (n - 1) + t) / n; }); };
  const mean = a => a.reduce((s, x) => s + x, 0) / a.length;
  const cov = (a, b) => { const x = mean(a), y = mean(b); return a.reduce((s, v, i) => s + (v - x) * (b[i] - y), 0) / (a.length - 1); };
  const maxDD = v => { let p = -Infinity, m = 0; for (const x of v) { p = Math.max(p, x); m = Math.min(m, x / p - 1); } return m; };
  // ผลตอบแทนรายวันของหลายตัว เฉพาะวันที่ทุกตัวมีราคา
  const aligned = (D, syms, n = 252) => {
    const M = syms.map(s => new Map(D[s].rows.map(r => [r[0], r[4]])));
    const days = D[syms[0]].rows.map(r => r[0]).filter(d => M.every(m => m.has(d))).slice(-n - 1);
    return M.map(m => days.slice(1).map((d, i) => m.get(d) / m.get(days[i]) - 1));
  };
  const stats = (D, s, bench = 'VOO') => {
    const R = D[s].rows, c = R.map(r => r[4]), n = c.length - 1, p = c[n];
    const ret = k => n >= k ? p / c[n - k] - 1 : null, last = a => a[n] ?? null;
    const y = R.slice(-252), hi = Math.max(...y.map(r => r[2])), lo = Math.min(...y.map(r => r[3])), w = R.slice(-20);
    const o = { p, date: R[n][0], d1: ret(1), w1: ret(5), m1: ret(21), m3: ret(63), y1: ret(252), s20: last(sma(c, 20)), s50: last(sma(c, 50)), s200: last(sma(c, 200)),
      rsi: last(rsi(c)), atr: last(atr(R)), hi, lo, pos: (p - lo) / (hi - lo), hi20: Math.max(...w.map(r => r[2])), lo20: Math.min(...w.map(r => r[3])),
      dd: maxDD(y.map(r => r[4])) };
    o.atrp = o.atr / p;
    const one = aligned(D, [s])[0]; o.vol = Math.sqrt(cov(one, one) * 252);
    if (D[bench]) { const [a, b] = aligned(D, [s, bench]); o.beta = cov(a, b) / cov(b, b); const br = D[bench].rows, k = br.length - 1; o.rs = k >= 63 && o.m3 != null ? o.m3 - (br[k][4] / br[k - 63][4] - 1) : null; }
    o.trend = o.s200 == null ? 'na' : p > o.s50 && o.s50 > o.s200 ? 'up' : p < o.s50 && o.s50 < o.s200 ? 'down' : 'mix';
    return o;
  };
  // สัดส่วนเงิน เทียบกับสัดส่วนความผันผวนที่แต่ละตัวสร้างให้พอร์ต
  const risk = (D, H) => {
    H = H.filter(([s, q]) => D[s] && q > 0); if (!H.length) return null;
    const v = H.map(([s, q]) => q * D[s].rows.at(-1)[4]), T = v.reduce((a, b) => a + b, 0), w = v.map(x => x / T);
    const X = aligned(D, H.map(h => h[0])), P = X[0].map((_, i) => X.reduce((s, x, j) => s + x[i] * w[j], 0)), V = cov(P, P);
    let e = 1; const curve = [1, ...P.map(r => e *= 1 + r)];
    return { total: T, vol: Math.sqrt(V * 252), dd: maxDD(curve), days: P.length, items: H.map(([s, q], i) => ({ s, q, v: v[i], w: w[i], rc: w[i] * cov(X[i], P) / V })) };
  };
  const STRATS = {
    trend: { name: 'ตามเทรนด์', rule: 'ซื้อเมื่อราคาอยู่เหนือเส้น 50 วัน และเส้น 20 วันอยู่เหนือเส้น 50 วัน ขายเมื่อราคาปิดหลุดเส้น 50 วัน',
      buy: (x, i) => x.c[i] > x.s50[i] && x.s20[i] > x.s50[i], sell: (x, i) => x.c[i] < x.s50[i] },
    dip: { name: 'ซื้อตอนย่อ', rule: 'ซื้อเมื่อ RSI ต่ำกว่า 35 ขณะที่ราคายังเหนือเส้น 200 วัน ขายเมื่อ RSI เกิน 55 หรือถือครบ 15 วันทำการ',
      buy: (x, i) => x.rsi[i] < 35 && x.c[i] > x.s200[i], sell: (x, i, held) => x.rsi[i] > 55 || held >= 15 },
    brk: { name: 'เบรกเอาต์', rule: 'ซื้อเมื่อปิดสูงกว่าจุดสูงสุด 20 วันก่อนหน้า ขายเมื่อปิดต่ำกว่าจุดต่ำสุด 10 วันก่อนหน้า',
      buy: (x, i) => x.c[i] > x.h20[i], sell: (x, i) => x.c[i] < x.l10[i] },
  };
  // สัญญาณเกิดหลังตลาดปิด ซื้อขายที่ราคาเปิดวันถัดไป จึงไม่ใช้ข้อมูลอนาคต
  const backtest = (R, key, { years = 3, fee = 0.0015, stop = 0 } = {}) => {
    const S = STRATS[key], c = R.map(r => r[4]);
    const win = (k, n, f) => R.map((_, i) => i < n ? null : f(...R.slice(i - n, i).map(r => r[k])));
    const x = { c, s20: sma(c, 20), s50: sma(c, 50), s200: sma(c, 200), rsi: rsi(c), h20: win(2, 20, Math.max), l10: win(3, 10, Math.min) };
    const start = Math.max(200, R.length - Math.round(years * 252)); if (start >= R.length - 20) return null;
    let cash = 1, q = 0, ent = null, todo = null, inDays = 0; const eq = [], hold = [], trades = [];
    const h0 = (1 - fee) / R[start][1];
    const exit = (px, d, why) => { cash = q * px * (1 - fee); trades.push({ in: ent.d, out: d, a: ent.px, b: px, r: cash / ent.cash - 1, why }); q = 0; ent = null; };
    if (S.buy(x, start - 1)) todo = 'buy';
    for (let i = start; i < R.length; i++) {
      const [d, o, , l] = R[i];
      if (todo === 'buy') { ent = { d, px: o, cash, i }; q = cash * (1 - fee) / o; cash = 0; }
      else if (todo === 'sell') exit(o, d, 'สัญญาณขาย');
      todo = null;
      if (q) inDays++;
      if (q && stop > 0 && l <= ent.px * (1 - stop)) exit(Math.min(o, ent.px * (1 - stop)), d, 'ตัดขาดทุน');
      else if (q && S.sell(x, i, i - ent.i + 1)) todo = 'sell';
      else if (!q && S.buy(x, i)) todo = 'buy';
      eq.push(q ? q * c[i] : cash); hold.push(h0 * c[i]);
    }
    const W = trades.filter(t => t.r > 0), L = trades.filter(t => t.r <= 0);
    return { days: R.slice(start).map(r => r[0]), eq, hold, trades, open: q ? { ...ent, r: q * c.at(-1) / ent.cash - 1 } : null, ret: eq.at(-1) - 1, hret: hold.at(-1) - 1,
      dd: maxDD([1, ...eq]), hdd: maxDD([1, ...hold]), win: trades.length ? W.length / trades.length : null,
      aw: W.length ? mean(W.map(t => t.r)) : null, al: L.length ? mean(L.map(t => t.r)) : null, inPct: inDays / eq.length };
  };
  // DCA วันทำการแรกของเดือน ปันผลหักภาษี 15% แล้วซื้อคืน
  const dca = (D, W, { years = 3, amt = 100, fee = 0.0015, tax = 0.15, start } = {}) => {
    W = W.filter(([s, w]) => D[s] && w > 0); const T = W.reduce((a, b) => a + b[1], 0); if (!W.length) return null;
    const M = W.map(([s]) => new Map(D[s].rows.map(r => [r[0], r[4]]))), V = W.map(([s]) => new Map(D[s].div || []));
    let days = D[W[0][0]].rows.map(r => r[0]).filter(d => M.every(m => m.has(d)));
    const e = days.at(-1), from = (+e.slice(0, 4) - years) + e.slice(4); days = days.filter(d => start ? d >= start : d > from);
    const q = W.map(() => 0), val = [], put = []; let paid = 0, divs = 0;
    days.forEach((d, i) => {
      M.forEach((m, j) => { const x = V[j].get(d); if (x && q[j]) { const n = q[j] * x * (1 - tax); divs += n; q[j] += n / m.get(d); } });
      if (i ? d.slice(0, 7) !== days[i - 1].slice(0, 7) : start) { paid += amt; W.forEach(([, w], j) => q[j] += amt * w / T * (1 - fee) / M[j].get(d)); }
      if (paid) { val.push([d, q.reduce((s, x, j) => s + x * M[j].get(d), 0)]); put.push(paid); }
    });
    return { val, put, paid, end: val.at(-1)[1], divs, worst: Math.min(...val.map((v, i) => v[1] / put[i] - 1)) };
  };
  // ขนาดไม้: จำนวนที่ทำให้ขาดทุนไม่เกินงบเสี่ยงถ้าโดนจุดตัด รวมค่าธรรมเนียมสองขา
  const size = ({ entry, stop, target, risk, cash, fee }) => {
    if (!(entry > 0 && stop > 0 && stop < entry && cash > 0 && risk > 0)) return null;
    const per = entry - stop + fee * (entry + stop), byRisk = risk / per, byCash = cash / (entry * (1 + fee)), q = Math.min(byRisk, byCash);
    const gain = target > entry ? q * (target - entry - fee * (entry + target)) : null, loss = q * per;
    return { q, cost: q * entry * (1 + fee), loss, gain, rr: gain && gain / loss, need: gain > 0 ? loss / (loss + gain) : null, capped: byCash < byRisk, even: entry * (1 + fee) / (1 - fee) };
  };
  // ---------- วางแผน DCA ----------
  const med = a => { const b = [...a].sort((x, y) => x - y), n = b.length; return n ? (b[(n - 1) >> 1] + b[n >> 1]) / 2 : null; };
  const sum = a => a.length ? { n: a.length, loss: a.filter(x => x < 0).length / a.length, med: med(a), worst: Math.min(...a), best: Math.max(...a) } : null;
  // lt = [[เดือน, ราคารวมปันผล]] ลองซื้อทุกเดือนในอดีตแล้วถือครบตามปี
  const holdStats = (lt, years) => { const v = lt.map(x => x[1]), k = years * 12; return sum(v.slice(0, Math.max(0, v.length - k)).map((p, i) => v[i + k] / p - 1)); };
  // เดือนที่ราคาต่ำกว่าจุดสูงสุด 12 เดือนอย่างน้อย level แล้วอีก 1 ปีถัดมาเป็นอย่างไร
  const dipStats = (lt, level) => { const v = lt.map(x => x[1]), a = []; for (let i = 12; i + 12 < v.length; i++) if (v[i] / Math.max(...v.slice(i - 12, i + 1)) - 1 <= -level) a.push(v[i + 12] / v[i] - 1); return sum(a); };
  // ออมเท่ากันทุกเดือนครบตามปี: กำไรเทียบเงินที่ใส่
  const saveStats = (lt, years) => { const v = lt.map(x => x[1]), k = years * 12, a = []; for (let i = 0; i + k < v.length; i++) { let q = 0; for (let j = 0; j < k; j++) q += 1 / v[i + j]; a.push(q * v[i + k] / k - 1); } return sum(a); };
  // แบ่งเงินเดือนนี้ A = [{s, v มูลค่า, t เป้า, dip เข้าเงื่อนไขย่อ}] ตามกติกาที่ผู้ใช้ตั้ง
  const allocate = (A, B, { mode = 'fill', boost = 1, cap = 0, min = 0 } = {}) => {
    const V = A.reduce((s, a) => s + a.v, 0);
    let L = A.filter(a => a.t > 0 && !(cap > 0 && V > 0 && a.v / V >= cap)).map(a => ({ s: a.s, v: a.v, u: a.t * (a.dip ? boost : 1) }));
    if (!(B > 0) || !L.length) return [];
    const T = A.reduce((s, a) => s + (a.t > 0 ? a.t * (a.dip ? boost : 1) : 0), 0);
    for (;;) {
      const U = L.reduce((s, a) => s + a.u, 0);
      L.forEach(a => a.x = mode === 'fill' ? Math.max(0, a.u / T * (V + B) - a.v) : a.u / U);
      let X = L.reduce((s, a) => s + a.x, 0); if (!X) { L.forEach(a => a.x = a.u); X = U; }
      L.forEach(a => a.b = B * a.x / X); L = L.filter(a => a.b > 0).sort((p, q) => q.b - p.b);
      if (L.length > 1 && L.at(-1).b < min) L.pop(); else break;
    }
    L.forEach(a => a.b = Math.floor(a.b)); L[0].b += Math.round(B - L.reduce((s, a) => s + a.b, 0));
    return L.map(a => ({ s: a.s, b: a.b }));
  };
  // ความเคลื่อนไหวไปทางเดียวกับพอร์ตแค่ไหน (1 = เหมือนกัน)
  const corr = (D, s, H) => { const o = H.filter(h => h[0] !== s); if (!o.length) return null; const X = aligned(D, [s, ...o.map(h => h[0])]), w = o.map(([k, q]) => q * D[k].rows.at(-1)[4]), T = w.reduce((a, b) => a + b, 0), P = X[0].map((_, i) => w.reduce((a, x, j) => a + x / T * X[j + 1][i], 0)); return cov(X[0], P) / Math.sqrt(cov(P, P) * cov(X[0], X[0])); };
  // เงินที่จะมีเมื่อโตปีละ r: ก้อนเดิม + ใส่ทุกสิ้นเดือน และเงินต่อเดือนที่ต้องใส่ให้ถึงเป้า
  const grow = (r, y) => { const i = (1 + r) ** (1 / 12) - 1, k = y * 12; return [(1 + i) ** k, i ? ((1 + i) ** k - 1) / i : k]; };
  const future = (now, pm, r, y) => { const [a, b] = grow(r, y); return now * a + pm * b; };
  const needPM = (goal, now, r, y) => { const [a, b] = grow(r, y); return Math.max(0, (goal - now * a) / b); };
  g.E = { future, needPM, holdStats, dipStats, saveStats, allocate, corr, sma, rsi, atr, stats, risk, STRATS, backtest, dca, size, maxDD, aligned };
})(globalThis);
