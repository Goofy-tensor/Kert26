// ==========================================================
// 1. CONSTANTEN, PROJECTIE & DATA
// ==========================================================
const STORAGE_KEY = 'kerstspel_state_v10';
const NS = 'http://www.w3.org/2000/svg';
const MAP_W = 1400, MAP_H = 1000;
// Er zijn maar 4 kleuren in het spel: routes en ploegen gebruiken dezelfde vier
const ROUTE_COLORS = [
  { n: '♥ Harten',   c: '#ef4444' },  // rood
  { n: '♠ Schoppen', c: '#3b82f6' },  // blauw
  { n: '♣ Klaveren', c: '#22c55e' },  // groen
  { n: '♦ Ruiten',   c: '#facc15' }   // geel
];
const TEAM_COLORS = ROUTE_COLORS.map(k => k.c);

// niveau -> [prijs, punten, productie]
const TIERS = { 1: [10, 6, 3], 2: [14, 9, 4], 3: [18, 13, 5], 4: [24, 18, 7], 5: [28, 25, 8] };
const KM_PER_REINDEER = 125;

const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Kegelprojectie (d3). Zonder d3 valt het terug op een eenvoudige projectie.
const proj = window.d3 ? (() => {
  const p = d3.geoConicConformal().parallels([40, 62]).rotate([-11, 0]);
  p.fitExtent([[250, 30], [1150, 970]], {
    type: 'MultiPoint',
    coordinates: [[-10, 36], [32, 36], [32, 67.5], [-10, 67.5], [11, 36], [11, 67.5]]
  });
  return p;
})() : null;

function project(lon, lat) {
  if (proj) { const p = proj([lon, lat]); return { x: p[0], y: p[1] }; }
  return { x: 700 + (lon - 11) * 22, y: 500 + (52 - lat) * 30 };
}

// Bewust compact (Ticket to Ride-gevoel): ±44 steden, met extra dichtheid en lussen in Centraal-Europa, gelijkmatig over Europa verdeeld, met evenwichtige niveaus per regio.
// naam, lengte, breedte, niveau (1-5), labelrichting (l/r/t/b), inwoners (miljoen, ruwe schatting)
const CITY_SEED = [
  ['Amsterdam', 4.9, 52.37, 3, 't', 0.92],
  ['Hamburg', 9.99, 53.55, 3, 't', 1.9],
  ['Frankfurt', 8.68, 50.11, 3, 'r', 0.76],
  ['Krakau', 19.94, 50.06, 2, 'r', 0.8],
  ['Venetië', 12.32, 45.44, 2, 'r', 0.26],
  ['Sarajevo', 18.41, 43.86, 1, 'b', 0.28],
  ['Nice', 7.26, 43.7, 1, 'b', 0.34],
  ['Rovaniemi', 25.73, 66.5, 5, 'r', 0.06],
  ['Stockholm', 18.07, 59.33, 3, 'b', 0.98],
  ['Oslo', 10.75, 59.91, 2, 't', 0.7],
  ['Riga', 24.1, 56.95, 1, 'r', 0.6],
  ['Sint-Petersburg', 30.3, 59.93, 3, 'r', 5.6],
  ['Warschau', 21.01, 52.23, 3, 'r', 1.8],
  ['Minsk', 27.56, 53.9, 1, 'r', 2],
  ['Kiev', 30.52, 50.45, 3, 'r', 2.9],
  ['Berlijn', 13.4, 52.52, 3, 'r', 3.7],
  ['München', 11.58, 48.14, 2, 'b', 1.5],
  ['Wenen', 16.37, 48.21, 3, 'b', 2],
  ['Londen', -0.13, 51.51, 4, 'l', 9],
  ['Dublin', -6.26, 53.35, 1, 'r', 0.55],
  ['Edinburgh', -3.19, 55.95, 1, 'r', 0.53],
  ['Parijs', 2.35, 48.86, 4, 'r', 2.1],
  ['Brussel', 4.35, 50.85, 2, 'r', 1.2],
  ['Bordeaux', -0.58, 44.84, 1, 'l', 0.26],
  ['Marseille', 5.37, 43.3, 2, 'r', 0.87],
  ['Lissabon', -9.14, 38.72, 2, 'r', 0.55],
  ['Madrid', -3.7, 40.42, 3, 't', 3.3],
  ['Barcelona', 2.17, 41.39, 2, 'b', 1.6],
  ['Sevilla', -5.98, 37.39, 1, 'r', 0.68],
  ['Milaan', 9.19, 45.46, 2, 'r', 1.4],
  ['Rome', 12.5, 41.9, 4, 'r', 2.8],
  ['Palermo', 13.36, 38.12, 1, 'l', 0.64],
  ['Belgrado', 20.46, 44.79, 2, 'r', 1.4],
  ['Boekarest', 26.1, 44.43, 3, 'r', 1.8],
  ['Sofia', 23.32, 42.7, 1, 'r', 1.3],
  ['Athene', 23.73, 37.98, 3, 'b', 0.64],
  ['Istanbul', 28.98, 41.01, 3, 'r', 15.5],
  ['Gdańsk', 18.65, 54.35, 1, 'r', 0.47],
  ['Lyon', 4.84, 45.76, 2, 'r', 0.52],
  ['Zagreb', 15.98, 45.81, 1, 'l', 0.77],
  ['Praag', 14.42, 50.08, 1, 'r', 1.3],
  ['Boedapest', 19.04, 47.5, 2, 'r', 1.7],
  ['Zürich', 8.54, 47.38, 1, 't', 0.42]
];

// ==========================================================
// 2. SPOORNET OPBOUWEN
// ==========================================================
function cityPos(c) { return project(c.lon, c.lat); }

