{
const $ = id => document.getElementById(id), esc = x => String(x).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const store = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };
const D = window.DATA || {};
// ข้อมูลที่ดึงผ่านหน้าเว็บ ใช้แทนเมื่อใหม่กว่าใน data.js
const extra = load('stocklab.extra', {});
const merge = (s, x) => { const o = D[s]; if (!o || x.rows.at(-1)[0] > o.rows.at(-1)[0]) D[s] = { name: o?.name || x.name, etf: o?.etf ?? x.etf, rows: x.rows, div: o?.div || [], lt: o?.lt }; };
for (const s in extra) merge(s, extra[s]);
const S = Object.assign({ hold: window.PORTFOLIO || [], fx: 33.99, fee: 0.15, dcaAmt: 1000, dcaYr: 3, sym: 'NVDA', range: 252, strat: 'trend', yr: 3, stop: 0, cash: 5000, risk: 100, filter: 'all', sort: 'm3', dir: -1, journal: [], buys: [], plan: null, goals: [{ name: 'เป้าตัวอย่าง', amt: 50000, of: 'all' }], hr: 63, gauge: 'w', fold: false, tgt: null, planMon: '', mode: 'fill', min: 50, dip: 20, boost: 1, cap: 0, rules: {}, spr: 0, auAmt: 100, auYr: 3, cs: 'l3', cd: 1, pv: 0, fxDate: '', base: null, nAmt: 100000, nYr: 5 }, load('stocklab', {}));
// ภาพพอร์ตชุดใหม่: เพิ่มเฉพาะตัวที่ยังไม่มี ไม่ทับจำนวนที่ผู้ใช้แก้
if (window.PORTFOLIO && S.pv < window.PORTFOLIO_VER) { for (const h of window.PORTFOLIO) if (!S.hold.some(x => x[0] === h[0])) S.hold = [...S.hold, h]; for (const s in window.COST || {}) S.rules = { [s]: { cost: window.COST[s] }, ...S.rules }; if (window.PORTFOLIO.every(h => h[0] === 'ทอง' || S.hold.some(x => x[0] === h[0] && Math.abs(x[1] - h[1]) < 1e-9)) && S.hold.length === window.PORTFOLIO.length) S.base = window.COST_STOCKS ?? null; S.pv = window.PORTFOLIO_VER; }
if (window.FX && window.FX[0] > S.fxDate) { S.fx = window.FX[1]; S.fxDate = window.FX[0]; }
if (!D[S.sym]) S.sym = Object.keys(D)[0];
const save = () => store('stocklab', S);
const n = (x, d = 2) => x == null || !isFinite(x) ? '–' : x.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
const pc = (x, d = 1) => x == null || !isFinite(x) ? '–' : (x > 0 ? '+' : '') + n(x * 100, d) + '%';
const col = (x, d) => x == null ? '–' : `<span class="${x >= 0 ? 'up' : 'dn'}">${x >= 0 ? '▲' : '▼'} ${n(Math.abs(x) * 100, d ?? 1)}%</span>`;
const MON = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
const dt = s => +s.slice(8) + ' ' + MON[+s.slice(5, 7) - 1] + ' ' + (+s.slice(0, 4) + 543) % 100;
const fig = (v, l) => `<div><b>${v}</b><span>${l}</span></div>`;
const px = s => D[s]?.rows.at(-1)[4];
const TR = { up: 'ขาขึ้น', down: 'ขาลง', mix: 'ก้ำกึ่ง', na: 'ข้อมูลไม่พอ' };
const cache = {}, st = s => cache[s] ??= E.stats(D, s);

