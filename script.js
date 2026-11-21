// ==========================================
// 1. STANDAARD INSTELLINGEN & DATASTRUCTUUR
// ==========================================
const defaultState = {
  routePointsMap: { 
    2: 2,   // 2 rendieren = 2 punten
    3: 4,   // 3 rendieren = 4 punten
    4: 7,   // 4 rendieren = 7 punten
    5: 10,  // 5 rendieren = 10 punten
    6: 15   // 6 rendieren = 15 punten
    },
  teams: [
    { id: 1, name: "De Vliegende Rendieren", gifts: 30, routePoints: 0 },
    { id: 2, name: "Kerstelfen United", gifts: 30, routePoints: 0 },
    { id: 3, name: "Team Sneeuwstorm", gifts: 30, routePoints: 0 }
  ],
  cities: [
    { id: 1, name: "Rovaniemi", price: 15, basePoints: 10, baseIncome: 5, level: 1, owners: [] },
    { id: 2, name: "Noordpool Centrum", price: 25, basePoints: 20, baseIncome: 10, level: 1, owners: [] },
    { id: 3, name: "Dennenbos Vallei", price: 10, basePoints: 8, baseIncome: 4, level: 1, owners: [] },
    { id: 4, name: "IJspegelbaai", price: 20, basePoints: 15, baseIncome: 8, level: 1, owners: [] }
  ]
};

// Laad status uit LocalStorage
let state = JSON.parse(localStorage.getItem('kerstspel_state')) || defaultState;

function saveState() {
  localStorage.setItem('kerstspel_state', JSON.stringify(state));
  render();
}

// Live synchronisatie tussen meerdere geopende tabbladen (bijv. Beamer + Admin)
window.addEventListener('storage', (event) => {
  if (event.key === 'kerstspel_state') {
    state = JSON.parse(event.newValue) || defaultState;
    render();
  }
});

// ==========================================
// 2. BEREKENINGEN
// ==========================================
function getTeamPoints(teamId) {
  const team = state.teams.find(t => t.id === teamId);
  if (!team) return 0;
  
  // Bereken punten van steden (basiswaarde x upgradeniveau)
  const cityPoints = state.cities
    .filter(c => c.owners.includes(teamId))
    .reduce((sum, c) => sum + (c.basePoints * c.level), 0);

  return cityPoints + team.routePoints;
}

// ==========================================
// 3. ACTIES VOOR DE SPELLEIDING
// ==========================================
function adjustGifts(teamId, amount) {
  const team = state.teams.find(t => t.id === teamId);
  if (team) {
    team.gifts = Math.max(0, team.gifts + amount);
    saveState();
  }
}

function awardRoute(length) {
  const select = document.getElementById('routeTeamSelect');
  const teamId = parseInt(select.value);
  const points = state.routePointsMap[length] || 0;
  const team = state.teams.find(t => t.id === teamId);
  
  if (team) {
    team.routePoints += points;
    saveState();
    alert(`✅ ${points} punten toegekend aan ${team.name} voor een traject van ${length} rendieren!`);
  }
}

function processAllIncome() {
  let log = [];
  state.cities.forEach(city => {
    const income = city.baseIncome * city.level;
    city.owners.forEach(ownerId => {
      const team = state.teams.find(t => t.id === ownerId);
      if (team) {
        team.gifts += income;
        log.push(`${team.name} (+${income} cadeautjes via ${city.name})`);
      }
    });
  });

  saveState();
  alert(log.length > 0 ? "🎁 Inkomsten verwerkt!\n\n" + log.join("\n") : "Geen ploegen bezitten steden die inkomsten opleveren.");
}

function assignCity(cityId, teamId) {
  if (!teamId) return;
  teamId = parseInt(teamId);
  const city = state.cities.find(c => c.id === cityId);
  const team = state.teams.find(t => t.id === teamId);

  if (city && team) {
    if (city.owners.includes(teamId)) {
      alert(`${team.name} bezit deze stad al!`);
      return;
    }

    if (confirm(`Wil ${team.name} de stad '${city.name}' aankopen voor ${city.price} cadeautjes?`)) {
      team.gifts = Math.max(0, team.gifts - city.price);
      city.owners.push(teamId);
      saveState();
    }
  }
}

function removeCityOwner(cityId, teamId) {
  const city = state.cities.find(c => c.id === cityId);
  if (city) {
    city.owners = city.owners.filter(id => id !== teamId);
    saveState();
  }
}

function upgradeCity(cityId) {
  const city = state.cities.find(c => c.id === cityId);
  if (city) {
    city.level += 1;
    saveState();
  }
}

function addNewTeam() {
  const name = prompt("Naam van de nieuwe ploeg:");
  if (name) {
    const newId = state.teams.length > 0 ? Math.max(...state.teams.map(t => t.id)) + 1 : 1;
    state.teams.push({ id: newId, name, gifts: 30, routePoints: 0 });
    saveState();
  }
}