function geoKm(a, b) {
  const R = 6371, rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad, dLon = (b.lon - a.lon) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

function lengthFromKm(km) { return Math.min(6, Math.max(1, Math.round(km / KM_PER_REINDEER))); }

// Spoornet in Ticket to Ride-stijl: eerst het "relative neighborhood graph" (elke stad heeft minstens
// een paar buren, niets kruist of loopt door een derde stad), daarna enkele korte extra verbindingen
// zodat er lussen ontstaan en ploegen om routes moeten strijden. Maximaal 4 routes per stad.
const EXTRA_ROUTE_RATIO = 1.3, MAX_ROUTES_PER_CITY = 4;
const CENTRAL = { lon: [8, 21.5], lat: [45, 53] }, CENTRAL_EXTRA_ROUTES = 5;
function buildRailEdges(cities) {
  const pts = cities.map(cityPos), n = pts.length;
  const dist = (i, j) => Math.hypot(pts[i].x - pts[j].x, pts[i].y - pts[j].y);
  const base = [], extra = [];
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
    const dij = dist(i, j);
    let gabriel = true, rng = true;
    for (let k = 0; k < n; k++) {
      if (k === i || k === j) continue;
      if (dist(i, k) ** 2 + dist(j, k) ** 2 < dij ** 2) gabriel = false;
      if (Math.max(dist(i, k), dist(j, k)) < dij) rng = false;
    }
    if (rng) base.push([i, j]); else if (gabriel) extra.push([i, j]);
  }
  const edges = [...base];
  const deg = new Array(n).fill(0);
  base.forEach(([i, j]) => { deg[i]++; deg[j]++; });
  const target = Math.round(n * EXTRA_ROUTE_RATIO);
  extra.sort((a, b) => dist(...a) - dist(...b)).forEach(([i, j]) => {
    if (edges.length < target && deg[i] < MAX_ROUTES_PER_CITY && deg[j] < MAX_ROUTES_PER_CITY) { edges.push([i, j]); deg[i]++; deg[j]++; }
  });
  // Centraal-Europa: hier mogen extra lussen bijkomen (meer keuze, meer strijd om routes)
  const central = i => { const c = cities[i]; return c.lon >= CENTRAL.lon[0] && c.lon <= CENTRAL.lon[1] && c.lat >= CENTRAL.lat[0] && c.lat <= CENTRAL.lat[1]; };
  const has = (i, j) => edges.some(e => e[0] === i && e[1] === j);
  let added = 0;
  extra.filter(([i, j]) => !has(i, j) && central(i) && central(j)).sort((a, b) => dist(...a) - dist(...b)).forEach(([i, j]) => {
    if (added < CENTRAL_EXTRA_ROUTES && deg[i] < MAX_ROUTES_PER_CITY && deg[j] < MAX_ROUTES_PER_CITY) { edges.push([i, j]); deg[i]++; deg[j]++; added++; }
  });
  // Zorg dat alles verbonden is (union-find, kortste ontbrekende schakels)
  const parent = cities.map((_, i) => i);
  const find = x => parent[x] === x ? x : (parent[x] = find(parent[x]));
  edges.forEach(([i, j]) => { parent[find(i)] = find(j); });
  const all = [];
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) all.push([i, j, dist(i, j)]);
  all.sort((a, b) => a[2] - b[2]);
  all.forEach(([i, j]) => { if (find(i) !== find(j)) { edges.push([i, j]); parent[find(i)] = find(j); } });
  // Weinig steden in het noorden, in ruil voor lange sporen
  [['Oslo', 'Hamburg'], ['Oslo', 'Amsterdam'], ['Stockholm', 'Gdańsk'], ['Stockholm', 'Riga'], ['Rovaniemi', 'Sint-Petersburg']].forEach(names => {
    const [i, j] = names.map(name => cities.findIndex(c => c.name === name)).sort((x, y) => x - y);
    if (i >= 0 && !edges.some(e => e[0] === i && e[1] === j) && deg[i] < MAX_ROUTES_PER_CITY && deg[j] < MAX_ROUTES_PER_CITY) {
      edges.push([i, j]); deg[i]++; deg[j]++;
    }
  });
  // Elke stad bereikbaar via minstens twee routes, en geen enkele route is de enige toegang tot
  // een deel van de kaart: valt er een route weg (genomen door een ploeg), dan is er nog een omweg.
  const linked = (from, to, skip) => {
    const seen = new Set([from]), todo = [from];
    while (todo.length) {
      const x = todo.pop();
      edges.forEach(e => {
        if (e === skip) return;
        const y = e[0] === x ? e[1] : e[1] === x ? e[0] : -1;
        if (y >= 0 && !seen.has(y)) { seen.add(y); todo.push(y); }
      });
    }
    return to === undefined ? seen : seen.has(to);
  };
  const free = (i, j) => !edges.some(e => (e[0] === i && e[1] === j) || (e[0] === j && e[1] === i)) &&
    !pts.some((p, k) => {
      if (k === i || k === j) return false;
      const a = pts[i], b = pts[j], dx = b.x - a.x, dy = b.y - a.y;
      const t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy);
      return t > 0.05 && t < 0.95 && Math.hypot(a.x + t * dx - p.x, a.y + t * dy - p.y) < 16;
    });
  for (let guard = 0; guard < n; guard++) {
    const bridge = edges.find(e => !linked(e[0], e[1], e));
    if (!bridge) break;
    const side = linked(bridge[0], undefined, bridge);
    const best = all.filter(([i, j]) => side.has(i) !== side.has(j) && free(i, j))
      .sort((x, y) => (Math.max(deg[x[0]], deg[x[1]]) >= MAX_ROUTES_PER_CITY) - (Math.max(deg[y[0]], deg[y[1]]) >= MAX_ROUTES_PER_CITY) || x[2] - y[2])[0];
    if (!best) break;
    edges.push([best[0], best[1]]); deg[best[0]]++; deg[best[1]]++;
  }
  return edges;
}

// Vier kleuren, gelijk verdeeld, en waar mogelijk nooit twee keer dezelfde kleur in één stad
function colorEdges(edges) {
  const out = [], count = [0, 0, 0, 0], at = {};
  let steps = 0;
  const clashes = (c, [i, j]) => [i, j].filter(x => at[x]?.[c]).length;
  const place = k => {
    if (k === edges.length) return true;
    const e = edges[k];
    const order = [0, 1, 2, 3].sort((x, y) => clashes(x, e) - clashes(y, e) || count[x] - count[y]);
    for (const c of order) {
      // Na veel pogingen mag een kleur toch dubbel voorkomen, zodat het altijd snel klaar is
      if (clashes(c, e) && steps < 20000) continue;
      steps++;
      out[k] = c; count[c]++;
      e.forEach(x => { at[x] = at[x] || [0, 0, 0, 0]; at[x][c]++; });
      if (place(k + 1)) return true;
      count[c]--; e.forEach(x => at[x][c]--);
    }
    return false;
  };
  place(0);
  return out;
}

function buildDefaultState() {
  const cities = CITY_SEED.map((c, i) => {
    const t = TIERS[c[3]];
    return {
      id: i + 1, name: c[0], lon: c[1], lat: c[2],
      price: t[0], basePoints: t[1], baseIncome: t[2], label: c[4], pop: c[5],
      upgradeCost: Math.round(t[0] * 0.6), level: 1, owners: []
    };
  });

  const edges = buildRailEdges(cities);
  const colors = colorEdges(edges);
  const routes = edges.map(([i, j], k) => {
    const a = cities[i], b = cities[j];
    return { id: k + 1, a: a.id, b: b.id, length: lengthFromKm(geoKm(a, b)), color: colors[k], owner: null, done: false };
  });

  return {
    settings: { autoIncome: true, intervalMin: 5, nextIncomeAt: Date.now() + 5 * 60000, startGifts: 30, popWeight: 1, cityPriceStep: 0.25 },
    routePointsMap: { 1: 1, 2: 2, 3: 4, 4: 7, 5: 10, 6: 15 },
    teams: [
      { id: 1, name: 'De Vliegende Rendieren', gifts: 30, color: TEAM_COLORS[0] },
      { id: 2, name: 'Kerstelfen United', gifts: 30, color: TEAM_COLORS[1] },
      { id: 3, name: 'Team Sneeuwstorm', gifts: 30, color: TEAM_COLORS[2] }
    ],
    cities, routes, log: []
  };
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch (e) { /* negeren */ }
  return buildDefaultState();
}

let state = loadState();

function saveState() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (e) { console.error(e); }
  render();
}

// Live synchronisatie tussen tabbladen (beamer + beheer)
window.addEventListener('storage', e => {
  if (e.key !== STORAGE_KEY || !e.newValue) return;
  try { state = JSON.parse(e.newValue); render(); } catch (err) { console.error(err); }
});

// Fouten tonen in plaats van stilletjes vast te lopen
window.addEventListener('error', e => showToast(`⚠️ Er ging iets mis: ${esc(e.message)}`, 6000, true));

// ---------- Helpers ----------
const getTeam = id => state.teams.find(t => t.id === id);
const getCity = id => state.cities.find(c => c.id === id);
const getRoute = id => state.routes.find(r => r.id === id);
const routeName = r => `${getCity(r.a)?.name ?? '?'} ↔ ${getCity(r.b)?.name ?? '?'}`;
const routeColor = r => ROUTE_COLORS[(r.color ?? 0) % ROUTE_COLORS.length];

// ---------- Puntentelling & prijs van routes ----------
// Bevolkingsniveau 0-4 per stad
function popTier(p) { p = Number(p) || 0; return p < 0.5 ? 0 : p < 1 ? 1 : p < 2 ? 2 : p < 4 ? 3 : 4; }