// ---------- กราฟเส้น ----------
const charts = {};
function chart(id, days, series, o = {}) { charts[id] = [days, series, o]; draw(id); }
function draw(id) {
  const c = charts[id], svg = $(id); if (!c || !svg.clientWidth) return;
  const [days, series, o] = c, W = svg.clientWidth, H = +svg.getAttribute('height'), L = 8, R = 62, T = 10, B = 24, fmt = o.fmt || (x => n(x, 0));
  const all = series.flatMap(s => s.v.filter(x => x != null)).concat(o.lines?.map(l => l.y) || []);
  let lo = o.min ?? Math.min(...all), hi = o.max ?? Math.max(...all); if (hi === lo) hi = lo + 1;
  if (o.min == null) { const p = (hi - lo) * .06; lo = lo < 0 ? lo - p : Math.max(0, lo - p); hi += p; }
  const X = i => L + i / Math.max(1, days.length - 1) * (W - L - R), Y = v => T + (hi - v) / (hi - lo) * (H - T - B);
  let h = '';
  const ticks = o.ticks || (() => { const raw = (hi - lo) / 4, m = 10 ** Math.floor(Math.log10(raw)), k = [1, 2, 2.5, 5, 10].map(x => x * m).find(x => x >= raw), a = []; for (let v = Math.ceil(lo / k) * k; v <= hi; v += k) a.push(v); return a; })();
  for (const v of ticks) h += `<line x1="${L}" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--line)"/><text x="${W - R + 8}" y="${Y(v) + 4}">${fmt(v)}</text>`;
  const k = Math.max(2, Math.floor(W / 150));
  for (let j = 0; j < k; j++) { const i = Math.round(j * (days.length - 1) / (k - 1)); h += `<text x="${X(i)}" y="${H - 6}" text-anchor="${j ? j === k - 1 ? 'end' : 'middle' : 'start'}">${dt(days[i])}</text>`; }
  for (const s of series) { let p = '', on = false; s.v.forEach((v, i) => { if (v == null) { on = false; return; } p += (on ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(v).toFixed(1); on = true; }); h += `<path d="${p}" fill="none" stroke="${s.c}" stroke-width="2" stroke-linejoin="round"/>`; }
  svg.innerHTML = h + `<line class="x" y1="${T}" y2="${H - B}" stroke="var(--mut)" visibility="hidden"/>`;
  const line = svg.querySelector('.x'), tip = $('tip');
  svg.onpointermove = e => {
    const b = svg.getBoundingClientRect(), i = Math.max(0, Math.min(days.length - 1, Math.round((e.clientX - b.left - L) / (W - L - R) * (days.length - 1))));
    line.setAttribute('x1', X(i)); line.setAttribute('x2', X(i)); line.setAttribute('visibility', 'visible');
    tip.innerHTML = dt(days[i]) + series.map(s => `<div><i style="background:${s.c}"></i><b>${s.v[i] == null ? '–' : (o.tip || fmt)(s.v[i])}</b> ${s.n}</div>`).join('');
    tip.hidden = false; const w = tip.offsetWidth; tip.style.left = Math.max(8, e.clientX + 16 + w > innerWidth ? e.clientX - w - 16 : e.clientX + 16) + 'px'; tip.style.top = Math.max(8, e.clientY - tip.offsetHeight - 12) + 'px';
  };
  svg.onpointerleave = () => { tip.hidden = true; line.setAttribute('visibility', 'hidden'); };
}
const key = a => a.map(s => `<span><i style="background:${s.c}"></i>${s.n}</span>`).join('');
const ro = new ResizeObserver(es => es.forEach(e => draw(e.target.id)));
['dcaSvg', 'sSvg', 'sRsi', 'tSvg'].forEach(i => ro.observe($(i)));

// ---------- แต่ละหน้า ----------
const V = {
  dca() {
    const M = monthPlan(), ctx = planCtx(), tot = M.list.reduce((a, x) => a + x[1], 0);
    $('mTitle').textContent = !ctx.A.length ? 'ใส่หุ้นที่ถือก่อนจึงจะร่างแผนได้' : `${MONF[+today().slice(5, 7) - 1]}นี้ ${n(tot, 0)} บาท แบ่งลง ${M.list.length} ตัว`;
    const by = Object.fromEntries(ctx.A.map(a => [a.s, a]));
    $('mList').innerHTML = M.list.map(([s, b]) => { const a = by[s] || {}, gap = (a.t - a.w) * 100, why = [a.t == null ? '' : Math.abs(gap) < .05 ? 'อยู่ตรงเป้าพอดี' : gap > 0 ? `ต่ำกว่าเป้า ${n(gap, 1)} จุด` : `สูงกว่าเป้า ${n(-gap, 1)} จุด`, a.dip ? `ลงถึงเกณฑ์เตือน${+S.boost > 1 ? ' ให้น้ำหนัก ' + S.boost + ' เท่า' : ''}` : ''].filter(Boolean).join(' · '); return `<div class="q"><div><b>${esc(s)}</b><span>${why}</span></div><strong>${n(b, 0)} บาท</strong></div>`; }).join('') || (ctx.A.length ? '<p class="m">ไม่มีตัวที่เข้ากติกา ลองดูเงินต่อเดือน เพดาน หรือเป้าอีกครั้ง</p>' : '<a class="btn" href="#port">ใส่พอร์ต</a>');
    const skip = ctx.A.filter(a => a.t > 0 && !M.list.some(x => x[0] === a.s)).map(a => a.s);
    $('mNote').textContent = !ctx.A.length ? '' : (M.locked ? 'ใช้แผนนี้อยู่ในเดือนนี้' : 'ยังเป็นร่าง จะเปลี่ยนตามราคาและกติกา') + (skip.length ? ` เดือนนี้ข้าม ${skip.join(', ')} เพราะเกินเป้า เกินเพดาน หรือได้ไม่ถึงขั้นต่ำ` : '');
    $('mUse').textContent = M.locked ? 'ไปจดการซื้อ' : 'ใช้แผนนี้เดือนนี้'; $('mUse').disabled = !M.list.length; $('mUndo').hidden = !M.locked;
    $('tgNote').textContent = S.tgt ? 'ตัวเลขเล็กคือสัดส่วนตอนนี้' : 'คุณยังไม่ได้ตั้งเป้า ตอนนี้ใช้สัดส่วนปัจจุบันไปก่อน แผนจึงแค่เติมให้พอร์ตคงรูปเดิม';
    if (!$('tgRows').contains(document.activeElement)) $('tgRows').innerHTML = ctx.A.map(a => `<label class="tg"><b>${esc(a.s)}</b><span>ตอนนี้ ${n(a.w * 100, 1)}%</span><input type="number" min="0" max="100" step="any" inputmode="decimal" data-tg="${esc(a.s)}" aria-label="เป้า ${esc(a.s)} เปอร์เซ็นต์" value="${S.tgt ? +(S.tgt[a.s] || 0) : +(a.w * 100).toFixed(1)}"></label>`).join('');
    const now = ctx.T, y = Math.max(1, Math.min(50, +S.nYr || 1)), pm = +S.dcaAmt || 0;
    $('nTitle').textContent = `ถ้าอยากมี ${n(+S.nAmt, 0)} บาทใน ${n(y, 0)} ปี ต้องใส่เดือนละเท่าไร`;
    $('nT').innerHTML = `<tr><th>ถ้าพอร์ต</th><th>ต้องใส่/เดือน</th><th>ใส่ ${n(pm, 0)} จะมี</th></tr>` + [[-.03, 'ลดลงปีละ 3%'], [0, 'ไม่โตเลย'], [.05, 'โตปีละ 5%'], [.08, 'โตปีละ 8%']].map(([r, t]) => { const q = E.needPM(+S.nAmt, now, r, y); return `<tr><td>${t}</td><td><b>${q ? n(Math.ceil(q), 0) : 'ไม่ต้องเพิ่ม'}</b></td><td>${n(E.future(now, pm, r, y), 0)}</td></tr>`; }).join('');
    const sm = S.tgt ? ctx.A.reduce((x, a) => x + (+S.tgt[a.s] || 0), 0) : 100; $('tgSum').textContent = Math.abs(sm - 100) < .5 ? 'รวม 100%' : `รวม ${n(sm, 1)}% ระบบจะเทียบสัดส่วนให้เป็น 100% เอง`;
  },
  hold() {
    const s = S.sym, d = D[s], L = d.lt || [], o = st(s), held = S.hold.some(h => h[0] === s && h[1] > 0), yrs = Math.floor(L.length / 12); pick('kSym', s);
    const R = [1, 2, 3, 5, 10].map(y => [y, E.holdStats(L, y)]).filter(x => x[1] && x[1].n >= 6);
    const safe = R.find((x, i) => R.slice(i).every(z => z[1].loss <= .1)), young = L.length && L[0][0] > '2009-06';
    $('kTitle').textContent = !R.length || yrs < 10 ? `${s} มีประวัติแค่ ${yrs} ปี ยังสรุปไม่ได้ว่าควรถือนานแค่ไหน` : safe ? `${s}: ในอดีตต้องถือราว ${safe[0]} ปี โอกาสขาดทุนจึงเหลือไม่เกิน 10%` : `${s}: ในอดีตถือ ${R.at(-1)[0]} ปีก็ยังมีโอกาสขาดทุน ${n(R.at(-1)[1].loss * 100, 0)}%`;
    $('kSub').textContent = L.length ? `ลองซื้อทุกเดือนตั้งแต่ปี ${+L[0][0].slice(0, 4) + 543} รวมปันผลก่อนภาษี${yrs < 10 ? ` ประวัติมีแค่ ${yrs} ปี ยังไม่ผ่านช่วงตลาดแย่ยาวๆ ตัวเลขจึงดูดีเกินจริงได้` : young ? ' ยังไม่รวมวิกฤตปี 2551 ตัวเลขจึงดูดีกว่าที่ควรคาดหวัง' : ''}` : 'หุ้นที่เพิ่มผ่านหน้าเว็บยังไม่มีประวัติระยะยาว';
    $('kBars').innerHTML = R.map(([y, r]) => `<div class="hb"><b>ถือ ${y} ปี</b><div><div class="tr"><i style="width:${r.loss * 100}%"></i></div><span>ขาดทุน ${n(r.loss * 100, 0)}% ของครั้ง · กลางๆ ${pc(r.med, 0)} · แย่สุด ${pc(r.worst, 0)}</span></div></div>`).join('') || '<p class="m">ยังไม่มีข้อมูลพอ</p>';
    $('kNote').textContent = R.length ? 'ผลตอบแทนเป็นยอดรวมตลอดช่วงที่ถือ ไม่ใช่ต่อปี คิดเป็น USD ช่วงเวลาซ้อนกัน จึงไม่ใช่การทดลองที่เป็นอิสระต่อกัน' : '';
    const dd = o.p / o.hi - 1, lv = (+S.dip || 20) / 100, k = E.dipStats(L, lv);
    $('kDipT').textContent = `ตอนนี้ต่ำกว่าจุดสูงสุด 1 ปี ${n(-dd * 100, 0)}%`; $('kDip').textContent = dipText(k, lv);
    const r = S.rules[s] || {}; $('kRuleT').textContent = `แผนของคุณสำหรับ ${s}`; $('kKind').value = r.kind || ''; put('kCost', r.cost); put('kTp', r.tp); put('kSl', r.sl); put('kRev', r.rev);
    $('kState').innerHTML = r.cost > 0 ? `ตอนนี้ ${col(o.p / r.cost - 1)} จากต้นทุน` : held ? 'ใส่ต้นทุนเพื่อดูกำไรขาดทุน' : '';
    const C = [['s', 'ชื่อ'], ['l1', 'ขาดทุนถ้าถือ 1 ปี'], ['l3', 'ถ้าถือ 3 ปี'], ['w3', '3 ปีแย่สุด'], ['dd', 'ต่ำกว่าจุดสูงสุด'], ['co', 'ไปทางเดียวกับพอร์ต'], ['yr', 'ประวัติ (ปี)']];
    const rows = Object.keys(D).map(q => { const l = D[q].lt || [], h3 = E.holdStats(l, 3), g = h3 && h3.n >= 6 ? h3 : null, x = st(q); return { s: q, l1: E.holdStats(l, 1)?.loss, l3: g?.loss, w3: g?.worst, dd: x.p / x.hi - 1, co: coOf(q), yr: Math.floor(l.length / 12), own: S.hold.some(h => h[0] === q && h[1] > 0) }; }).sort((a, b) => { const x = a[S.cs], y = b[S.cs]; return x == null ? 1 : y == null ? -1 : (x < y ? -1 : x > y ? 1 : 0) * S.cd; });
    const p0 = x => x == null ? '–' : n(x * 100, 0) + '%';
    $('cT').innerHTML = `<thead><tr>${C.map(([c, t]) => `<th aria-sort="${S.cs === c ? S.cd > 0 ? 'ascending' : 'descending' : 'none'}"><button data-cs="${c}" aria-pressed="${S.cs === c}">${t}${S.cs === c ? S.cd > 0 ? ' ↑' : ' ↓' : ''}</button></th>`).join('')}</tr></thead><tbody>${rows.map(x => `<tr><td><button class="t sym" data-ks="${esc(x.s)}">${esc(x.s)}</button>${x.own ? '<small class="m"> ถืออยู่</small>' : ''}</td><td>${p0(x.l1)}</td><td>${p0(x.l3)}</td><td>${p0(x.w3)}</td><td>${p0(x.dd)}</td><td>${n(x.co)}</td><td>${x.yr}</td></tr>`).join('')}</tbody>`;
  },
  gold() {
    const h = S.hold.find(x => x[0] === 'ทอง'), has = !!(D['ทอง'] && h && h[1] > 0); $('goldNo').hidden = has; $('goldYes').hidden = !has; if (!has) return;
    const p = px('ทอง'), v = h[1] * p, T = E.risk(D, S.hold).total, r = S.rules['ทอง'] || {}, c = +r.cost || 0, sp = (+S.spr || 0) / 100, ev = c / (1 - sp), o = st('ทอง');
    $('auTitle').textContent = c ? (p >= ev ? `ทองของคุณกำไรอยู่ ${n((p * (1 - sp) / c - 1) * 100, 1)}%` : `ทองต้องขึ้นอีก ${n((ev / p - 1) * 100, 1)}% จึงขายแล้วไม่ขาดทุน`) : 'ใส่ต้นทุนเพื่อดูจุดคุ้มทุน';
    $('auFigs').innerHTML = fig(n(v * S.fx, 0) + ' บาท', `${n(h[1], 4)} ออนซ์ ≈ ${n(h[1] * 31.1035, 2)} กรัม`) + fig(n(v / T * 100, 0) + '%', 'ของพอร์ตรวม') + fig(n(-(p / o.hi - 1) * 100, 0) + '%', 'ต่ำกว่าจุดสูงสุด 1 ปี') + (c ? fig(col(p / c - 1), 'จากต้นทุน ก่อนหักส่วนต่าง') : '');
    put('auCost', r.cost); put('auSpr', S.spr); put('auAmt', S.auAmt); $('auYr').value = S.auYr;
    $('auEven').innerHTML = c ? `จุดคุ้มทุน <b>$${n(ev)}</b> ต่อออนซ์ ราคาล่าสุด $${n(p)}${sp ? '' : ' ยังไม่ได้ใส่ส่วนต่างราคา จุดคุ้มทุนจริงจึงสูงกว่านี้'}` : 'ดูต้นทุนต่อ oz ในแอป Dime';
    const a = +S.auAmt || 0, y = +S.auYr, z = E.saveStats(D['ทอง'].lt || [], y), put0 = a * y * 12, B = x => n(put0 * (1 + x), 0);
    $('auSave').innerHTML = z && a ? `<div class="figs">${fig(n(put0, 0), 'บาทที่ใส่ทั้งหมด')}${fig(B(z.med), 'บาท ผลกลางๆ ในอดีต')}</div><p>เคยแย่สุดเหลือ ${B(z.worst)} บาท ดีสุด ${B(z.best)} บาท และขาดทุน ${n(z.loss * 100, 0)}% ของช่วงที่ลองตั้งแต่ปี 2543</p><p class="m s">ถ้าใช้เป้าสัดส่วนที่ตั้งไว้ ทองควรมีมูลค่า ${n(targetW('ทอง') * T * S.fx, 0)} บาท ตอนนี้มี ${n(v * S.fx, 0)} บาท</p>` : '<p class="m">ใส่จำนวนเงินเพื่อดูผลในอดีต</p>';
  },
  more() {},
  home() {
    const H = S.hold.filter(([s, q]) => D[s] && q > 0), has = !!H.length;
    $('homeEmpty').hidden = has; $('homeBody').hidden = !has; if (!has) return;
    // มูลค่าพอร์ต: จำนวนหุ้นวันนี้ × ราคาในอดีต
    const M = H.map(([s]) => new Map(D[s].rows.map(r => [r[0], r[4]]))), days = D[H[0][0]].rows.map(r => r[0]).filter(d => M.every(m => m.has(d))).slice(-S.hr - 1);
    hc = { days, v: days.map(d => S.fx * H.reduce((a, [, q], i) => a + q * M[i].get(d), 0)), i: days.length - 1 };
    $('hRange').innerHTML = [[21, '1 เดือน'], [63, '3 เดือน'], [252, '1 ปี']].map(([v, t]) => `<button data-hr="${v}" aria-pressed="${S.hr === v}">${t}</button>`).join('');
    $('hCard').classList.toggle('fold', !!S.fold); $('hFold').setAttribute('aria-expanded', !S.fold); $('hFold').setAttribute('aria-label', S.fold ? 'เปิดกราฟ' : 'พับกราฟ');
    drawHome();
    const AL = alerts(); $('aTitle').textContent = AL.length ? `เรื่องที่ควรดู ${AL.length} เรื่อง` : 'ไม่มีเรื่องที่ถึงเกณฑ์ของคุณ';
    $('aList').innerHTML = AL.map(([s, t, x]) => `<div class="al"><p><button class="t sym" style="padding:0" data-ks="${esc(s)}">${esc(s)}</button> ${esc(t)}</p><p>${esc(x)}</p></div>`).join('') || '<p class="m" style="margin:0">ตั้งเกณฑ์ได้ในแผนเดือนนี้ และในหน้าระยะถือ</p>';
    // ตัวในรายชื่อที่ยังไม่ได้ถือ แต่ลงถึงเกณฑ์
    const W = Object.keys(D).filter(s => !S.hold.some(h => h[0] === s && h[1] > 0) && isDip(s)).map(s => [s, st(s).p / st(s).hi - 1]).sort((x, y) => x[1] - y[1]);
    if (W.length) $('aList').innerHTML += `<div class="al"><p>ยังไม่ได้ถือ แต่ลงถึงเกณฑ์ ${+S.dip}%</p><div class="row" style="margin:8px 0">${W.map(([s, v]) => `<button data-ks="${esc(s)}">${esc(s)} ลง ${n(-v * 100, 0)}%</button>`).join('')}</div><p>กดเพื่อดูว่าอดีตหลังลงแรงเป็นอย่างไร การลงแรงอย่างเดียวไม่ได้แปลว่าน่าซื้อ</p></div>`;
    // ของที่ถือและผลตอบแทน
    { const O = H.map(([s, q]) => { const p = px(s), c = S.rules[s]?.cost > 0 ? S.rules[s].cost : null, R = D[s].lt || []; return { s, v: q * p, k: c && q * c, g: c && p / c - 1, y: R.length > 12 ? R.at(-1)[1] / R.at(-13)[1] - 1 : null }; }).sort((a, b) => b.v - a.v), sm = (a, k) => a.reduce((x, o) => x + o[k], 0);
      const V = sm(O, 'v'), stk = O.filter(o => o.s !== 'ทอง'), au = O.find(o => o.s === 'ทอง'), kS = stk.length ? stk.every(o => o.k) ? sm(stk, 'k') : S.base : 0, K = kS != null && (!au || au.k) ? kS + (au?.k || 0) : null, th = x => n(x * S.fx, 0);
      $('oTitle').textContent = K ? `ถืออยู่ ${O.length} อย่าง ${V >= K ? 'กำไร' : 'ขาดทุน'}รวม ${n(Math.abs(V - K) * S.fx, 0)} บาท (${pc(V / K - 1)})` : `ถืออยู่ ${O.length} อย่าง`;
      $('oSub').innerHTML = K ? `ใส่ไปแล้วราว ${th(K)} บาท${kS && stk.length ? ` · หุ้นและกองทุน ${col(sm(stk, 'v') / kS - 1)}` : ''}${au?.k ? ` · ทอง ${col(au.g)}` : ''} · คิดเป็น USD แล้วแปลงด้วยค่าเงินวันนี้ ยังไม่รวมปันผล` : 'ใส่ต้นทุนให้ครบทุกตัวเพื่อดูกำไรขาดทุนรวม';
      $('oT').innerHTML = '<tr><th>ชื่อ</th><th>มูลค่า (บาท)</th><th>ของคุณ</th><th>1 ปี</th></tr>' + O.map(o => `<tr><td><button class="t sym" style="padding:0" data-ks="${esc(o.s)}">${esc(o.s)}</button> <small class="m">${n(o.v / V * 100, 0)}%</small></td><td>${th(o.v)}</td><td>${o.k ? col(o.g) : '<span class="m">–</span>'}</td><td>${col(o.y)}</td></tr>`).join('');
      const one = stk.filter(o => !D[o.s].etf), etf = stk.filter(o => D[o.s].etf), big = etf.filter(o => ['VOO', 'QQQ', 'JEPQ'].includes(o.s)).map(o => o.s);
      $('oMix').textContent = `"ของคุณ" คือกำไรเทียบต้นทุนที่ใส่ไว้ "1 ปี" คือผลของตัวนั้นใน 12 เดือน รวมปันผล ไม่ใช่กำไรของคุณ · หุ้นรายตัว ${n(sm(one, 'v') / V * 100, 0)}% กองทุน ${n(sm(etf, 'v') / V * 100, 0)}% ทอง ${n((au?.v || 0) / V * 100, 0)}%` + (big.length && one.length ? ` ข้างใน ${big.join(' และ ')} เน้นหุ้นใหญ่สหรัฐ จึงซ้ำกับหุ้นรายตัวที่คุณถือได้` : ''); }
    // DCA เดือนนี้
    const P = planOf(), tot = Object.values(P).reduce((a, b) => a + b, 0), mon = today().slice(0, 7), B = S.buys.filter(b => b.d.slice(0, 7) === mon), sum = B.reduce((a, b) => a + b.thb, 0);
    $('dTitle').textContent = `DCA เดือน${MONF[+mon.slice(5) - 1]}`;
    $('dNum').innerHTML = `${n(sum, 0)}<small> / ${n(tot, 0)} บาท</small>`;
    $('dBar').style.width = (tot ? Math.min(1, sum / tot) * 100 : 0) + '%';
    $('dMsg').textContent = !tot ? 'ยังไม่มีแผน กดดูแผนเพื่อเริ่ม' : sum >= tot ? 'ครบตามแผนแล้ว' : `เหลืออีก ${n(tot - sum, 0)} บาท กดชื่อหุ้นเมื่อซื้อในแอปแล้ว`;
    $('dList').innerHTML = Object.entries(P).map(([s, a]) => { const g = B.filter(b => b.s === s).reduce((x, b) => x + b.thb, 0), ok = g >= a; return `<button data-buy="${esc(s)}" class="${ok ? 'ok' : ''}"><b>${ok ? '✓ ' : ''}${esc(s)}</b><span>${g ? n(g, 0) + ' / ' : ''}${n(a, 0)} บาท</span></button>`; }).join('');
    // เกจครึ่งวง
    const r = E.risk(D, H), k = S.gauge === 'rc' ? 'rc' : 'w', top = [...r.items].sort((a, b) => b.w - a.w).slice(0, 7).map(i => i.s);
    let it = r.items.filter(i => r.items.length <= 8 || top.includes(i.s)).map((i, j) => ({ ...i, c: HUE[j] }));
    if (r.items.length > 8) { const o = r.items.filter(i => !top.includes(i.s)), z = f => o.reduce((a, i) => a + i[f], 0); it.push({ s: 'อื่นๆ', v: z('v'), w: z('w'), rc: z('rc'), c: HUE[7] }); }
    const pos = it.map(i => Math.max(0, i[k])), T = pos.reduce((a, b) => a + b, 0), sel = it.find(i => i.s === gsel);
    let at = 0; const pt = (a, R) => `${(150 - R * Math.cos(a)).toFixed(2)} ${(146 - R * Math.sin(a)).toFixed(2)}`;
    $('gSvg').innerHTML = it.map((i, j) => { const a = at * Math.PI, b = (at += pos[j] / T) * Math.PI, g = Math.min(.012, (b - a) / 4); return `<path data-g="${esc(i.s)}" d="M${pt(a + g, 118)}A118 118 0 0 1 ${pt(b - g, 118)}" fill="none" stroke="${i.c}" stroke-width="${sel === i ? 42 : 32}" opacity="${sel && sel !== i ? .3 : 1}"/>`; }).join('');
    $('gNum').textContent = sel ? n(sel[k] * 100, 1) + '%' : n(r.total * S.fx, 0) + ' บาท';
    $('gLab').textContent = sel ? `${sel.s} · ${n(sel.v * S.fx, 0)} บาท` : k === 'rc' ? 'แบ่งตามความผันผวน' : 'แบ่งตามเงิน';
    $('gMode').innerHTML = [['w', 'เงิน'], ['rc', 'ความผันผวน']].map(([v, t]) => `<button data-gm="${v}" aria-pressed="${k === v}">${t}</button>`).join('');
    $('gChips').innerHTML = it.map(i => `<button data-g="${esc(i.s)}" aria-pressed="${sel === i}"><i style="background:${i.c}"></i>${esc(i.s)} <span>${n(i[k] * 100, 0)}%</span></button>`).join('');
    // เป้าหมาย
    $('goals').innerHTML = S.goals.map((g, j) => { const h = H.find(x => x[0] === g.of), cur = g.of === 'all' ? r.total * S.fx : h ? h[1] * px(h[0]) * S.fx : 0, f = Math.min(1, cur / g.amt), per = g.of === 'all' ? tot : P[g.of] || 0, m = Math.ceil((g.amt - cur) / per);
      return `<li><svg viewBox="0 0 60 60" width="60" height="60" aria-hidden="true"><circle cx="30" cy="30" r="25" fill="none" stroke="var(--line)" stroke-width="7"/><circle cx="30" cy="30" r="25" fill="none" stroke="var(--acc)" stroke-width="7" stroke-linecap="round" stroke-dasharray="${f * 157.08} 158" transform="rotate(-90 30 30)"/><text x="30" y="35" text-anchor="middle" style="fill:var(--ink)">${Math.floor(f * 100)}%</text></svg><div><b>${esc(g.name)}</b><span>${n(cur, 0)} / ${n(g.amt, 0)} บาท</span><span>${cur >= g.amt ? 'ถึงเป้าแล้ว' : per > 0 ? `อีกราว ${m >= 24 ? n(m / 12, 1) + ' ปี' : m + ' เดือน'} ถ้าใส่เดือนละ ${n(per, 0)} บาท และราคาไม่ขยับ` : 'ยังไม่มีเงิน DCA ในแผนสำหรับเป้านี้'}</span></div><button class="t" data-gd="${j}" aria-label="ลบเป้า ${esc(g.name)}">ลบ</button></li>`; }).join('') || '<li class="m">ยังไม่มีเป้าหมาย</li>';
    // ประวัติซื้อ
    $('bSum').textContent = S.buys.length ? `ประวัติการซื้อ ${S.buys.length} รายการ` : 'ยังไม่มีประวัติการซื้อ';
    $('bT').innerHTML = S.buys.length ? '<tr><th>หุ้น</th><th>วันที่</th><th>บาท</th><th>ราคา</th><th></th></tr>' + S.buys.map((b, i) => `<tr><td><b>${esc(b.s)}</b></td><td>${dt(b.d)}</td><td>${n(b.thb, 0)}</td><td>${n(b.px)}</td><td><button class="t" data-bd="${i}">ลบ</button></td></tr>`).join('') : '';
  },
  port() {
    const r = E.risk(D, S.hold), th = x => n(x * S.fx, 0) + ' บาท';
    $('holdT').innerHTML = S.hold.map(([s, q], i) => `<div class="row" style="margin-bottom:8px;flex-wrap:nowrap;align-items:center"><b style="flex:0 0 52px">${esc(s)}</b><input aria-label="จำนวนหุ้น ${esc(s)}" data-h="${i}" type="number" step="any" min="0" inputmode="decimal" value="${+q.toFixed(5)}"><input aria-label="ต้นทุนต่อหน่วย ${esc(s)} USD" data-hc="${esc(s)}" type="number" step="any" min="0" inputmode="decimal" placeholder="ต้นทุน $" value="${S.rules[s]?.cost || ''}"><button class="t" data-x="${i}" aria-label="ลบ ${esc(s)}">ลบ</button></div>`).join('') || '<p class="m">ยังไม่มีหุ้น เลือกด้านล่างเพื่อเพิ่ม</p>';
    $('addSym').innerHTML = Object.keys(D).filter(s => !S.hold.some(h => h[0] === s)).map(s => `<option>${esc(s)}</option>`).join('');
    $('dcaBox').hidden = !r;
    if (!r) { $('portTitle').textContent = 'เริ่มจากใส่หุ้นที่คุณถือ'; ['portFigs', 'riskBars', 'dcaFigs', 'dcaKey', 'dcaNote', 'dcaSvg'].forEach(i => $(i).innerHTML = ''); delete charts.dcaSvg; return; }
    const it = [...r.items].sort((a, b) => b.w - a.w), big = [...it].sort((a, b) => (b.rc - b.w) - (a.rc - a.w))[0];
    $('portTitle').textContent = it.length > 1 ? `${big.s} ใช้เงิน ${n(big.w * 100, 0)}% ของพอร์ต แต่สร้างความผันผวน ${n(big.rc * 100, 0)}%` : `พอร์ตนี้มี ${big.s} ตัวเดียว`;
    const d1 = it.reduce((a, i) => { const p = i.v / (1 + st(i.s).d1); return [a[0] + i.v, a[1] + p]; }, [0, 0]);
    $('portFigs').innerHTML = fig('$' + n(r.total), 'มูลค่ารวม ≈ ' + th(r.total)) + fig(col(d1[0] / d1[1] - 1, 2), 'เปลี่ยนจากวันก่อน') + fig(n(r.vol * 100, 0) + '%', 'ความผันผวนต่อปี') + fig(pc(r.dd, 0), 'เคยลงลึกสุดใน 1 ปี');
    const mx = Math.max(...it.map(i => Math.max(i.w, i.rc)));
    $('riskBars').innerHTML = it.map(i => `<div class="rk"><b>${esc(i.s)}</b><i style="background:var(--s1);width:${i.w / mx * 100}%"></i><span>${n(i.w * 100, 1)}%</span><i style="background:var(--s2);width:${Math.max(0, i.rc) / mx * 100}%"></i><span>${n(i.rc * 100, 1)}%</span></div>`).join('');
    const opt = { years: +S.dcaYr, amt: +S.dcaAmt || 1, fee: S.fee / 100 }, A = E.dca(D, it.map(i => [i.s, i.w]), opt);
    if (!A) return;
    const B = D.VOO && E.dca(D, [['VOO', 1]], { ...opt, start: A.val[0][0] });
    const ser = [{ n: 'พอร์ตของคุณ', c: 'var(--s1)', v: A.val.map(v => v[1]) }]; if (B) { const m = new Map(B.val); ser.push({ n: 'VOO ตัวเดียว', c: 'var(--s2)', v: A.val.map(v => m.get(v[0]) ?? null) }); } ser.push({ n: 'เงินที่ใส่ไป', c: 'var(--mut)', v: A.put });
    $('dcaFigs').innerHTML = fig(n(A.paid, 0), 'บาทที่ใส่ไป') + fig(n(A.end, 0), `บาท พอร์ตของคุณ (${pc(A.end / A.paid - 1)})`) + (B ? fig(n(B.end, 0), `บาท VOO ตัวเดียว (${pc(B.end / B.paid - 1)})`) : '') + fig(pc(A.worst, 0), 'ช่วงที่ขาดทุนจากเงินต้นมากสุด');
    $('dcaKey').innerHTML = key(ser); chart('dcaSvg', A.val.map(v => v[0]), ser);
    $('dcaNote').textContent = `เริ่ม ${dt(A.val[0][0])} ไม่รวมกำไรขาดทุนจากค่าเงิน สัดส่วนพอร์ตเลือกจากวันนี้ จึงมีผลดีกว่าความจริงได้ถ้าคุณเพิ่งซื้อตัวที่ขึ้นมาแล้ว` + (A.put.at(-1) / opt.amt < opt.years * 12 - 1 ? ' บางตัวเพิ่งเข้าตลาด ช่วงที่คำนวณจึงสั้นกว่าที่เลือก' : '');
  },
  scan() {
    const own = new Set(S.hold.map(h => h[0])), F = { all: 'ทั้งหมด', own: 'ที่ถืออยู่', new: 'ยังไม่ได้ถือ', up: 'ขาขึ้น', strong: 'แข็งกว่า VOO', low: 'RSI ต่ำกว่า 40' };
    $('scanF').innerHTML = Object.entries(F).map(([k, t]) => `<button data-f="${k}" aria-pressed="${S.filter === k}">${t}</button>`).join('');
    const ok = { all: () => 1, own: s => own.has(s), new: s => !own.has(s), up: (s, o) => o.trend === 'up', strong: (s, o) => o.rs > 0, low: (s, o) => o.rsi < 40 }[S.filter];
    const C = [['s', 'หุ้น'], ['p', 'ราคา'], ['d1', '1 วัน'], ['m1', '1 เดือน'], ['m3', '3 เดือน'], ['rs', 'เทียบ VOO'], ['trend', 'เทรนด์'], ['rsi', 'RSI'], ['atrp', 'แกว่งต่อวัน'], ['pos', 'ช่วง 52 สัปดาห์']], ord = { up: 3, mix: 2, down: 1, na: 0 };
    const val = (r, k) => k === 's' ? r.s : k === 'trend' ? ord[r.o.trend] : r.o[k] ?? -1e9;
    const rows = Object.keys(D).map(s => ({ s, o: st(s) })).filter(r => ok(r.s, r.o)).sort((a, b) => { const x = val(a, S.sort), y = val(b, S.sort); return (x < y ? -1 : x > y ? 1 : 0) * S.dir; });
    $('scanT').innerHTML = `<thead><tr>${C.map(([k, t]) => `<th aria-sort="${S.sort === k ? S.dir > 0 ? 'ascending' : 'descending' : 'none'}"><button data-s="${k}" aria-pressed="${S.sort === k}">${t}${S.sort === k ? S.dir > 0 ? ' ↑' : ' ↓' : ''}</button></th>`).join('')}</tr></thead><tbody>` + (rows.map(({ s, o }) => `<tr><td><button class="t sym" data-go="${esc(s)}">${esc(s)}</button>${own.has(s) ? '<small class="m"> ถืออยู่</small>' : ''}</td><td>${n(o.p)}</td><td>${col(o.d1)}</td><td>${col(o.m1)}</td><td>${col(o.m3)}</td><td>${col(o.rs)}</td><td>${TR[o.trend]}</td><td>${n(o.rsi, 0)}</td><td>${n(o.atrp * 100, 1)}%</td><td><span class="pos" role="img" aria-label="${n(o.pos * 100, 0)}%"><i style="left:${Math.min(1, Math.max(0, o.pos)) * 66}px"></i></span></td></tr>`).join('') || '<tr><td colspan="10">ไม่มีตัวที่ตรงเงื่อนไขตอนนี้</td></tr>') + '</tbody>';
  },
  stock() {
    const s = S.sym, o = st(s), R = D[s].rows, c = R.map(r => r[4]), k = -Math.min(+S.range, R.length), cut = a => a.slice(k);
    pick('sSym', s);
    $('sRange').innerHTML = [[63, '3 เดือน'], [126, '6 เดือน'], [252, '1 ปี'], [756, '3 ปี']].map(([v, t]) => `<button data-r="${v}" aria-pressed="${+S.range === v}">${t}</button>`).join('');
    $('sTitle').textContent = `${s} · ${D[s].name}`;
    $('sFigs').innerHTML = fig('$' + n(o.p), 'ราคาปิด ' + dt(o.date)) + fig(col(o.d1, 2), '1 วัน') + fig(col(o.m3), '3 เดือน') + fig(col(o.y1), '1 ปี');
    const ser = [{ n: 'ราคาปิด', c: 'var(--ink)', v: cut(c) }, { n: 'เฉลี่ย 20 วัน', c: 'var(--s1)', v: cut(E.sma(c, 20)) }, { n: 'เฉลี่ย 50 วัน', c: 'var(--s2)', v: cut(E.sma(c, 50)) }, { n: 'เฉลี่ย 200 วัน', c: 'var(--s3)', v: cut(E.sma(c, 200)) }], days = cut(R).map(r => r[0]);
    $('sKey').innerHTML = key(ser); chart('sSvg', days, ser, { tip: x => n(x) });
    chart('sRsi', days, [{ n: 'RSI', c: 'var(--s1)', v: cut(E.rsi(c)) }], { min: 0, max: 100, ticks: [30, 50, 70] });
    const f = (b, t) => `<li><b>${b}</b><span class="m">${t}</span></li>`;
    $('sFacts').innerHTML = f('เทรนด์: ' + TR[o.trend], o.s200 == null ? 'ข้อมูลยังไม่ครบ 200 วัน' : `ห่างเส้น 50 วัน ${pc(o.p / o.s50 - 1)} และเส้น 200 วัน ${pc(o.p / o.s200 - 1)}`)
      + f(`RSI ${n(o.rsi, 0)}`, o.rsi > 70 ? 'ขึ้นมาเร็ว ไล่ซื้อตรงนี้จุดตัดมักอยู่ไกล' : o.rsi < 30 ? 'ลงมาเร็ว แต่ยังลงต่อได้' : 'อยู่ในช่วงปกติ')
      + f(`กรอบ 20 วัน ${n(o.lo20)} – ${n(o.hi20)}`, `ถึงขอบบน ${pc(o.hi20 / o.p - 1)} ถึงขอบล่าง ${pc(o.lo20 / o.p - 1)}`)
      + f(`แกว่งวันละราว $${n(o.atr)} (${n(o.atrp * 100, 1)}%)`, 'จุดตัดที่ใกล้กว่านี้ มีโอกาสโดนจากการแกว่งปกติ')
      + f(`ขยับ ${n(o.beta, 1)} เท่าของ VOO`, `ค่าเบต้า 1 ปี และเคยลงลึกสุด ${pc(o.dd, 0)} ใน 1 ปี`)
      + (D[s].etf ? '' : f('ยังไม่เห็นข่าวและงบ', 'เครื่องมือนี้ดูแค่ราคา ก่อนเล่นสั้นควรเช็กวันประกาศงบเอง เพราะราคาอาจกระโดดข้ามจุดตัด'));
  },
  test() {
    const s = S.sym, opt = { years: +S.yr, fee: S.fee / 100, stop: S.stop / 100 }, b = E.backtest(D[s].rows, S.strat, opt), K = Object.keys(E.STRATS);
    pick('tSym', s); $('tStrat').innerHTML = K.map(k => `<button data-k="${k}" aria-pressed="${S.strat === k}">${E.STRATS[k].name}</button>`).join(''); $('tRule').textContent = E.STRATS[S.strat].rule;
    if (!b) { $('tTitle').textContent = `${s} มีข้อมูลไม่พอทดสอบ`; ['tFigs', 'tKey', 'tSvg', 'tTrades'].forEach(i => $(i).innerHTML = ''); $('tSum').textContent = ''; delete charts.tSvg; }
    else {
      const m = b.trades.length;
      $('tTitle').textContent = `${s}: ${E.STRATS[S.strat].name}ได้ ${pc(b.ret, 0)} ซื้อแล้วถือได้ ${pc(b.hret, 0)}`;
      $('tFigs').innerHTML = fig(m, 'ไม้ที่ปิดแล้ว' + (m < 20 ? ' น้อยเกินจะสรุป' : '')) + fig(b.win == null ? '–' : n(b.win * 100, 0) + '%', 'ไม้ที่กำไร') + fig(pc(b.aw) + ' / ' + pc(b.al), 'กำไรเฉลี่ย / ขาดทุนเฉลี่ย') + fig(pc(b.dd, 0), `ลงลึกสุด (ถือ: ${pc(b.hdd, 0)})`) + fig(n(b.inPct * 100, 0) + '%', 'เวลาที่ถือหุ้นอยู่');
      const ser = [{ n: E.STRATS[S.strat].name, c: 'var(--s1)', v: b.eq.map(x => x * 100) }, { n: 'ซื้อแล้วถือ', c: 'var(--s2)', v: b.hold.map(x => x * 100) }];
      $('tKey').innerHTML = key(ser) + '<span>เริ่มที่ 100</span>'; chart('tSvg', b.days, ser, { tip: x => n(x, 1) });
      $('tSum').textContent = `ดูรายการซื้อขาย ${m} ไม้` + (b.open ? ' และที่ยังถืออยู่ 1 ไม้' : '');
      $('tTrades').innerHTML = '<tr><th>ซื้อ</th><th>ราคา</th><th>ขาย</th><th>ราคา</th><th>ผล</th><th>เหตุผล</th></tr>' + (b.open ? `<tr><td>${dt(b.open.d)}</td><td>${n(b.open.px)}</td><td>ยังถือ</td><td>${n(px(s))}</td><td>${col(b.open.r)}</td><td>–</td></tr>` : '') + [...b.trades].reverse().map(t => `<tr><td>${dt(t.in)}</td><td>${n(t.a)}</td><td>${dt(t.out)}</td><td>${n(t.b)}</td><td>${col(t.r)}</td><td>${t.why}</td></tr>`).join('');
    }
    let win = 0, tot = 0;
    const body = Object.keys(D).map(q => { const B = K.map(k => E.backtest(D[q].rows, k, opt)); if (!B[0]) return `<tr><td>${esc(q)}</td><td colspan="4">ข้อมูลไม่พอ</td></tr>`;
      return `<tr><td><button class="t sym" data-t="${esc(q)}">${esc(q)}</button></td><td>${pc(B[0].hret, 0)}</td>${B.map(x => { const w = x.ret > x.hret; tot++; win += w; return `<td>${w ? '<b class="up">✓ ' + pc(x.ret, 0) + '</b>' : pc(x.ret, 0)}</td>`; }).join('')}</tr>`; }).join('');
    $('allT').innerHTML = `<tr><th>หุ้น</th><th>ซื้อแล้วถือ</th>${K.map(k => `<th>${E.STRATS[k].name}</th>`).join('')}</tr>` + body;
    $('allTitle').textContent = `ลองทั้งหมด ${tot} แบบ ชนะการซื้อแล้วถือ ${win} แบบ`;
  },
  plan() {
    pick('pSym', S.sym); if (S.planFor !== S.sym || !S.entry) fill();
    ['Entry', 'Stop', 'Target'].forEach(k => put('p' + k, S[k.toLowerCase() === 'stop' ? 'pstop' : k.toLowerCase()]));
    const z = plan();
    $('pSave').disabled = !z;
    if (!z) $('pOut').innerHTML = '<p>กรอกให้ครบ โดยจุดตัดขาดทุนต้องต่ำกว่าราคาเข้า</p>';
    else { const b = x => n(x * S.fx, 0);
      $('pOut').innerHTML = `<h3>ซื้อได้ ${n(z.q, 4)} หุ้น ใช้เงิน ${b(z.cost)} บาท</h3><div class="figs">${fig('<span class="dn">−' + b(z.loss) + '</span>', 'บาท ถ้าโดนจุดตัด')}${z.gain > 0 ? fig('<span class="up">+' + b(z.gain) + '</span>', 'บาท ถ้าถึงเป้า') : ''}</div>`
        + (z.gain > 0 ? `<p>ต้องชนะอย่างน้อย ${n(z.need * 100, 0)}% ของไม้แบบนี้จึงจะเท่าทุน ได้เสียอยู่ที่ ${n(z.rr, 1)} ต่อ 1</p>` : '<p>เป้าขายต้องสูงกว่าราคาเข้ามากพอจะคุ้มค่าธรรมเนียม</p>')
        + (z.capped ? '<p class="m">เงินก้อนเล่นสั้นเป็นตัวจำกัดขนาดไม้ จึงเสียน้อยกว่างบที่ตั้งไว้</p>' : '') + `<p class="m s">ต้องขึ้นถึง $${n(z.even)} ก่อนจึงคุ้มค่าธรรมเนียม ${S.fee}% ต่อขา ถ้าราคากระโดดข้ามจุดตัดจะเสียมากกว่านี้ และยังไม่รวมส่วนต่างค่าเงิน</p>`; }
    const J = S.journal.map((t, i) => { const p = t.exit ?? px(t.s), f = S.fee / 100, r = p == null ? null : p * (1 - f) / (t.entry * (1 + f)) - 1; let v = null;
      if (D.VOO && t.voo) { const e = t.exit != null ? t.vooExit : px('VOO'); v = e / t.voo * (1 - f) / (1 + f) - 1; } return { t, i, p, r, v, cost: t.q * t.entry * (1 + f) }; });
    const ok = J.filter(j => j.r != null && j.v != null), c = ok.reduce((a, j) => a + j.cost, 0), w = k => ok.reduce((a, j) => a + j.cost * j[k], 0) / c;
    $('jTitle').textContent = J.length ? `สมุดไม้จำลอง ${J.length} ไม้` : 'ยังไม่มีไม้จำลอง';
    $('jFigs').innerHTML = c ? fig(col(w('r'), 2), 'ไม้จำลองทั้งหมด') + fig(col(w('v'), 2), 'ถ้าเอาเงินเท่ากันซื้อ VOO') : '';
    $('jT').innerHTML = J.length ? '<tr><th>หุ้น</th><th>วันที่จด</th><th>เข้า</th><th>ตัด / เป้า</th><th>ล่าสุด</th><th>ผล</th><th>VOO</th><th></th></tr>' + J.map(j => `<tr><td><b>${esc(j.t.s)}</b></td><td>${dt(j.t.d)}</td><td>${n(j.t.entry)}</td><td>${n(j.t.stop)} / ${n(j.t.target)}</td><td>${n(j.p)}${j.t.exit != null ? ' ปิดแล้ว' : j.p <= j.t.stop ? ' <span class="dn">ถึงจุดตัด</span>' : j.t.target > j.t.entry && j.p >= j.t.target ? ' <span class="up">ถึงเป้า</span>' : ''}</td><td>${col(j.r)}</td><td>${col(j.v)}</td><td>${j.t.exit == null && j.p != null ? `<button data-c="${j.i}">ปิดไม้</button> ` : ''}<button class="t" data-d="${j.i}">ลบ</button></td></tr>`).join('') : '';
  },
  data() {}
};
const put = (id, v) => { if (document.activeElement !== $(id)) $(id).value = v ?? ''; };
const pick = (id, s) => { const e = $(id); if (e.options.length !== Object.keys(D).length) e.innerHTML = Object.keys(D).map(x => `<option>${esc(x)}</option>`).join(''); e.value = s; };
const fill = () => { const o = st(S.sym), r = x => +x.toFixed(2); S.planFor = S.sym; S.entry = r(o.p); S.pstop = r(Math.max(.01, o.p - 2 * o.atr)); S.target = r(o.p + 4 * o.atr); };
const plan = () => E.size({ entry: +S.entry, stop: +S.pstop, target: +S.target, cash: S.cash / S.fx, risk: S.risk / S.fx, fee: S.fee / 100 });
let undone = null;
const cur = () => { const h = location.hash.slice(1); return V[h] ? h : 'home'; };
function show() { const v = cur(); for (const k in V) $('v-' + k).hidden = k !== v; document.querySelectorAll('nav a').forEach(a => a.hash === '#' + (['port', 'scan', 'stock', 'test', 'plan', 'data'].includes(v) ? 'more' : v) ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')); V[v](); }
const go = h => { save(); if (location.hash === '#' + h) show(); else location.hash = h; scrollTo(0, 0); };
const upd = () => { save(); V[cur()](); };
const asof = () => { const d = Object.values(D).map(x => x.rows.at(-1)[0]).sort(), a = d[0], b = d.at(-1); $('asof').innerHTML = !b ? '' : `<a href="#data">${a === b ? `ราคาปิดตลาดสหรัฐ ${dt(b)}` : `ราคาปิดระหว่าง ${dt(a)} ถึง ${dt(b)} อัปเดตไม่พร้อมกัน`}</a>`; };

// ---------- แผน DCA ตามกติกาของผู้ใช้ ----------
const coC = {}, coOf = q => { const k = q + JSON.stringify(S.hold); return k in coC ? coC[k] : coC[k] = E.corr(D, q, S.hold.filter(h => D[h[0]] && h[1] > 0)); };
const planCtx = () => { const H = S.hold.filter(h => D[h[0]] && h[1] >= 0), v = H.map(([s, q]) => q * px(s) * S.fx), T = v.reduce((a, b) => a + b, 0), sm = S.tgt ? H.reduce((a, [s]) => a + (+S.tgt[s] || 0), 0) : 0;
  return { T, A: H.map(([s], i) => ({ s, v: v[i], w: T ? v[i] / T : 0, t: sm ? (+S.tgt[s] || 0) / sm : T ? v[i] / T : 1 / H.length, dip: isDip(s) })) }; };
const isDip = s => { const o = st(s); return o.p / o.hi - 1 <= -(+S.dip || 20) / 100; };
const targetW = s => planCtx().A.find(a => a.s === s)?.t || 0;
const monthPlan = () => { if (S.plan && S.planMon === today().slice(0, 7)) return { locked: true, list: Object.entries(S.plan) };
  return { locked: false, list: E.allocate(planCtx().A, +S.dcaAmt, { mode: S.mode, boost: +S.boost || 1, cap: (+S.cap || 0) / 100, min: +S.min || 0 }).map(x => [x.s, x.b]) }; };
const planOf = () => Object.fromEntries(monthPlan().list);
const lock = () => { if (S.planMon !== today().slice(0, 7) || !S.plan) { S.plan = planOf(); S.planMon = today().slice(0, 7); } };
const dipText = (k, lv) => k ? `ในอดีตเมื่อต่ำกว่าจุดสูงสุดเกิน ${n(lv * 100, 0)}% (${k.n} เดือน) ถืออีก 1 ปีแล้วได้กำไร ${n((1 - k.loss) * 100, 0)}% ของครั้ง กลางๆ ${pc(k.med, 0)} แย่สุด ${pc(k.worst, 0)}${k.n < 24 ? ' ตัวอย่างยังน้อย อย่าให้น้ำหนักมาก' : ''}` : `ไม่เคยลงเกิน ${n(lv * 100, 0)}% ในประวัติรายเดือนที่มี จึงไม่มีอดีตให้เทียบ`;
const alerts = () => { const a = [], mon = today().slice(0, 7);
  for (const [s, q] of S.hold) { if (!D[s] || !(q > 0)) continue; const r = S.rules[s] || {}, o = st(s), g = r.cost > 0 ? o.p / r.cost - 1 : null;
    if (g != null && r.tp > 0 && g >= r.tp / 100) a.push([s, `กำไร ${n(g * 100, 0)}% ถึงเป้าที่ตั้งไว้ ${r.tp}%`, 'ทบทวนว่าจะขายหรือถือต่อ']);
    if (g != null && r.sl > 0 && g <= -r.sl / 100) a.push([s, `ขาดทุน ${n(-g * 100, 0)}% เกินที่ตั้งไว้ ${r.sl}%`, 'ทบทวนว่าเหตุผลที่ซื้อยังอยู่ไหม']);
    if (r.rev && r.rev <= mon) a.push([s, 'ถึงเดือนที่ตั้งใจจะทบทวน', 'ดูแผนแล้วตั้งเดือนใหม่']);
    if (isDip(s)) a.push([s, `ต่ำกว่าจุดสูงสุด 1 ปี ${n(-(o.p / o.hi - 1) * 100, 0)}% ถึงเกณฑ์ ${S.dip}% ของคุณ`, dipText(E.dipStats(D[s].lt || [], S.dip / 100), S.dip / 100)]); }
  return a; };

// ---------- หน้าภาพรวม ----------
const MONF = ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'];
const HUE = ['#338ced', '#e76624', '#00a888', '#d28e05', '#e24d8b', '#0aac23', '#9887ef', '#eb6263'];
let hc = null, gsel = null, buyQ = null;
const today = () => { const d = new Date(), p = x => String(x).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; };
function drawHome() {
  const g = $('hSvg'), W = g.clientWidth; if (!hc || !W) return;
  const { days, v } = hc, H = 190, lo = Math.min(...v), hi = Math.max(...v), X = i => 8 + i / Math.max(1, v.length - 1) * (W - 16), Y = x => 44 + (hi - x) / (hi - lo || 1) * (H - 80);
  const bars = Math.min(v.length, Math.floor(W / 7)); let b = '';
  for (let j = 0; j < bars; j++) { const i = Math.round(j * (v.length - 1) / Math.max(1, bars - 1)); b += `M${X(i).toFixed(1)} ${H}V${Y(v[i]).toFixed(1)}`; }
  g.innerHTML = `<path d="${b}" stroke="var(--line)" stroke-width="2"/><path d="${v.map((x, i) => (i ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(x).toFixed(1)).join('')}" fill="none" stroke="var(--acc)" stroke-width="2.5" stroke-linejoin="round"/><line id="hLine" y2="${H}" stroke="var(--ink)" stroke-width="1.5"/><circle id="hDot" r="6" fill="var(--bg)" stroke="var(--ink)" stroke-width="2.5"/><g id="hBub"><rect y="2" width="118" height="28" rx="14" fill="var(--ink)"/><text x="59" y="21" text-anchor="middle" style="fill:var(--bg);font-weight:600"></text></g>`;
  hc.X = X; hc.Y = Y; hc.W = W; moveHome(hc.i);
}
function moveHome(i) {
  i = Math.max(0, Math.min(hc.v.length - 1, i)); hc.i = i; const x = hc.X(i), y = hc.Y(hc.v[i]), last = i === hc.v.length - 1;
  $('hLine').setAttribute('x1', x); $('hLine').setAttribute('x2', x); $('hLine').setAttribute('y1', y); $('hDot').setAttribute('cx', x); $('hDot').setAttribute('cy', y);
  $('hBub').setAttribute('transform', `translate(${Math.max(0, Math.min(hc.W - 118, x - 59))} 0)`); $('hBub').querySelector('text').textContent = n(hc.v[i], 0) + ' บาท';
  $('hNum').innerHTML = n(hc.v[i], 0) + '<small> บาท</small>';
  $('hSub').innerHTML = `${last ? 'ล่าสุด' : 'วันที่'} ${dt(hc.days[i])} · ${col(hc.v[i] / hc.v[0] - 1)} จากต้นช่วง`;
  const g = $('hSvg'); g.setAttribute('aria-valuemax', hc.v.length - 1); g.setAttribute('aria-valuenow', i); g.setAttribute('aria-valuetext', `${dt(hc.days[i])} ${n(hc.v[i], 0)} บาท`);
}
{ const g = $('hSvg'), mv = e => { if (!hc) return; const b = g.getBoundingClientRect(); moveHome(Math.round((e.clientX - b.left - 8) / (b.width - 16) * (hc.v.length - 1))); };
  g.onpointerdown = e => { try { g.setPointerCapture(e.pointerId); } catch {} mv(e); }; g.onpointermove = e => { if (e.pointerType === 'mouse' || e.buttons) mv(e); };
  g.onpointerleave = e => { if (hc && e.pointerType === 'mouse') moveHome(hc.v.length - 1); };
  g.onkeydown = e => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d && hc) { e.preventDefault(); moveHome(hc.i + d); } };
  const hro = new ResizeObserver(() => drawHome()); hro.observe(g); }
// ต้นทุนเฉลี่ยขยับตามการจดซื้อ (q ติดลบเมื่อลบรายการ)
const addCost = (s, q, p) => { const c = p * (1 + S.fee / 100), h = S.hold.find(x => x[0] === s)?.[1] || 0, k = S.rules[s]?.cost; if (s !== 'ทอง' && S.base != null) S.base = Math.max(0, S.base + q * c); if (k > 0 || !h) { const t = h + q, z = t > 1e-9 ? (h * (k || 0) + q * c) / t : 0; S.rules = { ...S.rules, [s]: { ...S.rules[s], cost: z > 0 ? +z.toFixed(4) : null } }; } };
const calcBuy = () => { const s = $('bSym').value, a = parseFloat($('bAmt').value), p = parseFloat($('bPx').value); buyQ = a > 0 && p > 0 ? a / S.fx / (1 + S.fee / 100) / p : null; $('bOut').textContent = buyQ ? `ได้ราว ${n(buyQ, 5)} หุ้น จะบวกเข้าพอร์ตให้` : 'ใส่จำนวนเงินและราคา'; $('bSave').disabled = !buyQ; return { s, a, p }; };
const openBuy = s => { pick('bSym', s); const got = S.buys.filter(b => b.s === s && b.d.slice(0, 7) === today().slice(0, 7)).reduce((a, b) => a + b.thb, 0), w = planOf()[s] || 100; $('bAmt').value = w > got ? w - got : w; $('bPx').value = px(s); calcBuy(); $('buyDlg').showModal(); };
$('bSym').onchange = () => { $('bPx').value = px($('bSym').value); calcBuy(); }; $('bAmt').oninput = $('bPx').oninput = calcBuy;
$('buyForm').onsubmit = () => { const { s, a, p } = calcBuy(); if (!buyQ) return; lock(); addCost(s, buyQ, p); S.buys = [{ s, d: today(), thb: a, px: p, q: buyQ }, ...S.buys]; const h = S.hold.find(x => x[0] === s);
  S.hold = h ? S.hold.map(x => x === h ? [s, x[1] + buyQ] : x) : [...S.hold, [s, buyQ]]; upd(); };
$('gAdd').onclick = () => { $('goOf').innerHTML = '<option value="all">ทั้งพอร์ต</option>' + S.hold.filter(h => D[h[0]]).map(h => `<option>${esc(h[0])}</option>`).join(''); $('goName').value = ''; $('goAmt').value = ''; $('goalDlg').showModal(); };
$('goalForm').onsubmit = e => { const a = parseFloat($('goAmt').value); if (!(a > 0)) { e.preventDefault(); return; } const of = $('goOf').value; S.goals = [...S.goals, { name: $('goName').value.trim() || (of === 'all' ? 'พอร์ต' : of), amt: a, of }]; upd(); };
document.querySelectorAll('[data-close]').forEach(b => b.onclick = () => b.closest('dialog').close());
$('hFold').onclick = () => { S.fold = !S.fold; upd(); };
$('v-home').addEventListener('click', e => { const b = e.target.closest('[data-buy],[data-g],[data-gm],[data-hr],[data-gd],[data-bd]'); if (!b) return; const d = b.dataset;
  if (d.buy) openBuy(d.buy); else if (d.g) { gsel = gsel === d.g ? null : d.g; V.home(); } else if (d.gm) { S.gauge = d.gm; upd(); } else if (d.hr) { S.hr = +d.hr; upd(); }
  else if (d.gd) { const o = S.goals; S.goals = o.filter((_, i) => i !== +d.gd); toast('ลบเป้าแล้ว', () => { S.goals = o; }); upd(); }
  else if (d.bd) { const o = S.buys, h = S.hold, ru = S.rules, ba = S.base, x = o[+d.bd]; addCost(x.s, -x.q, x.px); S.buys = o.filter((_, i) => i !== +d.bd); S.hold = h.map(y => y[0] === x.s ? [y[0], Math.max(0, y[1] - x.q)] : y); toast('ลบรายการซื้อและหักหุ้นออกแล้ว', () => { S.buys = o; S.hold = h; S.rules = ru; S.base = ba; }); upd(); } });
let tt; const toast = (t, back) => { $('toastT').textContent = t; $('toast').hidden = false; $('toastB').onclick = () => { back(); $('toast').hidden = true; upd(); }; clearTimeout(tt); tt = setTimeout(() => $('toast').hidden = true, 7000); };

// ---------- ช่องกรอก ----------
const bind = { dcaAmt: 'dcaAmt', rAmt: 'dcaAmt', rMin: 'min', rDip: 'dip', rBoost: 'boost', rCap: 'cap', auSpr: 'spr', auAmt: 'auAmt', auYr: 'auYr', nAmt: 'nAmt', nYr: 'nYr', dcaYr: 'dcaYr', tYr: 'yr', tStop: 'stop', fee: 'fee', fx: 'fx', pCash: 'cash', pRisk: 'risk', pEntry: 'entry', pStop: 'pstop', pTarget: 'target' };
for (const id in bind) { $(id).value = S[bind[id]] ?? ''; $(id).addEventListener('input', e => { const v = parseFloat(e.target.value); if (!(v >= 0)) { if (/^p/.test(id)) { S[bind[id]] = null; V.plan(); } return; } if (['fx', 'rDip', 'nAmt', 'nYr'].includes(id) && !v || id === 'rBoost' && v < 1) return; S[bind[id]] = v; upd(); }); }
['sSym', 'tSym', 'pSym'].forEach(i => $(i).addEventListener('change', e => { S.sym = e.target.value; upd(); }));
$('holdT').addEventListener('change', e => { const c = e.target.dataset.hc; if (c) { const x = parseFloat(e.target.value); return rule(c, 'cost', x > 0 ? x : null); } const i = e.target.dataset.h, v = parseFloat(e.target.value); if (i != null && v >= 0) { if (S.hold[i][0] !== 'ทอง') S.base = null; S.hold = S.hold.map((h, j) => j === +i ? [h[0], v] : h); upd(); } });
$('rMode').value = S.mode; $('rMode').onchange = e => { S.mode = e.target.value; upd(); };
$('kSym').onchange = e => { S.sym = e.target.value; upd(); };
const rule = (s, k, v) => { S.rules = { ...S.rules, [s]: { ...S.rules[s], [k]: v } }; upd(); };
for (const [id, k] of [['kCost', 'cost'], ['kTp', 'tp'], ['kSl', 'sl']]) $(id).oninput = e => { const v = parseFloat(e.target.value); rule(S.sym, k, v > 0 ? v : null); };
$('kRev').oninput = e => rule(S.sym, 'rev', e.target.value); $('kKind').onchange = e => rule(S.sym, 'kind', e.target.value);
$('auCost').oninput = e => { const v = parseFloat(e.target.value); rule('ทอง', 'cost', v > 0 ? v : null); };
$('tgRows').oninput = () => { S.tgt = Object.fromEntries([...document.querySelectorAll('[data-tg]')].map(e => [e.dataset.tg, Math.max(0, parseFloat(e.value) || 0)])); upd(); };
const setT = f => { const A = planCtx().A; S.tgt = Object.fromEntries(A.map(a => [a.s, +f(a, A).toFixed(1)])); upd(); };
$('tgNow').onclick = () => setT(a => a.w * 100); $('tgEq').onclick = () => setT((a, A) => 100 / A.length);
$('mUse').onclick = () => { if (monthPlan().locked) return go('home'); lock(); upd(); }; $('mUndo').onclick = () => { S.plan = null; upd(); };
$('auHold').onclick = () => { S.sym = 'ทอง'; save(); };
$('addBtn').onclick = () => { const s = $('addSym').value; if (s) { if (s !== 'ทอง') S.base = null; S.hold = [...S.hold, [s, 1]]; upd(); } };
$('pReset').onclick = () => { fill(); upd(); };
$('toPlan').onclick = () => go('plan'); $('toTest').onclick = () => go('test');
$('pSave').onclick = () => { const z = plan(); if (!z) return; S.journal = [{ s: S.sym, d: D[S.sym].rows.at(-1)[0], q: z.q, entry: +S.entry, stop: +S.pstop, target: +S.target, voo: px('VOO') }, ...S.journal]; upd(); };
document.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if (d.ks) { S.sym = d.ks; go('hold'); }
  else if (d.cs) { S.cd = S.cs === d.cs ? -S.cd : d.cs === 'dd' ? 1 : 1; S.cs = d.cs; upd(); }
  else if (d.x) { if (S.hold[+d.x][0] !== 'ทอง') S.base = null; S.hold = S.hold.filter((_, i) => i !== +d.x); upd(); }
  else if (d.f) { S.filter = d.f; upd(); }
  else if (d.s) { S.dir = S.sort === d.s ? -S.dir : d.s === 's' ? 1 : -1; S.sort = d.s; upd(); }
  else if (d.go) { S.sym = d.go; go('stock'); }
  else if (d.r) { S.range = +d.r; upd(); }
  else if (d.k) { S.strat = d.k; upd(); }
  else if (d.t) { S.sym = d.t; go('test'); }
  else if (d.c) { const t = S.journal[+d.c]; t.exit = px(t.s); t.vooExit = px('VOO'); upd(); }
  else if (d.d) { undone = [+d.d, S.journal[+d.d]]; S.journal = S.journal.filter((_, i) => i !== +d.d); $('undo').hidden = false; upd(); } });
