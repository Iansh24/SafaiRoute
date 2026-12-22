# SafaiRoute: Dynamic Municipal Waste Collection and Route Management (PS54)
Everyone (and everyone's AI tool) reads this whole file before writing code.

# 1. The project
## Problem
Collection trucks usually follow fixed routes, but waste generation changes with area, day, festivals and rain. Some bins overflow, others are visited half empty, diesel is wasted, and officers cannot easily check whether work and weights are genuine.

## Our solution
A web dashboard for a ward control room officer. It estimates how full each bin is, picks which bins need collection today, divides them among trucks without crossing capacity, draws real road routes, and re-plans when something changes mid-shift.

## Core USP
No sensor hardware (fill is estimated) and live re-routing of the whole fleet. Everything else supports this.

## What is real and what is simulated
- Real: map, road distances (OSRM), routing algorithm, rain data (Open-Meteo).
- Simulated: bins, fill levels, trucks, weighbridge weights, truck movement.
- Say "rule-based estimate", not "trained AI". Label savings "Estimated (simulation)".

# 2. User journey (the demo)
1. Officer opens Dashboard: map shows bins (grey), trucks, dump yards.
2. Sees the fixed route and its total km.
3. Clicks **Optimize**: fill is estimated, bins turn green/yellow/red, each truck gets a coloured route.
4. Trucks start moving; visited bins get a tick.
5. Clicks **Trigger Overflow** or **Truck Full**: remaining routes change on the map.
6. Opens Reports: km, rupees, CO2 comparison and weight mismatch flags.

# 3. Words we use
- Fill %: how full a bin is (0-100).
- Demand: kg in a bin = capacityKg x fillPct / 100.
- Stop: one bin or dump yard visit.
- Trip: stops between two dump yard visits.
- Plan: routes of all trucks.
- CVRP: Capacitated Vehicle Routing Problem (many vehicles, limited capacity).

# 4. Folder structure and ownership
```
client/src/
  api/                  shared: one function per API
  pages/                shared: Dashboard, Manage, Reports
  features/routing/     P1: RoutePanel.jsx
  features/map/         P2: MapView.jsx, Controls.jsx, TruckMarker.jsx, Legend.jsx, EventLog.jsx
  features/insights/    P3: SavingsCards.jsx, AuditTable.jsx
  features/manage/      P3: BinForm.jsx, TruckForm.jsx
server/src/
  index.js, models/, routes/, utils/distance.js    shared
  services/routing/     P1
  services/simulation/  P2
  services/prediction/  P3
  services/analytics/   P3
  seed/                 P3
docs/
```
"Shared" files are written in the base commit and then frozen. Need a change? Tell the lead, who makes it on main, and everyone pulls.

The base commit creates every file above as a stub, registers every API with mock data, and puts `haversineKm` and `roadKm` in utils so P1 and P3 measure distance the same way.

# 5. Data models
**Bin**: name, area, type (market|hospital|residential|commercial), lat, lng, capacityKg (e.g. 500), fillPct (0-100), lastCollectedAt (date)
**Truck**: name, capacityKg (e.g. 3000), loadKg, lat, lng, status (idle|active|full), kmPerLitre (e.g. 4)
**DumpYard**: name, lat, lng
**RoutePlan**: createdAt, type (fixed|optimized), totalKm, unservedBinIds[], routes[]
- route: truckId, distanceKm, geometry ([[lat,lng]]), stops[]
- stop: kind (bin|dump), refId, lat, lng, loadKg (load after this stop), done (boolean)

Every model has `_id`. Units: kg, km, rupees. Coordinates are stored as lat, lng.

# 6. APIs
Errors always return `{ "error": "message" }` with a 4xx or 5xx code.
| Method and path | Body | Returns | Owner |
|---|---|---|---|
| CRUD /api/bins, /api/trucks, /api/dumps | model | model | base, then P3 |
| POST /api/predict | none | Bin[] | P3 |
| POST /api/routes/optimize | none | RoutePlan | P1 |
| POST /api/routes/reoptimize | planId, event (overflow|truckFull), binId or truckId | RoutePlan | P1 |
| GET /api/routes/latest?type= | none | RoutePlan | P1 |
| POST /api/sim/tick | planId | {trucks, plan} | P2 |
| POST /api/sim/reset | none | {ok} | P2 |
| GET /api/reports/savings | none | {fixedKm, optimizedKm, litres, rupees, co2Kg} | P3 |
| GET /api/reports/audit | none | [{truckId, expectedKg, actualKg, diffPct, flagged}] | P3 |

Dashboard holds `bins`, `trucks`, `dumps`, `plan` and passes them as props, with `onPlanChange(plan)` and `onRefresh()`.

# 7. Person 1 (lead): routing engine
Branch `p1-routing`. Build in this order.

**1. Distance matrix.** Input: list of points. Output: km between every pair. Use OSRM `/table`; if it fails use haversine x 1.3. Cache it. Note OSRM wants lng,lat.
Done when: 45 points return a matrix, even offline.

**2. Bin selection.** Take bins with fillPct >= 60, hospitals >= 40. Sort: hospital, market, others; then higher fill first.
Done when: the list is correct for seed data.

**3. Capacity-aware assignment.** For each bin in priority order, insert it where it adds the least km among all trucks. If a trip would cross capacity, add the nearest dump yard and start a new trip. Limit each truck to 2 trips; leftovers go to unservedBinIds.
Done when: no trip exceeds capacity.

**4. 2-opt.** Within each trip, reverse segments while distance reduces. Never move stops across a dump visit.
Done when: km is equal or lower than before.

**5. Road geometry.** Call OSRM `/route` per truck, convert to [lat,lng], save the plan.

**6. Re-optimise.** Keep done stops unchanged. Start each truck from its current position and load. Overflow: set that bin to 100 and top priority. Truck full: send it to dump first and allow others to take its bins.
Done when: only remaining stops change.

**7. RoutePanel.** Per truck: stop order, km, load bar. Show unserved bins.

# 8. Person 2: live map and simulation
Branch `p2-map`. Use the mock plan until P1 is merged.

**1. Route map.** One colour per truck polyline. Bins: green < 50, yellow 50-79, red 80+. Separate icons for truck and dump yard.
**2. Optimize button.** Call predict, then optimize, then update the plan. Show loading and errors.
**3. Animation.** Move each truck along geometry with setInterval. At a stop call tick; server marks done, updates load, and empties the bin.
Done when: trucks move and bins get ticked.
**4. Chaos buttons.** Trigger Overflow (pick a bin) and Truck Full (pick a truck), then call reoptimize. Trucks continue from where they are.
**5. Popups and legend.** Bin name, type, fill; truck load and status.
**6. Controls.** Pause, resume, reset, event log with time.
**7. Compare toggle.** Show fixed or optimized route.

# 9. Person 3: prediction and insights
Branch `p3-insights`.

**1. Fill estimate.** fill = min(100, days since pickup x baseRate[type] x dayFactor x festivalFactor x rainFactor).
Starting assumptions (keep in one config file): baseRate market 55, commercial 40, hospital 35, residential 30; weekend market 1.2; festival 1.3; heavy rain 1.1.
Festivals in a JSON file; rain from Open-Meteo, factor 1 if it fails.
Done when: every bin gets a value and a market fills faster than a home area.
**2. Fixed baseline.** Each truck always visits its own bins in a set order, same capacity and dump rules. Save as type "fixed". Make it sensible, not deliberately bad.
**3. Savings.** litres = (fixedKm - optimizedKm) / kmPerLitre; rupees = litres x configurable diesel price; co2Kg = litres x 2.68. Negative values are shown honestly. Also show missed bins.
**4. Weight audit.** expected = sum of collected demand; actual = simulated value. Flag if difference > 15%. It means "check this", not proven fraud.
**5. Reports page and Manage forms** with validation.
**6. Only if time:** login, driver view, PDF export.

# 10. Git workflow
1. `git checkout -b <your branch>` once.
2. Commit after each working feature.
3. Daily: `git pull origin main`.
4. Push and open a PR; lead reviews and merges.
5. Suggested merge order: P3 estimate, P1 routing, P2 map, then the rest.
6. No new packages or contract changes without telling everyone. Never commit .env.

# 11. Prompt for your AI tool
"Read docs/TEAM_CONTEXT.md fully. I am Person N. Build my features one at a time in the listed order. Edit only my folders, keep the data models and API shapes exactly, explain what you changed, and stop after each feature so I can test."

# 12. Notes
Dump yards: Deonar 19.0558,72.9272; Kanjurmarg 19.1243,72.9482 (verify on map). Do not use Mulund, it is closed. The public OSRM server is rate limited, so cache results.