function routeBase(r) { return state.routePointsMap[r.length] || 0; }

// Vermenigvuldiger: 1 + bonus × (gemiddeld bevolkingsniveau van beide steden / 4)
function routeMult(r) {
  const ca = getCity(r.a), cb = getCity(r.b);
  if (!ca || !cb) return 1;
  const avg = (popTier(ca.pop) + popTier(cb.pop)) / 2;
  return 1 + (state.settings.popWeight ?? 1) * avg / 4;
}

const routePts = r => Math.round(routeBase(r) * routeMult(r));

// ---------- Stadsprijzen ----------
// Routes zijn gratis. Wie een route koopt, krijgt de steden aan beide uiteinden en betaalt hun prijs.
// Hoe meer steden een ploeg heeft ten opzichte van de ploeg met de MINSTE steden, hoe duurder elke volgende stad.
const cityCount = teamId => state.cities.filter(c => c.owners.includes(teamId)).length;
function minCityCount() { return state.teams.length ? Math.min(...state.teams.map(t => cityCount(t.id))) : 0; }
function priceMult(team, extra = 0) {
  const surplus = Math.max(0, cityCount(team.id) + extra - minCityCount());
  return 1 + (state.settings.cityPriceStep ?? 0.25) * surplus;
}
const cityPriceFor = (city, team, extra = 0) => Math.max(1, Math.round(city.price * priceMult(team, extra)));

// Wat kost een route voor deze ploeg? Enkel de steden die de ploeg nog niet bezit.
function routePurchase(r, team) {
  const missing = [getCity(r.a), getCity(r.b)].filter(c => c && !c.owners.includes(team.id))
    .sort((x, y) => y.price - x.price);
  let cost = 0;
  const items = missing.map((c, i) => { const price = cityPriceFor(c, team, i); cost += price; return { city: c, price }; });
  return { items, cost };
}

// Opbrengst van een stad: punten en extra cadeautjes per minuut
const fmt1 = n => (Math.round(n * 10) / 10).toString().replace('.', ',');
const cityPerMin = c => c.baseIncome * c.level / (state.settings.intervalMin || 5);
const cityInfo = c => `+${fmt1(cityPerMin(c))}🎁/min`;
const routeKm = r => { const a = getCity(r.a), b = getCity(r.b); return a && b ? Math.round(geoKm(a, b) / 10) * 10 : 0; };

function addLog(msg) {
  state.log.unshift({ t: Date.now(), msg });
  state.log = state.log.slice(0, 60);
}

// Punten komen enkel van gekochte routes, plus wat de spelleiding handmatig toekent
function getTeamPoints(teamId) {
  const rPts = state.routes.filter(r => r.owner === teamId).reduce((s, r) => s + routePts(r), 0);
  return rPts + (getTeam(teamId)?.bonus || 0);
}

function givePoints(teamId, value) {
  const t = getTeam(teamId), n = Math.round(Number(String(value).replace(',', '.')));
  if (!t || !n) return;
  t.bonus = (t.bonus || 0) + n;
  addLog(`${t.name} krijgt ${n > 0 ? '+' : ''}${n}p van de spelleiding`);
  saveState();
  showToast(`⭐ <b>${esc(t.name)}</b>: ${n > 0 ? '+' : ''}${n} punten`);
}

// Controleert of een ploeg kan betalen. Nooit blokkerende dialogen.
function canPay(team, cost) {
  if (team.gifts < cost) {
    showToast(`⚠️ <b>${esc(team.name)}</b> heeft niet genoeg cadeautjes.<br>Nodig: ${cost} 🎁 · Beschikbaar: ${team.gifts} 🎁`, 5000, true);
    return false;
  }
  return true;
}

// ==========================================================
// 3. ACTIES
// ==========================================================
// ---------- Cadeautjes ----------
function adjustGifts(teamId, amount) {
  const t = getTeam(teamId);
  if (!t) return;
  t.gifts = Math.max(0, t.gifts + amount);
  addLog(`${t.name}: ${amount > 0 ? '+' : ''}${amount} 🎁 (handmatig)`);
  saveState();
}

// ---------- Inkomsten ----------
function processIncome(auto) {
  const totals = {};
  state.cities.forEach(city => {
    const income = city.baseIncome * city.level;
    city.owners.forEach(ownerId => {
      const team = getTeam(ownerId);
      if (!team) return;
      team.gifts += income;
      totals[team.id] = (totals[team.id] || 0) + income;
    });
  });

  const entries = Object.entries(totals);
  state.settings.nextIncomeAt = Date.now() + state.settings.intervalMin * 60000;
  addLog(`${auto ? 'Automatische' : 'Handmatige'} uitdeling: ` +
    (entries.length ? entries.map(([id, n]) => `${getTeam(+id).name} +${n}`).join(', ') : 'geen inkomsten'));
  saveState();
  showToast(entries.length
    ? `🎁 <b>Stadsinkomsten uitgedeeld!</b><br>${entries.map(([id, n]) => `${esc(getTeam(+id).name)} <span class="text-emerald-300">+${n} 🎁</span>`).join('<br>')}`
    : '🎁 Uitdeling: nog geen ploegen met steden');
}

function setIntervalMin(v) {
  const n = parseFloat(String(v).replace(',', '.'));
  if (!(n > 0)) return;
  state.settings.intervalMin = n;
  state.settings.nextIncomeAt = Date.now() + n * 60000;
  addLog(`Uitdelingsinterval ingesteld op ${n} min`);
  saveState();
}

function toggleAuto() {
  state.settings.autoIncome = !state.settings.autoIncome;
  if (state.settings.autoIncome) state.settings.nextIncomeAt = Date.now() + state.settings.intervalMin * 60000;
  addLog(`Automatische uitdeling ${state.settings.autoIncome ? 'aan' : 'uit'}`);
  saveState();
}

function resetTimer() {
  state.settings.nextIncomeAt = Date.now() + state.settings.intervalMin * 60000;
  saveState();
}

function setStartGifts(v) {
  const n = parseInt(v);
  if (n >= 0) { state.settings.startGifts = n; saveState(); }
}

function setCityPriceStep(v) {
  const n = parseFloat(String(v).replace(',', '.')) / 100;
  if (n >= 0) { state.settings.cityPriceStep = n; addLog(`Prijsstijging per extra stad ingesteld op ${Math.round(n * 100)}%`); saveState(); }
}

function setPopWeight(v) {
  const n = parseFloat(String(v).replace(',', '.'));
  if (n >= 0) { state.settings.popWeight = n; addLog(`Bevolkingsbonus ingesteld op ${n}`); saveState(); }
}

// ---------- Steden ----------
function assignCity(cityId, teamId) {
  teamId = parseInt(teamId);
  if (!teamId) { showToast('Kies eerst een ploeg.', 2500, true); return; }
  const city = getCity(cityId), team = getTeam(teamId);
  if (!city || !team) return;
  if (city.owners.includes(teamId)) { showToast(`${esc(team.name)} bezit ${esc(city.name)} al.`, 3000, true); return; }
  const price = cityPriceFor(city, team);
  if (!canPay(team, price)) return;
  team.gifts -= price;
  city.owners.push(teamId);
  addLog(`${team.name} koopt ${city.name} voor ${price} 🎁`);
  saveState();
  showToast(`🏰 <b>${esc(team.name)}</b> koopt ${esc(city.name)} (−${price} 🎁)`, 3500);
}

function removeCityOwner(cityId, teamId) {
  const city = getCity(cityId);
  if (!city) return;
  city.owners = city.owners.filter(id => id !== teamId);
  addLog(`${getTeam(teamId)?.name} is geen eigenaar meer van ${city.name}`);
  saveState();
}