$('undo').onclick = () => { if (undone) { S.journal.splice(undone[0], 0, undone[1]); undone = null; $('undo').hidden = true; upd(); } };
$('jExp').onclick = $('pExp').onclick = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify({ hold: S.hold, journal: S.journal, buys: S.buys, plan: S.plan, goals: S.goals, my: { tgt: S.tgt, rules: S.rules, planMon: S.planMon, dcaAmt: S.dcaAmt, mode: S.mode, min: S.min, dip: S.dip, boost: S.boost, cap: S.cap, spr: S.spr, auAmt: S.auAmt, base: S.base, nAmt: S.nAmt, nYr: S.nYr } }, null, 1)], { type: 'application/json' })); a.download = 'stock-lab-backup.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1e3); };
$('jImp').onclick = $('pImp').onclick = () => $('jFile').click();
$('jFile').onchange = async e => { try { const x = JSON.parse(await e.target.files[0].text()), num = v => typeof v === 'number' && isFinite(v);
  if (!Array.isArray(x.hold) || !Array.isArray(x.journal) || !x.hold.every(h => typeof h[0] === 'string' && num(h[1])) || !x.journal.every(t => typeof t.s === 'string' && /^\d{4}-\d\d-\d\d$/.test(t.d) && num(t.q) && num(t.entry) && num(t.stop))) throw 0;
  // ไฟล์รุ่นเก่าไม่มีสามส่วนนี้ ให้คงค่าเดิมไว้
  const okB = x.buys?.every?.(b => typeof b.s === 'string' && /^\d{4}-\d\d-\d\d$/.test(b.d) && num(b.thb) && num(b.px) && num(b.q)), okG = x.goals?.every?.(g => typeof g.name === 'string' && typeof g.of === 'string' && num(g.amt) && g.amt > 0), okP = x.plan && typeof x.plan === 'object' && Object.values(x.plan).every(v => num(v) && v > 0);
  if (x.buys && !okB || x.goals && !okG || x.plan && !okP) throw 0;
  if (x.my) { const m = x.my, nz = v => num(v) && v >= 0, dict = o => o && typeof o === 'object' && !Array.isArray(o);
    if (!['dcaAmt', 'min', 'dip', 'boost', 'cap', 'spr', 'auAmt'].every(k => nz(m[k])) || !['base', 'nAmt', 'nYr'].every(k => m[k] == null || nz(m[k])) || !['fill', 'prop'].includes(m.mode) || typeof m.planMon !== 'string' || !(m.tgt === null || dict(m.tgt) && Object.values(m.tgt).every(nz)) || !dict(m.rules) || !Object.values(m.rules).every(r => dict(r) && ['cost', 'tp', 'sl'].every(k => r[k] == null || nz(r[k])) && ['rev', 'kind'].every(k => r[k] == null || typeof r[k] === 'string'))) throw 0;
    for (const k of ['tgt', 'rules', 'planMon', 'dcaAmt', 'mode', 'min', 'dip', 'boost', 'cap', 'spr', 'auAmt']) S[k] = m[k]; S.base = m.base ?? null; if (m.nAmt) S.nAmt = m.nAmt; if (m.nYr) S.nYr = m.nYr;
    for (const id in bind) if ($(id).value !== undefined) $(id).value = S[bind[id]] ?? ''; $('rMode').value = S.mode; }
  if (x.buys) S.buys = x.buys; if (x.goals) S.goals = x.goals; if ('plan' in x) S.plan = x.plan;
  S.hold = x.hold; S.journal = x.journal; upd(); $('pMsg').textContent = `เปิดไฟล์แล้ว มีหุ้น ${S.hold.length} ตัว`; } catch { $('pMsg').textContent = $('jTitle').textContent = 'ไฟล์นี้ไม่ใช่ไฟล์สำรองของเครื่องมือนี้'; } e.target.value = ''; };

