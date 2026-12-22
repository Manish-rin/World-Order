# World Order

A single-player browser strategy prototype. For natural language diplomacy, use [the local game](http://127.0.0.1:5173/). For offline quick replies, open **World Order.html** directly in Chrome. The self-contained file and hosted game store separate local saves. Use normal browsing mode to keep them between sessions.

## Play the first month

The game opens paused on India. The flag menu starts a fresh campaign with any of the 197 playable governments. To retain your current campaign before switching, use Settings → Save campaign. There is one manual slot alongside the rolling autosave.

1. Open **World report** and check the Control map. For the optional oil challenge, enable the fictional crisis when choosing your nation and open **Daily Briefing → Respond**. Secure the missing fuel before day 19. Compare suppliers by inventory, earliest arrival and price.
2. Try opening the UAE delegation as India. Type “Can you supply one million barrels before day 18?” and try “Could you lower the price?” A draft can be revised or discarded. Signing locks in a deposit of 20% and commits the remaining 80% to automatic payment on delivery.
3. Check **Treaties** for deliveries. Cover the remaining gap by negotiating elsewhere, buying on the spot market or releasing reserves at the expense of readiness. Transport relief softens a shortfall without adding fuel.
4. Press Play and use the speed button to cycle through 1×, 4× and 12×. Space works when keyboard focus is outside controls. Time pauses when the tab is hidden. In the oil challenge, the impact report arrives on day 31.
5. Check the briefing for monthly cabinet decisions. Negotiate trade access and security pacts, provide foreign aid and adjust allocations under Economy. Watch the treasury, stability and output as policies take effect. The sandbox has no fixed end date.

Drag to pan or rotate. Scroll or use the zoom buttons. Search for small states. Click a nation on either map for a country profile. The crosshair returns home. Select the gold emblem for help.

## Build and verify

Use Node 22 and npm. The geographic inputs, fonts and game art are served locally. No API credentials are needed.

```sh
npm ci
npm run dev -- --host 127.0.0.1
npm test
npm run build
```

The build emits a relative-path web bundle in `dist/` and the standalone HTML file. With Chrome installed and Vite running on localhost port 5173, run `npm run test:browser`. Set the URL environment variable to test a different HTTP address or the standalone file. To create a fresh archive run `(cd dist && zip -qr -FS '../World Order.zip' .)` after the build.

The archive is a local test build. It has no ads, CrazyGames SDK, analytics, network dialogue service or online accounts. Platform QA and any required launch integrations are outstanding.

## Real data and modeling limits

The scenario is dated 22 December 2026. Starting population and nominal GDP use the latest nonempty observations returned by the [World Bank](https://data.worldbank.org/) on that date. The profile lists each year. These are observations from different reporting years. Updates do not stream into a running game. Where a series is unavailable the game uses Natural Earth estimates. The Vatican has no GDP in this dataset, so it gets a fictional $100 million gameplay baseline.

Natural Earth 1:50m Admin 0 geometry drives both map projections. Geographical entities and playable governments are separate. Small island states can be easier to select via search. Both projections and hit testing use India’s claimed boundary for Jammu and Kashmir and Ladakh, including PoK, Gilgit-Baltistan, Shaksgam, Siachen and Aksai Chin. The Control layer separately displays administration. This map is illustrative. See the [Survey of India reference](https://surveyofindia.gov.in/pages/political-map-of-india). The build merges the four India-claim features in `data/india-claims.json` extracted from [Natural Earth disputed areas](https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_50m_admin_0_breakaway_disputed_areas.geojson) and subtracts them from the previous shapes in `scripts/india-map.mjs`. Some capital and administrative seat labels are curated. See [credits](public/credits.txt).

Treasury, growth, relations, defense, oil, contracts and news are game models. The optional oil challenge scales the fuel requirement by economy. The map shows illustrative traffic in the Indian Ocean with a specific dispatch marker for the UAE–India tutorial. Other deliveries are tracked in the ledger. The energy layer identifies simulated suppliers. The relations layer shows game estimates updated by campaign history. Background events affect available supply, oil prices and relations. Foreign governments do not yet simulate full domestic economies.

## Starting world · 22 December 2026

Use **Daily Briefing → World report** or **Defense → World**. Open **Forces** for your sources and **Orders** for any other government. New campaigns load a dated snapshot. Older campaigns retain their own history, calculated personnel and original oil scenario. Starting a new campaign replaces only the autosave. The simulation runs offline and does not stream live data.

- **National forces.** All 197 governments have a record in [forces.json](data/forces.json). Personnel primarily come from the [World Factbook archive](https://github.com/factbook/factbook.json), generally from 2025. The game takes midpoints for ranges and flags upper bounds. Definitions vary, especially for mobilized, divided and security forces. The 22 entries with no regular military counted can have police, guards or external protection. The Vatican's 135 guards cannot initiate a war. Libya and Syria use Global Firepower estimates. Switzerland, Sudan and Yemen use the IISS-based [personnel compilation](https://en.wikipedia.org/wiki/List_of_countries_by_number_of_military_and_paramilitary_personnel), also the source of the 87 positive reserve estimates. An unavailable reserve locks call-up. Current equipment inventories and deployment locations are outside the model.
- **Spending.** The archive supplies 166 military expenditure observations with years. For 151 governments with regular personnel and a 2023–25 observation, divide the reported GDP percentage by 0.24 to set the nearest percentage point of the simulated national budget. The other armed governments start at a modeled 10% of that budget. Zero regular personnel starts at zero defense allocation. Historical figures remain visible. The other departments, revenue, readiness, stability and all incremental conflict costs are modeled.
- **War and violence.** Russia and Ukraine start on a ground front dated from the full-scale invasion. The [Iran conflict](https://apnews.com/article/661aee895953eaab69243c6b619f54e3) is represented by two limited fronts with the US and Israel, with lower intensity and no territorial advances. Costs, losses and displacement accumulate from day one. Opening wars receive a negotiation cooldown measured in campaign days.
- **Armed groups.** [UCDP Candidate Events](https://ucdp.uu.se/downloads/#candidate) for October and November 2026 are preliminary. We deduplicate event IDs and aggregate state-based violence by primary government against non-state opponents. Estimated event fatalities of 10–49, 50–299 and 300+ produce game pressure levels 1, 2 and 3. Up to three groups with at least five recorded deaths in their dyad are shown. This yields 22 governments. Additional pressure for Palestine (3) and Lebanon (2) models regional impacts, with UN links in the game. Every 60 days, stability, available funds and war affect recovery. No assumption of a full war between neighboring governments follows from an incident. Armed groups do not control independent AI countries.
- **Treaties.** [World start](src/worldStart.ts) contains 16 selected entries including NATO, EU mutual assistance, active CSTO participants, GCC, Makkah, bilateral agreements and US protection of three freely associated states. Duplicated partners count once. Conditions, geographic scope and ratification are simplified for play. Standing commitments persist for the campaign.
- **Restrictions.** Directional records represent selected country-level measures and the India–Pakistan trade restrictions. Broader bans stop bilateral deals. Sectoral and targeted programs approximate narrower economic effects and do not freeze all commerce. Collective programs are weighted to avoid counting the full penalty once per member. Each national waiver is a game action. The UN DPRK regime adds background pressure. No entity lists, licensing exceptions or full legal coverage are modeled.
- **Territory.** The Control layer shows 11 generalized areas of occupation or separate administration. The Political layer retains the Indian claim line. The Ukraine overlay combines Crimea with a simplified 15 December 2026 [DeepState archive](https://github.com/cyterat/deepstate-map-data) extent. The initial economic and military penalty uses approximately [19% of national area](https://www.russiamatters.org/news/russia-ukraine-war-report-card/russia-ukraine-war-report-card-dec-16-2026). These two Ukrainian regions can be returned by withdrawal, recovery or peace. The other nine overlays are geographic context. Fronts in civil wars and control within Gaza are not mapped. The eight additional game sectors measure subsequent campaign changes. No map establishes sovereignty.

### Rebuild the snapshot

The built data ships locally. To refresh it, review country names, notes, date windows, interpretations and manual sources before replacing the checked-in JSON. Install Python 3, Beautiful Soup 4 and Shapely. Cache the following inputs in a single directory and pass it to each script.

| File | Input |
| --- | --- |
| wo-factbook.tgz | [Factbook JSON repository](https://codeload.github.com/factbook/factbook.json/tar.gz/refs/heads/master) |
| wo-mil.html | [Military and paramilitary personnel table](https://en.wikipedia.org/wiki/List_of_countries_by_number_of_military_and_paramilitary_personnel) |
| wo-oct.csv, wo-nov.csv | UCDP Candidate [October](https://ucdp.uu.se/downloads/candidateged/GEDEvent_v26_0_10.csv) and [November](https://ucdp.uu.se/downloads/candidateged/GEDEvent_v26_0_11.csv) |
| areas.json | [Natural Earth disputed areas](https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_50m_admin_0_breakaway_disputed_areas.geojson) |
| wo-ua.json | [15 December archive](https://raw.githubusercontent.com/cyterat/deepstate-map-data/main/data/deepstatemap_data_20261215.geojson) |

```sh
python3 scripts/starting-data.py /path/to/inputs
python3 scripts/starting-control.py /path/to/inputs
node tests/snapshot.mjs
```

Run the browser test with the development server running. Recheck upstream licenses and attribution before commercial distribution, particularly the compiled reserve figures and archived Ukraine geometry.

## Defense and territorial control

Open **Defense → Forces** to call up reserves, inspect the treasury burden and follow civilian and military losses. **Orders** lets you choose any other playable government. Alternatively, select a country on the **Control** map. Confirming a mobilization, declaration of war, or sanctions pauses the clock for review. Press Play when ready to proceed. The game pauses when another government declares war on you.

- **Forces.** Reported personnel estimates initialize the simulation. Calling up reserves costs 0.1% of GDP immediately and takes seven days. Maintaining them reduces civilian growth and costs 1.6% of GDP per year. Defense funding affects readiness. The front model combines active personnel, output, exhaustion, available cash, home control, distance, allies and concurrent fronts.
- **War.** Advance, hold or withdraw on each front. Advancing consumes more resources. Withdrawal progressively relinquishes occupied territory. Front pressure transfers one sector at 100%. Control can change in both directions. Campaign costs include casualties, displacement, reconstruction, replacement training and political pressure. High exhaustion, instability or severe treasury strain can halt advances. Recovery takes time even after a settlement.
- **Alliances.** Propose mutual defense under Orders or type “Would you enter a defense alliance for two years?” Eligible partners automatically provide defensive support, incurring costs and readiness penalties. The guarantee does not cover offensive wars. Each country can add four new alliances.
- **Sanctions.** Both sides bear costs proportional to trading exposure. Campaign embargoes and war cancel bilateral trade and undelivered oil contracts. The advance is lost, remaining funds are released and bookings do not resume automatically. Each side controls its own restrictions.
- **Settlements.** After seven days either side may seek a peace treaty or armistice. Acceptance depends on losses, territory, national interests and elapsed time. Peace returns occupied sectors between both sides. Armistice preserves control and ongoing occupation costs. Occupiers may voluntarily return territory. The guarantee prevents another war until expiry. Sanctions are separate. Review terms before signing.
- **World.** Inspect international conflicts, agreements, sanctions, occupation and dispatches. Non-player governments conduct staggered security reviews every 21 days and reconsider active fronts weekly. They can mobilize, impose or lift sanctions, initiate wars, support allies, negotiate settlements and demobilize independently. The local language model handles conversation. The simulation validates executable decisions.

Each country has eight game sectors, each of equal strategic weight. They are synthetic regions clipped to the existing map geometry on both projections. Hatching indicates military control without changing the underlying sovereignty map. Regenerate sector sites and approximate land neighbors with `node scripts/sectors.mjs` after updating geography. Opening occupations are tracked separately from sector changes. Forces are abstracted at the national level, with no individual units, municipal boundaries or permanent annexations.

Run `npm run test:defense` with the local game running in Chrome to exercise orders, treaty restrictions, both map projections, reloading and the mobile peace flow. The URL environment variable can point it to the standalone file.


## Local AI diplomacy

Use [the local game](http://127.0.0.1:5173/) to speak to Qwen. Open **Diplomacy**, select a country and check the green **Local AI** indicator. Type a message in your own words. For example, ask Russia which interests a freight project called Banyan would serve. Reopen the campaign and ask what the project was called. Open **Interests & negotiation history** for the delegation's goals, markets, previous outcomes and evidence. **Compare any two countries** shows bilateral scores and recent changes between other governments.

Run the game with `npm run dev -- --host 127.0.0.1`. Two inference configurations are available.

- The accelerated configuration targets Linux x64 and Vulkan. Install with `npm ci --prefix engine --omit=optional --ignore-scripts` and download weights with `ollama pull qwen3:4b`. In another terminal start `npm run ai`. It reads the local Ollama model, listens only on 127.0.0.1 port 5182, allows the local game on ports 5173 and 4173 and unloads weights after three idle minutes. Set OLLAMA_MODELS if the default paths do not apply.
- For the smaller configuration, run Ollama on its default loopback port and install `ollama pull qwen3:1.7b`. With the accelerated server absent, the game checks for this model. Run `npm run test:ai` with the game and local inference online to exercise real dialogue in a separate Chrome profile.

Campaign history stays in browser storage. The local model receives the selected country's dossier, some earlier relevant messages, recent conversation, deal records and public simulation context. Long histories are retrieved selectively. Recall and generated statements can be imperfect. Model output never signs a contract. Only **Sign agreement** can do that. Current executable terms cover oil purchases, trade, non-aggression, development aid, defense alliances, peace and armistices. Other proposals can be discussed. Quick replies use the simulator directly. Static HTML and public hosting run in rules mode without contacting local inference servers.

## Diplomatic snapshot

The 197 governments each have a distinct scenario agenda in `data/priorities.json`. These are game design judgments. The simulator independently schedules approaches, evaluates both sides, records outcomes and adjusts trust. Each government weighs nearby countries, its own export markets, energy interests, security and recent exchanges. The monthly cycle is staggered across days. The language model handles player conversations. Background decisions use simulation rules. Repeated withdrawals reduce room for concessions and can raise the threshold for a pact. Old saves preserve earned changes, messages and signed contracts while migrating away from the original hash scores.

All 19,306 starting pairs have a rule, a rationale and a score out of 100. The score is a shared game variable, with independent national priorities and directional trade exposure. No official Indian trust scale is implied. Starting evidence is a dated snapshot and can become stale.

- For India's 196 counterparts, 191 entries use the [Ministry of External Affairs directory](https://www.mea.gov.in/foreign-relations.htm), with additional Indian government references for five gaps and a specific security update for Pakistan. Most briefs are grouped using wording from their first pages. Selected assessments override those groups. Review the rules and references in `src/relations.ts`.
- Other pairs use selected political and security assessments, shared institutions, [WTO trade agreements](https://rtais.wto.org/UI/PublicAllRTAList.aspx) and [IMF 2025 merchandise exports by partner](https://data.imf.org/en/datasets/IMF.STA:IMTS). Trade exposure bands use each destination's share of reported exports to other playable markets. Trade alone can raise the score by at most four points. Missing reports leave trade exposure unknown.
- 13,957 pairs have a linked reference of some kind, including economic evidence. 32 use explicit scenario assessments. The remaining 5,317 start at 50 and are shown as unassessed. The in-game comparison explains the basis of each rating.

To refresh the indicators, review the current source formats and run the following from the project root with Python 3, pdftotext and curl. Use an empty cache for a fresh collection. Check missing briefs and all manually authored interpretations before publishing an update.

```sh
python3 scripts/briefs.py
python3 scripts/trade.py
curl --compressed -fsSL -H 'Accept: text/csv' 'https://api.imf.org/external/sdmx/2.1/data/IMF.STA,IMTS,1.0.0/.XG_FOB_USD..A?startPeriod=2025&endPeriod=2025&detail=dataonly' -o /tmp/pairs.csv
python3 scripts/evidence.py /tmp
```

## Rebuild the geographic snapshot

The following inputs already have processed versions in the repository. To deliberately update the snapshot, download these into a separate directory and run `node scripts/countries.mjs <directory>`. Review observation years, missing values, boundaries and flags before changing the campaign baseline.

- [ne.json](https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_50m_admin_0_countries.geojson)
- [countries.json](https://api.worldbank.org/v2/country?format=json&per_page=400)
- [pop.json](https://api.worldbank.org/v2/country/all/indicator/SP.POP.TOTL?format=json&mrnev=1&per_page=400)
- [gdp.json](https://api.worldbank.org/v2/country/all/indicator/NY.GDP.MKTP.CD?format=json&mrnev=1&per_page=400)

Terrain and ocean rasters are browser encodings of Natural Earth's [cross-blended hypsometric relief](https://www.naturalearthdata.com/downloads/50m-raster-data/50m-cross-blend-hypso/) and [ocean bottom](https://www.naturalearthdata.com/downloads/50m-raster-data/50m-ocean-bottom/). Flag files are the corresponding 4×3 SVGs from flag-icons.