function upgradeCity(cityId) {
  const city = getCity(cityId);
  if (!city) return;
  const payerId = parseInt($(`upgradePayer-${cityId}`)?.value);
  const cost = city.upgradeCost * city.level;
  if (payerId) {
    const team = getTeam(payerId);
    if (!team || !canPay(team, cost)) return;
    team.gifts -= cost;
    addLog(`${team.name} betaalt ${cost} 🎁 voor upgrade van ${city.name}`);
  }
  city.level += 1;
  addLog(`${city.name} geüpgraded naar level ${city.level}`);
  saveState();
  showToast(`⮝ <b>${esc(city.name)}</b> is nu level ${city.level}`, 3000);
}

function editCity(cityId) {
  const c = getCity(cityId);
  if (!c) return;
  const name = prompt('Naam:', c.name); if (!name) return;
  const price = parseInt(prompt('Aankoopprijs (🎁):', c.price));
  const inc = parseInt(prompt('Productie per uitdeling (basis):', c.baseIncome));
  const up = parseInt(prompt('Upgradekost (× huidig level):', c.upgradeCost));
  const pop = parseFloat(String(prompt('Inwoners in miljoen (bepaalt routepunten):', c.pop ?? 1)).replace(',', '.'));
  c.name = name;
  if (price >= 0) c.price = price;
  if (inc >= 0) c.baseIncome = inc;
  if (up >= 0) c.upgradeCost = up;
  if (pop >= 0) c.pop = pop;
  saveState();
}

function addNewCity() {
  const name = prompt('Naam van de stad:'); if (!name) return;
  const pos = (prompt('Positie als "lengte,breedte" (bv. 4.35,50.85 voor Brussel):', '10,50') || '10,50').split(',').map(parseFloat);
  const price = parseInt(prompt('Aankoopprijs (🎁):', '15')) || 15;
  const basePoints = 0;
  const baseIncome = parseInt(prompt('Productie per uitdeling:', '5')) || 5;
  const pop = parseFloat(String(prompt('Inwoners in miljoen:', '1')).replace(',', '.')) || 1;
  const id = state.cities.length ? Math.max(...state.cities.map(c => c.id)) + 1 : 1;
  state.cities.push({
    id, name, lon: pos[0] || 10, lat: pos[1] || 50, price, basePoints, baseIncome, pop,
    label: 'r', upgradeCost: Math.round(price * 0.6), level: 1, owners: []
  });
  saveState();
}

function removeCity(cityId) {
  const c = getCity(cityId);
  if (!c) return;
  const routes = state.routes.filter(r => r.a === cityId || r.b === cityId);
  const owned = routes.filter(r => r.owner).length;
  const msg = `'${c.name}' verwijderen?\n\n` +
    `• ${routes.length} route${routes.length === 1 ? '' : 's'} naar deze stad worden ook verwijderd` +
    (owned ? ` (${owned} daarvan zijn al genomen door een ploeg)` : '') + `\n` +
    `• ${c.owners.length ? `de ${c.owners.length} eigenaar${c.owners.length === 1 ? '' : 's'} verliezen de stad en de punten ervan` : 'de stad heeft nog geen eigenaars'}\n` +
    `• betaalde cadeautjes worden niet terugbetaald (gebruik +/− bij de ploeg om bij te sturen)`;
  if (!confirm(msg)) return;
  state.cities = state.cities.filter(x => x.id !== cityId);
  state.routes = state.routes.filter(r => r.a !== cityId && r.b !== cityId);
  addLog(`Stad ${c.name} verwijderd (${routes.length} routes mee verwijderd)`);
  saveState();
  showToast(`🗑 <b>${esc(c.name)}</b> verwijderd (${routes.length} routes)`, 3500);
}

// ---------- Routes ----------
function buyRoute(routeId) {
  const r = getRoute(routeId);
  const teamId = parseInt($(`routeBuy-${routeId}`)?.value);
  if (!r) return;
  if (!teamId) { showToast('Kies eerst een ploeg.', 2500, true); return; }
  if (r.owner) { showToast('Deze route is al in bezit van een andere ploeg.', 3000, true); return; }
  const team = getTeam(teamId);
  if (!team) return;
  const { items, cost } = routePurchase(r, team);
  if (!canPay(team, cost)) return;
  team.gifts -= cost;
  r.owner = teamId; r.done = false;
  items.forEach(it => it.city.owners.push(team.id));
  const got = items.length ? items.map(it => `${it.city.name} (${it.price}🎁)`).join(' + ') : 'geen nieuwe steden';
  addLog(`${team.name} neemt route ${routeName(r)}: ${got}, totaal ${cost} 🎁, +${routePts(r)}p`);
  saveState();
  showToast(`🚂 <b>${esc(team.name)}</b> neemt ${esc(routeName(r))}<br><span class="text-amber-300">+${routePts(r)} punten</span><br>` +
    (items.length ? `Nieuwe stad${items.length > 1 ? 'en' : ''}: ${items.map(it => `${esc(it.city.name)} <span class="text-amber-300">−${it.price} 🎁</span>`).join(' · ')}` : 'Beide steden waren al van deze ploeg (gratis)'), 4500);
}

function completeRoute(routeId) {
  const r = getRoute(routeId);
  if (!r || !r.owner) return;
  r.done = !r.done;
  addLog(r.done
    ? `${getTeam(r.owner).name} voltooit ${routeName(r)}`
    : `Voltooiing ${routeName(r)} ongedaan gemaakt`);
  saveState();
  if (r.done) showToast(`🦌 <b>${esc(getTeam(r.owner).name)}</b> voltooit ${esc(routeName(r))}!`);
}

function releaseRoute(routeId) {
  const r = getRoute(routeId);
  if (!r) return;
  r.owner = null; r.done = false;
  saveState();
}

function cycleRouteColor(routeId) {
  const r = getRoute(routeId);
  if (!r) return;
  r.color = ((r.color ?? 0) + 1) % ROUTE_COLORS.length;
  saveState();
}

// Een trein rijdt van stad naar stad: er mag geen derde stad op de lijn liggen.
function cityOnLine(aId, bId) {
  const pa = cityPos(getCity(aId)), pb = cityPos(getCity(bId));
  const dx = pb.x - pa.x, dy = pb.y - pa.y, len2 = dx * dx + dy * dy || 1;
  return state.cities.find(c => {
    if (c.id === aId || c.id === bId) return false;
    const p = cityPos(c);
    const t = ((p.x - pa.x) * dx + (p.y - pa.y) * dy) / len2;
    if (t <= 0.05 || t >= 0.95) return false;
    return Math.hypot(pa.x + t * dx - p.x, pa.y + t * dy - p.y) < 16;
  });
}

function addRoute() {
  const a = parseInt($('newRouteA').value), b = parseInt($('newRouteB').value);
  if (!a || !b || a === b) { showToast('Kies twee verschillende steden.', 3000, true); return; }
  if (state.routes.some(r => (r.a === a && r.b === b) || (r.a === b && r.b === a))) { showToast('Deze route bestaat al.', 3000, true); return; }
  const between = cityOnLine(a, b);
  if (between) { showToast(`🚂 Een trein rijdt van stad naar stad: <b>${esc(between.name)}</b> ligt op deze lijn. Maak twee aparte routes.`, 5000, true); return; }
  const manual = parseInt($('newRouteLen').value);
  const len = manual ? Math.min(6, Math.max(1, manual)) : lengthFromKm(geoKm(getCity(a), getCity(b)));
  const id = state.routes.length ? Math.max(...state.routes.map(r => r.id)) + 1 : 1;
  state.routes.push({ id, a, b, length: len, color: id % ROUTE_COLORS.length, owner: null, done: false });
  saveState();
}