// ---------- Twelve Data ----------
const say = t => $('msg').textContent = t;
$('apiKey').value = load('stocklab.key', '');
$('apiKey').onchange = e => store('stocklab.key', e.target.value.trim());
async function fetchSym(s) {
  const k = $('apiKey').value.trim(); if (!k) throw Error('ใส่ API key ก่อน');
  const r = await fetch(`https://api.twelvedata.com/time_series?symbol=${encodeURIComponent(s)}&interval=1day&outputsize=1260&order=ASC&apikey=${encodeURIComponent(k)}`), j = await r.json();
  if (j.status !== 'ok') throw Error(j.code === 401 ? 'API key ไม่ถูกต้อง' : j.code === 429 ? 'เกินโควตา รอ 1 นาทีแล้วลองใหม่' : `ไม่พบข้อมูลของ ${s}`);
  const rows = j.values.map(v => [String(v.datetime).slice(0, 10), +v.open, +v.high, +v.low, +v.close, Math.round((+v.volume || 0) / 1000)]).filter(x => x.slice(1, 5).every(y => y > 0));
  if (rows.length < 60) throw Error(`${s} มีข้อมูลน้อยเกินไป`);
  const x = { name: s, etf: j.meta?.type === 'ETF', rows }; extra[s] = x; merge(s, x);
  for (const q in cache) delete cache[q]; asof(); return store('stocklab.extra', extra);
}
let busy = false;
async function run(list) { if (busy) return; busy = true; let done = 0, full = false;
  try { for (const s of list) { say(`กำลังดึง ${s} (${done + 1}/${list.length})`); if (!await fetchSym(s)) full = true; done++; if (done < list.length) await new Promise(r => setTimeout(r, 8000)); }
    say(`อัปเดตแล้ว ${done} ตัว` + (full ? ' แต่ที่เก็บของเบราว์เซอร์เต็ม บางตัวจะหายเมื่อปิดหน้า' : '')); }
  catch (e) { say(`${e instanceof TypeError ? 'ต่ออินเทอร์เน็ตไม่ได้' : e.message}${done ? ` อัปเดตไปแล้ว ${done} ตัว` : ''}`); } busy = false; }
$('getOne').onclick = () => { const s = $('newSym').value.trim().toUpperCase(); if (/^[A-Z][A-Z0-9.\-]{0,9}$/.test(s)) run([s]); else say('ใส่ชื่อย่อหุ้น เช่น DIS'); };
$('getAll').onclick = () => run(Object.keys(D).filter(s => s !== 'ทอง'));

$('pcBox').hidden = !!window.WEB;
asof(); addEventListener('hashchange', () => { show(); scrollTo(0, 0); });
if (Object.keys(D).length) show(); else { location.hash = 'data'; say('ยังไม่มีข้อมูลราคา เปิด update.cmd ก่อน'); }
}
