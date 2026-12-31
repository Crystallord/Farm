// Check of manager.html: node tools/managercheck.js. Rules: tools/MANAGER.md. Every case is counted a second way and compared.
const fs = require('fs'), path = require('path');
const src = fs.readFileSync(path.join(__dirname, '../manager.html'), 'utf8');
const code = src.slice(src.indexOf('const CO = ['), src.indexOf('// ---- storage'));
const M = new Function(code + '\nreturn { CO, pays, tax, split, rent, set: s => { S = Object.assign(fresh(), s); } };')();
let cases = 0; const ok = (c, ...a) => { cases++; if (!c) { console.error('FAIL', ...a.map(x => JSON.stringify(x))); process.exit(1); } };
// the board, typed separately: name price rent1 rent2 rent3 tax
const T = `ORHI 500 150 300 600 100|Forward Sports 700 200 350 700 100|ZORS 900 250 400 800 100|YTV 1000 250 500 1000 100|EDU 1200 250 500 1000 100|KidsTV 1500 300 600 1200 100
JBO 1800 350 700 1400 200|HOCO 2000 350 700 1400 200|Megapolis 2300 400 800 1600 200|GC Motors 2500 400 800 1600 200|Lecler 2800 450 900 1800 200|Supre 3100 450 900 1800 200
Baros Finance 3300 500 1000 2000 300|Eco Bank 3500 500 1000 2000 300|Robin & Sons 3700 550 1100 2200 300|XP Core 4000 550 1100 2200 300|ProDev 4200 600 1200 2400 300|Digital View 4300 650 1300 2600 300
Tab Air 4500 700 1400 2800 400|AirPlanet 4700 750 1500 3000 400|Travel Airlines 4800 750 1500 3000 400|Dolloma Petroleum 5000 800 1600 3200 400|Lytroil 5500 850 1600 3200 400|Bronx Standart 6000 850 1700 3400 400`.split(/[|\n]/);
ok(T.length === 24 && M.CO.length === 24, 'count');
T.forEach((t, i) => { const c = M.CO[i]; ok(t === [c.name, c.price, ...c.rent, c.tax].join(' '), t, c); });
// every company × owner × shares × number in the industry × who lands × promise
const A = [...Array(100).keys()], B = [0, 1, 20, 25, 33, 50, 99];
for (let i = 0; i < 24; i++) for (let o = 0; o < 3; o++) for (const a of A) for (const b of B) {
  if (a + b > 99) continue; // the page does not allow it
  const [x, y] = [0, 1, 2].filter(p => p !== o), g = i - i % 3;
  for (let lvl = 1; lvl <= 3; lvl++) {
    const own = { [i]: { o, s: {} } }; if (a) own[i].s[x] = a; if (b) own[i].s[y] = b;
    [g, g + 1, g + 2].filter(k => k !== i).forEach((k, j) => { own[k] = { o: j < lvl - 1 ? o : x, s: {} }; });
    const rent = +T[i].split(' ').slice(-4)[lvl - 1];
    const part = p => p === x ? a : p === y ? b : 100 - a - b;
    for (const free of [null, x, y]) {
      M.set({ own, deals: free === null ? [] : [{ t: 'free', co: i, from: o, to: free }] });
      ok(M.rent(i) === rent, 'rent', i, lvl);
      for (let payer = 0; payer < 3; payer++) { const got = [0, 0, 0]; M.pays(i, payer).forEach(z => { got[z.to] += z.sum; });
        for (let p = 0; p < 3; p++) { const want = payer === o || p === payer || (p === o && payer === free) ? 0 : part(p) * rent;
          ok(got[p] === want && Number.isInteger(got[p]), 'pay', { i, o, a, b, lvl, payer, free, p, got, want }); } }
    }
  }
}
// whole boards: the players' taxes add up to the tax of all owned companies
for (let r = 0; r < 5000; r++) { const own = {}; let all = 0;
  for (let i = 0; i < 24; i++) { const o = Math.floor(Math.random() * 4); if (o > 2) continue;
    const s = {}; [0, 1, 2].filter(p => p !== o).forEach((p, k) => { const v = Math.floor(Math.random() * 50); if (v) s[p] = v; }); own[i] = { o, s }; all += +T[i].split(' ').pop(); }
  M.set({ own }); ok(M.tax(0) + M.tax(1) + M.tax(2) === all * 100, 'tax', own); }
// terms: a promise works up to its last round and only while the same player owns the company
const d = [{ t: 'free', co: 23, from: 0, to: 1, until: 5 }], sum = q => q.reduce((a, z) => a + z.sum, 0), at = (round, o) => { M.set({ round, own: { 23: { o, s: {} } }, deals: d }); return sum(M.pays(23, 1)); };
ok(at(5, 0) === 0 && at(6, 0) === 850 * 100 && at(5, 2) === 850 * 100, 'term');
console.log('managercheck ok:', cases);