function removeRoute(routeId) {
  if (!confirm('Route verwijderen?')) return;
  state.routes = state.routes.filter(r => r.id !== routeId);
  saveState();
}

// ---------- Ploegen ----------
function addNewTeam() {
  const name = prompt('Naam van de nieuwe ploeg:'); if (!name) return;
  const id = state.teams.length ? Math.max(...state.teams.map(t => t.id)) + 1 : 1;
  state.teams.push({ id, name, gifts: state.settings.startGifts, color: TEAM_COLORS[(id - 1) % TEAM_COLORS.length] });
  saveState();
}

function renameTeam(teamId) {
  const t = getTeam(teamId);
  const name = t && prompt('Nieuwe naam:', t.name);
  if (name) { t.name = name; saveState(); }
}

function cycleTeamColor(teamId) {
  const t = getTeam(teamId);
  if (t) { t.color = TEAM_COLORS[(TEAM_COLORS.indexOf(t.color) + 1) % TEAM_COLORS.length]; saveState(); }
}

function removeTeam(teamId) {
  const t = getTeam(teamId);
  if (!t || !confirm(`Ploeg '${t.name}' verwijderen?`)) return;
  state.teams = state.teams.filter(x => x.id !== teamId);
  state.cities.forEach(c => c.owners = c.owners.filter(id => id !== teamId));
  state.routes.forEach(r => { if (r.owner === teamId) { r.owner = null; r.done = false; } });
  saveState();
}

// Volledige reset: ploegen, steden, routes en instellingen terug naar de beginstand
function resetGame() {
  if (!confirm('Alles resetten naar de beginstand? Ook de ploegen worden vervangen door de standaardploegen.')) return;
  state = buildDefaultState();
  saveState();
  showToast('↺ Spel volledig gereset', 3000);
}

// Nieuwe ronde: ploegen en instellingen blijven, maar alle steden/routes zijn weer vrij en iedereen start opnieuw
function resetRound() {
  if (!confirm('Nieuwe ronde starten? Alle steden en routes worden vrijgegeven en iedere ploeg krijgt opnieuw het startbudget. Ploegen blijven bestaan.')) return;
  state.cities.forEach(c => { c.owners = []; c.level = 1; });
  state.routes.forEach(r => { r.owner = null; r.done = false; });
  state.teams.forEach(t => { t.gifts = state.settings.startGifts; t.bonus = 0; });
  state.settings.nextIncomeAt = Date.now() + state.settings.intervalMin * 60000;
  state.log = [];
  addLog('Nieuwe ronde gestart');
  saveState();
  showToast('↺ Nieuwe ronde: alles is weer vrij', 3000);
}

// ==========================================================
// 4. KAART (SVG)
// ==========================================================
function initMap() {
  const svg = $('mapSvg');
  if (!svg) return;
  svg.innerHTML = `
    <defs>
      <linearGradient id="sea" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#0a1c2e"/><stop offset="1" stop-color="#0c2b40"/>
      </linearGradient>
      <linearGradient id="land" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#1b4a3d"/><stop offset="1" stop-color="#133a2b"/>
      </linearGradient>
      <filter id="glow" x="-50%" y="-50%" width="200%" height="200%">
        <feGaussianBlur stdDeviation="3" result="b"/>
        <feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
      </filter>
    </defs>
    <rect width="${MAP_W}" height="${MAP_H}" fill="url(#sea)"/>
    <g id="landLayer"></g>
    <g id="routesLayer"></g>
    <g id="citiesLayer"></g>
    <g id="flightLayer" pointer-events="none"></g>
  `;
  loadLand();
}

// Echte kustlijnen en landsgrenzen (Natural Earth via world-atlas)
async function loadLand() {
  if (!window.d3 || !window.topojson || !proj) {
    showToast('⚠️ Kaartbibliotheken niet geladen (internet nodig). Steden en routes werken wel.', 6000, true);
    return;
  }
  try {
    const res = await fetch('https://cdn.jsdelivr.net/npm/world-atlas@2/countries-50m.json');
    const world = await res.json();
    proj.clipExtent([[0, 0], [MAP_W, MAP_H]]);
    const path = d3.geoPath(proj);
    const countries = topojson.feature(world, world.objects.countries);
    const borders = topojson.mesh(world, world.objects.countries, (a, b) => a !== b);
    const coast = topojson.mesh(world, world.objects.countries, (a, b) => a === b);
    const grat = d3.geoGraticule().step([5, 5])();
    $('landLayer').innerHTML = `
      <path d="${path(grat)}" fill="none" stroke="#7dd3fc" stroke-opacity=".06" stroke-width="1"/>
      <path d="${path(countries)}" fill="url(#land)"/>
      <path d="${path(borders)}" fill="none" stroke="#6ee7b7" stroke-opacity=".28" stroke-width=".8" stroke-linejoin="round"/>
      <path d="${path(coast)}" fill="none" stroke="#5eead4" stroke-opacity=".7" stroke-width="1.2" stroke-linejoin="round"/>`;
  } catch (e) {
    console.error(e);
    showToast('⚠️ Kaartdata kon niet geladen worden (internet nodig).', 6000, true);
  }
}

// Spoorlijnen zijn recht: van station naar station
function routeGeom(r) {
  const ca = getCity(r.a), cb = getCity(r.b);
  if (!ca || !cb) return null;
  const a = cityPos(ca), b = cityPos(cb);
  return { a, b, mid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } };
}

function renderMap() {
  const routesLayer = $('routesLayer'), citiesLayer = $('citiesLayer');
  if (!routesLayer || !citiesLayer) return;

  // Vrije routes onderaan, gekochte erboven
  const sorted = [...state.routes].sort((x, y) => (x.owner ? 1 : 0) - (y.owner ? 1 : 0));
  routesLayer.innerHTML = sorted.map(r => {
    const g = routeGeom(r); if (!g) return '';
    const d = `M${g.a.x.toFixed(1)} ${g.a.y.toFixed(1)}L${g.b.x.toFixed(1)} ${g.b.y.toFixed(1)}`;
    const col = routeColor(r).c, L = r.length;
    const tip = `${routeName(r)} · ${routeKm(r)} km · ${L} rendieren · ${routePts(r)} punten (${routeBase(r)} × ${routeMult(r).toFixed(2)}) · gratis, je betaalt de steden`;
    // pathLength = L*10 en dasharray "8 2" geeft exact L blokjes (wagons)
    const segs = (w, op) => `<path d="${d}" pathLength="${L * 10}" fill="none" stroke="${col}" stroke-width="${w}" stroke-opacity="${op}" stroke-dasharray="8 2" stroke-linecap="butt"/>`;
    const team = r.owner ? getTeam(r.owner) : null;

    if (!team) {
      return `<g><title>${esc(tip)}</title>
        <path d="${d}" fill="none" stroke="#07131f" stroke-opacity=".55" stroke-width="6.5"/>
        ${segs(3.6, 0.7)}
      </g>`;
    }
    return `<g style="color:${team.color}"><title>${esc(tip)}</title>
      <path class="route-glow" d="${d}" fill="none" stroke="${team.color}" stroke-opacity=".6" stroke-width="12" stroke-linecap="round"/>
      <path d="${d}" fill="none" stroke="#07131f" stroke-width="8.5"/>
      ${segs(5.6, 1).replace(`stroke="${col}"`, `stroke="${team.color}"`)}
      <circle cx="${g.mid.x}" cy="${g.mid.y}" r="10" fill="#07131f" stroke="${team.color}" stroke-width="2.2"/>
      <text x="${g.mid.x}" y="${g.mid.y + 4}" text-anchor="middle" font-size="11.5" font-weight="900" fill="${r.done ? '#fbbf24' : '#f8fafc'}">${r.done ? '✓' : L}</text>
    </g>`;
  }).join('');

  // Steden (stations)
  citiesLayer.innerHTML = state.cities.map(c => {
    const p = cityPos(c);
    const owners = c.owners.map(getTeam).filter(Boolean);
    const cfg = { r: [13, 4, 'start'], l: [-13, 4, 'end'], b: [0, 22, 'middle'], t: [0, -14, 'middle'] }[c.label || 'r'];
    const n = owners.length;
    const tip = `${c.name} (${c.pop ?? '?'} mln inwoners) — basisprijs ${c.price}🎁 · +${c.baseIncome * c.level}🎁 per uitdeling (${fmt1(cityPerMin(c))}🎁/min) · level ${c.level}` +
      (n ? ` · eigenaars: ${owners.map(o => o.name).join(', ')}` : '');

    // Ring verdeeld in de kleuren van de eigenaars
    let ring = `<circle cx="${p.x}" cy="${p.y}" r="10" fill="none" stroke="#64748b" stroke-width="2.4"/>`;
    if (n) {
      const part = 100 / n, dash = part - (n > 1 ? 3 : 0);
      ring = owners.map((t, i) => `<circle cx="${p.x}" cy="${p.y}" r="10" fill="none" stroke="${t.color}" stroke-width="4" pathLength="100" stroke-dasharray="${dash} ${100 - dash}" stroke-dashoffset="${-i * part}" transform="rotate(-90 ${p.x} ${p.y})"/>`).join('');
    }
    return `
      <g class="city-node"><title>${esc(tip)}</title>
        ${n ? `<circle cx="${p.x}" cy="${p.y}" r="15" fill="none" stroke="#fbbf24" stroke-opacity=".3" stroke-width="2" filter="url(#glow)"/>` : ''}
        ${ring}
        <circle cx="${p.x}" cy="${p.y}" r="7.6" fill="#07131f"/>
        <text x="${p.x}" y="${p.y + 3.6}" text-anchor="middle" font-size="10" font-weight="900" fill="${n ? '#fbbf24' : '#94a3b8'}">${c.level}</text>
        <text class="city-label ${n ? 'owned' : ''}" x="${p.x + cfg[0]}" y="${p.y + cfg[1]}" text-anchor="${cfg[2]}">${esc(c.name)}</text>
      </g>`;
  }).join('');
}