function addNewCity() {
  const name = prompt("Naam van de stad:");
  if (!name) return;
  const price = parseInt(prompt("Aankoopprijs (in cadeautjes):", "15")) || 15;
  const basePoints = parseInt(prompt("Puntenwaarde:", "10")) || 10;
  const baseIncome = parseInt(prompt("Productie cadeautjes per ronde:", "5")) || 5;

  const newId = state.cities.length > 0 ? Math.max(...state.cities.map(c => c.id)) + 1 : 1;
  state.cities.push({ id: newId, name, price, basePoints, baseIncome, level: 1, owners: [] });
  saveState();
}

function resetGame() {
  if (confirm("Weet je zeker dat je alle scores en ploegen wil resetten naar de beginstand?")) {
    state = JSON.parse(JSON.stringify(defaultState));
    saveState();
  }
}

// ==========================================
// 4. RENDERING VAN INTERFACE
// ==========================================
function render() {
  renderAdminTeams();
  renderAdminCities();
  renderRouteSelect();
  renderBeamerLeaderboard();
}

function renderAdminTeams() {
  const container = document.getElementById('teamsList');
  if (!container) return;
  container.innerHTML = '';

  state.teams.forEach(team => {
    const totalPoints = getTeamPoints(team.id);
    const ownedCities = state.cities.filter(c => c.owners.includes(team.id));

    container.innerHTML += `
      <div class="bg-slate-900 border border-slate-700 rounded-lg p-3 flex flex-wrap justify-between items-center gap-3">
        <div>
          <span class="font-bold text-lg text-white">${team.name}</span>
          <div class="text-xs text-slate-400">
            Steden in bezit: <span class="text-amber-200">${ownedCities.map(c => c.name).join(', ') || 'Geen'}</span>
            | Routepunten: <span class="text-indigo-300">${team.routePoints}p</span>
          </div>
        </div>

        <div class="flex items-center gap-4">
          <!-- Puntenbadge -->
          <div class="text-center px-3 py-1 bg-amber-500/20 border border-amber-500/50 rounded-lg">
            <span class="text-xs uppercase tracking-wide block text-amber-300 font-bold">Punten</span>
            <span class="text-lg font-black text-amber-400">${totalPoints}</span>
          </div>

          <!-- Cadeautjes teller -->
          <div class="flex items-center gap-1 bg-slate-800 border border-slate-600 px-2 py-1 rounded-lg">
            <span class="text-base mr-1">🎁</span>
            <span class="font-bold text-emerald-400 min-w-[28px] text-center">${team.gifts}</span>
            <div class="flex flex-col gap-0.5 ml-2">
              <div class="flex gap-1">
                <button onclick="adjustGifts(${team.id}, 1)" class="bg-slate-700 hover:bg-emerald-600 px-1.5 py-0.5 text-[10px] rounded font-bold">+1</button>
                <button onclick="adjustGifts(${team.id}, 5)" class="bg-slate-700 hover:bg-emerald-600 px-1.5 py-0.5 text-[10px] rounded font-bold">+5</button>
              </div>
              <div class="flex gap-1">
                <button onclick="adjustGifts(${team.id}, -1)" class="bg-slate-700 hover:bg-rose-600 px-1.5 py-0.5 text-[10px] rounded font-bold">-1</button>
                <button onclick="adjustGifts(${team.id}, -5)" class="bg-slate-700 hover:bg-rose-600 px-1.5 py-0.5 text-[10px] rounded font-bold">-5</button>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;
  });
}

function renderAdminCities() {
  const container = document.getElementById('citiesList');
  if (!container) return;
  container.innerHTML = '';

  state.cities.forEach(city => {
    const ownerNames = city.owners.map(oId => {
      const t = state.teams.find(team => team.id === oId);
      return t ? `
        <span class="inline-flex items-center gap-1 bg-emerald-950 text-emerald-300 border border-emerald-700 text-[11px] px-2 py-0.5 rounded-full">
          ${t.name}
          <button onclick="removeCityOwner(${city.id}, ${t.id})" class="text-rose-400 hover:text-rose-200 font-bold ml-1">×</button>
        </span>
      ` : '';
    }).join(' ');

    container.innerHTML += `
      <div class="bg-slate-900 border border-slate-700 rounded-lg p-3.5 space-y-2">
        <div class="flex justify-between items-start">
          <div>
            <h3 class="font-black text-slate-100 text-base">${city.name}</h3>
            <div class="text-xs text-slate-400 flex gap-3 mt-0.5">
              <span>Prijs: <b class="text-amber-300">${city.price} 🎁</b></span>
              <span>Punten: <b class="text-amber-300">${city.basePoints * city.level}p</b> (${city.basePoints}x${city.level})</span>
              <span>Opbrengst: <b class="text-emerald-300">+${city.baseIncome * city.level} 🎁/ronde</b></span>
            </div>
          </div>
          <div class="flex items-center gap-2">
            <span class="bg-slate-800 text-xs text-slate-300 px-2 py-1 rounded border border-slate-600">Lvl ${city.level}</span>
            <button onclick="upgradeCity(${city.id})" class="bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs px-2.5 py-1 rounded shadow">
              Upgrade ⮝
            </button>
          </div>
        </div>

        <div class="pt-2 border-t border-slate-800 flex flex-wrap items-center gap-1.5">
          <span class="text-xs text-slate-400 font-semibold mr-1">Eigenaars:</span>
          ${ownerNames || '<span class="text-xs text-slate-500 italic">Nog geen eigenaar</span>'}
        </div>

        <div class="pt-1 flex items-center gap-2">
          <select id="assignSelect-${city.id}" class="bg-slate-800 border border-slate-700 text-xs rounded px-2 py-1 text-slate-200 focus:outline-none flex-grow">
            <option value="">Wijs stad toe aan ploeg...</option>
            ${state.teams.map(t => `<option value="${t.id}">${t.name} (-${city.price} 🎁)</option>`).join('')}
          </select>
          <button onclick="assignCity(${city.id}, document.getElementById('assignSelect-${city.id}').value)" class="bg-slate-700 hover:bg-emerald-600 text-white text-xs px-2.5 py-1 rounded font-semibold transition">
            Koop
          </button>
        </div>
      </div>
    `;
  });
}

function renderRouteSelect() {
  const select = document.getElementById('routeTeamSelect');
  if (!select) return;
  select.innerHTML = state.teams.map(t => `<option value="${t.id}">${t.name}</option>`).join('');
}

function renderBeamerLeaderboard() {
  const container = document.getElementById('beamerLeaderboard');
  if (!container) return;
  container.innerHTML = '';

  // Sorteren op meeste punten
  const sortedTeams = [...state.teams].sort((a, b) => getTeamPoints(b.id) - getTeamPoints(a.id));

  sortedTeams.forEach((team, index) => {
    const points = getTeamPoints(team.id);
    const ownedCities = state.cities.filter(c => c.owners.includes(team.id));
    const medal = index === 0 ? '🥇' : index === 1 ? '🥈' : index === 2 ? '🥉' : `#${index + 1}`;

    container.innerHTML += `
      <div class="bg-gradient-to-b from-slate-800 to-slate-900 border-2 ${index === 0 ? 'border-amber-400 ring-2 ring-amber-400/30' : 'border-slate-700'} rounded-2xl p-6 shadow-xl relative overflow-hidden">
        <div class="text-5xl absolute -top-1 -right-1 opacity-20">${medal}</div>
        <div class="flex items-center gap-3 mb-4">
          <span class="text-3xl font-black text-amber-300">${medal}</span>
          <h3 class="text-2xl font-black text-white leading-tight">${team.name}</h3>
        </div>

        <div class="grid grid-cols-2 gap-3 mb-4">
          <div class="bg-slate-800/80 p-3 rounded-xl border border-slate-700 text-center">
            <span class="block text-xs uppercase text-slate-400 font-bold">Totaal Punten</span>
            <span class="text-3xl font-black text-amber-400">${points}</span>
          </div>
          <div class="bg-slate-800/80 p-3 rounded-xl border border-slate-700 text-center">
            <span class="block text-xs uppercase text-slate-400 font-bold">Cadeautjes</span>
            <span class="text-3xl font-black text-emerald-400">🎁 ${team.gifts}</span>
          </div>
        </div>

        <div>
          <span class="text-xs uppercase text-slate-400 font-bold block mb-1">Steden in bezit:</span>
          <div class="flex flex-wrap gap-1.5">
            ${ownedCities.map(c => `
              <span class="bg-emerald-900/60 border border-emerald-600 text-emerald-200 text-xs px-2.5 py-1 rounded-md font-semibold">
                ${c.name} (Lvl ${c.level})
              </span>
            `).join('') || '<span class="text-xs text-slate-500 italic">Nog geen</span>'}
          </div>
        </div>
      </div>
    `;
  });
}

// ==========================================
// 5. WEERGAVE WISSELEN (BEAMER / BEHEER)
// ==========================================
let isBeamerMode = true;
function toggleView() {
  isBeamerMode = !isBeamerMode;
  const beamerView = document.getElementById('beamerView');
  const adminView = document.getElementById('adminView');
  const toggleText = document.getElementById('viewToggleText');

  if (isBeamerMode) {
    beamerView.classList.remove('hidden');
    adminView.classList.add('hidden');
    toggleText.innerText = "Naar Beheerpaneel";
  } else {
    beamerView.classList.add('hidden');
    adminView.classList.remove('hidden');
    toggleText.innerText = "Toon Beamerscherm";
  }
}

// Eerste start
render();