// ---------- Rendiertreinen ----------
// Een rendier rijdt enkel over gekochte routes van één en dezelfde ploeg,
// van station naar station (maximaal 3 etappes). Verandert de eigenaar van
// een route onderweg, dan verdwijnt het rendier meteen.
let flights = [];

function buildTrainPath(startRoute) {
  const team = startRoute.owner;
  const routeIds = [startRoute.id];
  const from = Math.random() < 0.5 ? startRoute.a : startRoute.b;
  let to = from === startRoute.a ? startRoute.b : startRoute.a;
  const stops = [from, to];

  while (routeIds.length < 3 && Math.random() < 0.6) {
    const next = state.routes.filter(r =>
      r.owner === team && !routeIds.includes(r.id) && (r.a === to || r.b === to) &&
      !stops.includes(r.a === to ? r.b : r.a));
    if (!next.length) break;
    const r = next[Math.floor(Math.random() * next.length)];
    routeIds.push(r.id);
    to = r.a === to ? r.b : r.a;
    stops.push(to);
  }
  const pts = stops.map(getCity).filter(Boolean).map(cityPos);
  return { pts, routeIds, team };
}

function removeFlight(f) {
  clearTimeout(f.timer);
  f.grp.remove();
  flights = flights.filter(x => x !== f);
}

// Verwijdert rendieren waarvan een route niet meer van hun ploeg is
function pruneFlights() {
  flights.slice().forEach(f => {
    const valid = f.routeIds.every(id => {
      const r = getRoute(id);
      return r && r.owner === f.team && getTeam(f.team);
    });
    if (!valid) removeFlight(f);
  });
}

function spawnFlight(r) {
  const layer = $('flightLayer');
  if (!layer || !r.owner) return;
  const train = buildTrainPath(r);
  const pts = train.pts;
  if (pts.length < 2) return;

  const d = 'M' + pts.map(p => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join('L');
  let total = 0;
  for (let i = 1; i < pts.length; i++) total += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
  const dur = Math.max(3.5, total / 75);
  const color = getTeam(r.owner)?.color || '#fbbf24';

  const grp = document.createElementNS(NS, 'g');
  grp.setAttribute('opacity', '0');

  const deer = document.createElementNS(NS, 'text');
  deer.textContent = '🦌';
  deer.setAttribute('font-size', '24');
  deer.setAttribute('text-anchor', 'middle');
  deer.setAttribute('dy', '8');
  deer.style.filter = `drop-shadow(0 0 7px ${color})`;

  const spark = document.createElementNS(NS, 'text');
  spark.textContent = '✨';
  spark.setAttribute('font-size', '12');
  spark.setAttribute('x', '-18');
  spark.setAttribute('y', '-8');
  spark.setAttribute('text-anchor', 'middle');

  const motion = document.createElementNS(NS, 'animateMotion');
  motion.setAttribute('dur', dur + 's');
  motion.setAttribute('path', d);
  motion.setAttribute('fill', 'freeze');

  const fade = document.createElementNS(NS, 'animate');
  fade.setAttribute('attributeName', 'opacity');
  fade.setAttribute('values', '0;1;1;0');
  fade.setAttribute('keyTimes', '0;0.06;0.94;1');
  fade.setAttribute('dur', dur + 's');
  fade.setAttribute('fill', 'freeze');

  grp.append(deer, spark, motion, fade);
  layer.appendChild(grp);

  const flight = { grp, routeIds: train.routeIds, team: train.team, timer: null };
  flight.timer = setTimeout(() => removeFlight(flight), dur * 1000 + 300);
  flights.push(flight);
}

// Af en toe een rendier op een willekeurige gekochte route
setInterval(() => {
  try {
    if (document.hidden) return;
    const owned = state.routes.filter(r => r.owner && getTeam(r.owner) && getCity(r.a) && getCity(r.b));
    if (!owned.length) return;
    const maxAtOnce = Math.min(5, Math.ceil(owned.length / 2));
    if (flights.length < maxAtOnce && Math.random() < 0.45) {
      spawnFlight(owned[Math.floor(Math.random() * owned.length)]);
    }
  } catch (e) { console.error(e); }
}, 2000);

// ==========================================================
// 5. RENDERING (BEAMER + BEHEER)
// ==========================================================
let routeFilter = '', cityFilter = '';
function setRouteFilter(v) { routeFilter = v.trim().toLowerCase(); renderAdminRoutes(); }
function setCityFilter(v) { cityFilter = v.trim().toLowerCase(); renderAdminCities(); }

function render() {
  pruneFlights();
  renderMap();
  renderBeamerLeaderboard();
  renderCityPanel();
  renderLegend();
  renderSettings();
  renderAdminTeams();
  renderAdminCities();
  renderRouteForm();
  renderAdminRoutes();
  renderLog();
  updateCountdown();
}

function renderBeamerLeaderboard() {
  const box = $('beamerLeaderboard');
  if (!box) return;
  const sorted = [...state.teams].sort((a, b) => getTeamPoints(b.id) - getTeamPoints(a.id));
  box.innerHTML = sorted.map((t, i) => `
    <div class="board-row">
      <span>${['🥇', '🥈', '🥉'][i] || '#' + (i + 1)}</span>
      <span class="board-dot" style="background:${t.color}"></span>
      <span class="truncate font-bold">${esc(t.name)}</span>
      <span class="pts">${getTeamPoints(t.id)}p</span>
      <span class="gifts">🎁${t.gifts}</span>
      <span class="cities" title="Aantal steden · prijsfactor voor de volgende stad">🏰${cityCount(t.id)}${priceMult(t) > 1 ? ` ×${fmt1(priceMult(t))}` : ''}</span>
    </div>`).join('');
}

// Prijslijst naast het bord (scrolt vanzelf, pauzeert bij muis/aanraking)
function renderCityPanel() {
  const box = $('cityPanelList');
  if (!box) return;
  const step = $('cpStep'); if (step) step.textContent = Math.round((state.settings.cityPriceStep ?? 0.25) * 100);
  const sorted = [...state.cities].sort((a, b) => b.price - a.price || a.name.localeCompare(b.name));
  box.innerHTML = sorted.map(c => {
    const owners = c.owners.map(getTeam).filter(Boolean);
    return `<div class="cp-row ${owners.length ? 'owned' : ''}">
      <span class="cp-name">${owners.map(t => `<i class="cp-dot" style="background:${t.color}"></i>`).join('')}<b>${esc(c.name)}</b></span>
      <span class="cp-price">${c.price}🎁</span>
      <span class="cp-gift">+${c.baseIncome * c.level}<small>${fmt1(cityPerMin(c))}/min</small></span>
    </div>`;
  }).join('');
}

let cpPauseUntil = 0;
(function initCityPanelScroll() {
  const box = $('cityPanelList');
  if (!box) return;
  ['mouseenter', 'wheel', 'touchstart'].forEach(ev => box.addEventListener(ev, () => { cpPauseUntil = Date.now() + 6000; }, { passive: true }));
  setInterval(() => {
    if (!isBeamerMode || document.hidden || Date.now() < cpPauseUntil) return;
    if (box.scrollTop + box.clientHeight >= box.scrollHeight - 1) {
      cpPauseUntil = Date.now() + 3000;
      setTimeout(() => { box.scrollTop = 0; }, 3000);
    } else box.scrollTop += 1;
  }, 45);
})();

function renderLegend() {
  const box = $('legendColors');
  if (!box) return;
  box.innerHTML = ROUTE_COLORS.map(c => `<span class="legend-item"><i style="background:${c.c}"></i>${c.n}</span>`).join('');
}

function renderSettings() {
  const s = state.settings;
  const input = $('intervalInput');
  if (input && document.activeElement !== input) input.value = s.intervalMin;
  const si = $('startGiftsInput');
  if (si && document.activeElement !== si) si.value = s.startGifts;
  const pw = $('popWeightInput');
  if (pw && document.activeElement !== pw) pw.value = s.popWeight ?? 1;
  const ps = $('cityPriceStepInput');
  if (ps && document.activeElement !== ps) ps.value = Math.round((s.cityPriceStep ?? 0.25) * 100);
  const btn = $('autoToggleBtn');
  if (btn) {
    btn.textContent = `Automatisch: ${s.autoIncome ? 'aan' : 'uit'}`;
    btn.className = `btn ${s.autoIncome ? 'btn-emerald' : 'btn-rose'}`;
  }
  const info = $('settingsInfo');
  if (info) info.textContent = s.autoIncome
    ? `Elke ${s.intervalMin} min krijgt elke eigenaar de productie (basis × level) van zijn steden. Een stad kost +${Math.round((s.cityPriceStep ?? 0.25) * 100)}% per stad die een ploeg méér heeft dan de ploeg met de minste steden (nu ${minCityCount()}).`
    : 'Automatische uitdeling staat uit: gebruik “Nu uitdelen”.';
}

function renderAdminTeams() {
  const box = $('teamsList');
  if (!box) return;
  box.innerHTML = state.teams.map(t => {
    const cities = state.cities.filter(c => c.owners.includes(t.id));
    const routes = state.routes.filter(r => r.owner === t.id);
    return `
      <div class="row flex flex-wrap items-center justify-between gap-3" style="border-left:4px solid ${t.color}">
        <div class="min-w-0">
          <div class="flex items-center gap-2">
            <button onclick="cycleTeamColor(${t.id})" style="background:${t.color};width:22px;height:22px;border-radius:50%;flex:none" title="Klik om de ploegkleur te wisselen (gebruik dezelfde stift!)"></button>
            <span class="font-extrabold text-base truncate">${esc(t.name)}</span>
            <button onclick="renameTeam(${t.id})" class="text-xs text-slate-400 hover:text-white">✏️</button>
          </div>
          <div class="text-xs text-slate-400 mt-1">
            Steden (${cities.length}): <span class="text-amber-200">${cities.map(c => esc(c.name)).join(', ') || '—'}</span>
            · Routes: <span class="text-indigo-300">${routes.length}</span>
            · Volgende stad: <span class="text-rose-300">×${fmt1(priceMult(t))}</span>
          </div>
        </div>
        <div class="flex items-center gap-3">
          <div class="text-center px-3 py-1 rounded-lg bg-amber-400/10 border border-amber-400/30">
            <div class="text-[10px] uppercase text-amber-200/80 font-bold">Punten</div>
            <div class="text-lg font-black text-amber-300 leading-none">${getTeamPoints(t.id)}</div>
          </div>
          <input type="number" step="1" placeholder="± punten" class="input w-24" onchange="givePoints(${t.id}, this.value)" title="Typ een aantal punten en druk op Enter (negatief = aftrekken)">
          <div class="flex items-center gap-2 bg-slate-900/70 border border-slate-700 rounded-lg px-2 py-1">
            <span>🎁</span>
            <span class="font-black text-emerald-300 min-w-[30px] text-center">${t.gifts}</span>
            <div class="grid grid-cols-2 gap-1">
              <button onclick="adjustGifts(${t.id},1)" class="btn-mini plus">+1</button>
              <button onclick="adjustGifts(${t.id},5)" class="btn-mini plus">+5</button>
              <button onclick="adjustGifts(${t.id},-1)" class="btn-mini minus">−1</button>
              <button onclick="adjustGifts(${t.id},-5)" class="btn-mini minus">−5</button>
            </div>
          </div>
          <button onclick="removeTeam(${t.id})" class="text-rose-400 hover:text-rose-200 font-black" title="Ploeg verwijderen">×</button>
        </div>
      </div>`;
  }).join('');
}

function cityTeamOptions(c) {
  return `<option value="">Geef aan ploeg… (prijs per ploeg)</option>` +
    state.teams.filter(t => !c.owners.includes(t.id)).map(t => `<option value="${t.id}">${esc(t.name)} · ${cityPriceFor(c, t)}🎁</option>`).join('');
}

function routeTeamOptions(r) {
  return `<option value="">Neem route voor…</option>` + state.teams.map(t => {
    const { cost } = routePurchase(r, t);
    return `<option value="${t.id}">${esc(t.name)} · ${cost}🎁${t.gifts < cost ? ' ✖' : ''}</option>`;
  }).join('');
}

function teamOptions(placeholder) {
  return `<option value="">${placeholder}</option>` + state.teams.map(t => `<option value="${t.id}">${esc(t.name)} (${t.gifts}🎁)</option>`).join('');
}

function renderAdminCities() {
  const box = $('citiesList');
  if (!box) return;
  const cnt = $('cityCount'); if (cnt) cnt.textContent = state.cities.length;
  const list = state.cities.filter(c => !cityFilter || c.name.toLowerCase().includes(cityFilter));
  box.innerHTML = list.map(c => {
    const owners = c.owners.map(getTeam).filter(Boolean).map(t => `
      <span class="badge" style="color:${t.color}">${esc(t.name)}
        <button onclick="removeCityOwner(${c.id},${t.id})" class="text-rose-400 hover:text-rose-200 ml-1">×</button>
      </span>`).join(' ');
    return `
      <div class="row space-y-2">
        <div class="flex justify-between items-start gap-2">
          <div>
            <div class="font-black">${esc(c.name)}
              <button onclick="editCity(${c.id})" class="text-xs text-slate-400 hover:text-white ml-1">✏️</button>
              <button onclick="removeCity(${c.id})" class="btn btn-mini minus ml-1" title="Stad verwijderen (met haar routes)">🗑 Verwijder</button>
            </div>
            <div class="text-xs text-slate-400 flex flex-wrap gap-x-3">
              <span>Basisprijs <b class="text-amber-300">${c.price}🎁</b></span>
              <span>Productie <b class="text-emerald-300">+${c.baseIncome * c.level}🎁</b> (<b class="text-emerald-300">+${fmt1(cityPerMin(c))}/min</b>)</span>
              <span>Inwoners <b class="text-sky-300">${c.pop ?? '?'} mln</b></span>
            </div>
          </div>
          <span class="badge text-slate-300">Lvl ${c.level}</span>
        </div>
        <div class="flex flex-wrap items-center gap-1.5 text-xs">
          <span class="text-slate-400">Eigenaars:</span>
          ${owners || '<span class="italic text-slate-500">nog geen</span>'}
        </div>
        <div class="flex items-center gap-2">
          <select id="assignSelect-${c.id}" class="input flex-1">${cityTeamOptions(c)}</select>
          <button onclick="assignCity(${c.id}, $('assignSelect-${c.id}').value)" class="btn btn-emerald">Koop</button>
        </div>
        <div class="flex items-center gap-2">
          <select id="upgradePayer-${c.id}" class="input flex-1">${teamOptions('Upgrade betaald door… (optioneel)')}</select>
          <button onclick="upgradeCity(${c.id})" class="btn btn-indigo">⮝ Upgrade (−${c.upgradeCost * c.level}🎁)</button>
        </div>
      </div>`;
  }).join('') || '<div class="text-xs text-slate-500 italic">Geen steden gevonden.</div>';
}

function renderRouteForm() {
  const a = $('newRouteA'), b = $('newRouteB');
  if (!a || !b) return;
  const va = a.value, vb = b.value;
  const sortedCities = [...state.cities].sort((x, y) => x.name.localeCompare(y.name));
  const opts = sortedCities.map(c => `<option value="${c.id}">${esc(c.name)}</option>`).join('');
  a.innerHTML = opts; b.innerHTML = opts;
  if (va) a.value = va;
  b.value = vb || (sortedCities[1]?.id ?? '');
}

function colorChip(r) {
  const col = routeColor(r).c;
  return `<button class="rc" onclick="cycleRouteColor(${r.id})" title="${routeColor(r).n} · klik om te wisselen">${Array.from({ length: r.length }, () => `<i style="background:${col}"></i>`).join('')}</button>`;
}

function renderAdminRoutes() {
  const box = $('routesList');
  if (!box) return;
  const list = state.routes.filter(r => getCity(r.a) && getCity(r.b)).filter(r => {
    if (!routeFilter) return true;
    const owner = r.owner ? getTeam(r.owner)?.name.toLowerCase() : '';
    return routeName(r).toLowerCase().includes(routeFilter) || (owner || '').includes(routeFilter) || routeColor(r).n.toLowerCase().includes(routeFilter);
  });
  box.innerHTML = list.map(r => {
    const team = r.owner ? getTeam(r.owner) : null;
    return `
      <div class="row flex flex-wrap items-center justify-between gap-2">
        <div class="flex items-center gap-2 text-sm">
          ${colorChip(r)}
          <div>
            <b>${esc(routeName(r))}</b>
            <div class="text-xs text-slate-400">${routeColor(r).n} · ${routeKm(r)} km · ${r.length}🦌 · <span class="text-amber-300">+${routePts(r)}p</span> (${routeBase(r)} × ${routeMult(r).toFixed(2)}) · <span class="text-emerald-300">gratis</span></div>
          </div>
        </div>
        <div class="flex items-center gap-2">
          ${team ? `
            <span class="badge" style="color:${team.color}">${esc(team.name)}</span>
            <button onclick="completeRoute(${r.id})" class="btn ${r.done ? 'btn-ghost' : 'btn-amber'}">${r.done ? '↩ Heropen' : '✔ Voltooid'}</button>
            <button onclick="releaseRoute(${r.id})" class="btn btn-ghost">Vrijgeven</button>
          ` : `
            <select id="routeBuy-${r.id}" class="input">${routeTeamOptions(r)}</select>
            <button onclick="buyRoute(${r.id})" class="btn btn-emerald">Neem route</button>
          `}
          <button onclick="removeRoute(${r.id})" class="text-rose-400 hover:text-rose-200 font-black">×</button>
        </div>
      </div>`;
  }).join('') || '<div class="text-xs text-slate-500 italic">Geen routes gevonden.</div>';
}

function renderLog() {
  const ul = $('logList');
  if (!ul) return;
  ul.innerHTML = state.log.slice(0, 25).map(l => {
    const t = new Date(l.t).toLocaleTimeString('nl-BE', { hour: '2-digit', minute: '2-digit' });
    return `<li><span class="text-slate-500">${t}</span> ${esc(l.msg)}</li>`;
  }).join('') || '<li class="text-slate-500 italic">Nog niets gebeurd.</li>';
}

// ==========================================================
// 6. TIMER, TOAST, WEERGAVE
// ==========================================================
function updateCountdown() {
  const el = $('countdown');
  if (!el) return;
  const s = state.settings, chip = el.parentElement;
  if (!s.autoIncome) { el.textContent = 'uit'; chip.classList.remove('urgent'); return; }
  const sec = Math.ceil(Math.max(0, s.nextIncomeAt - Date.now()) / 1000);
  el.textContent = `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;
  chip.classList.toggle('urgent', sec <= 10);
}

function tick() {
  try {
    if (state.settings.autoIncome && Date.now() >= state.settings.nextIncomeAt) {
      // Eerst controleren of een ander tabblad al uitgedeeld heeft (voorkomt dubbel uitdelen)
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const stored = JSON.parse(raw);
        if (stored.settings.nextIncomeAt > state.settings.nextIncomeAt) { state = stored; render(); }
      }
      if (Date.now() >= state.settings.nextIncomeAt) processIncome(true);
    }
    updateCountdown();
  } catch (e) { console.error(e); }
}
setInterval(tick, 1000);

let toastTimer;
function showToast(html, ms = 6000, isError = false) {
  const t = $('toast');
  if (!t) return;
  t.innerHTML = html;
  t.classList.toggle('error', !!isError);
  t.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.add('hidden'), ms);
}

let isBeamerMode = true;
function toggleView() {
  isBeamerMode = !isBeamerMode;
  $('beamerView').classList.toggle('hidden', !isBeamerMode);
  $('adminView').classList.toggle('hidden', isBeamerMode);
  $('viewToggleText').textContent = isBeamerMode ? 'Naar beheerpaneel' : 'Toon beamerscherm';
}

function toggleFullscreen() {
  if (!document.fullscreenElement) document.documentElement.requestFullscreen?.();
  else document.exitFullscreen?.();
}

function initSnow() {
  const snow = $('snow');
  if (!snow) return;
  for (let i = 0; i < 40; i++) {
    const f = document.createElement('i');
    const size = 2 + Math.random() * 4;
    f.style.cssText = `left:${Math.random() * 100}%;width:${size}px;height:${size}px;opacity:${0.2 + Math.random() * 0.45};animation-duration:${9 + Math.random() * 14}s;animation-delay:${-Math.random() * 20}s`;
    snow.appendChild(f);
  }
}

// ==========================================================
// 7. START
// ==========================================================
initSnow();
initMap();
try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (e) { /* negeren */ }
render();