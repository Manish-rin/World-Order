# World Order

A single-player browser strategy prototype. For natural language diplomacy, use [the local game](http://127.0.0.1:5173/). For offline quick replies, open **World Order.html** directly in Chrome. The self-contained file and hosted game store separate local saves. Use normal browsing mode to keep them between sessions.

## Play the first month

The game opens paused on India. The flag menu starts a fresh campaign with any of the 197 playable governments. To retain your current campaign before switching, use Settings → Save campaign. There is one manual slot alongside the rolling autosave.

1. Check **Daily Briefing → Respond**. Secure the missing fuel before day 19. Compare suppliers by inventory, earliest arrival and price.
2. Try opening the UAE delegation as India. Type “Can you supply one million barrels before day 18?” and try “Could you lower the price?” A draft can be revised or discarded. Signing locks in a deposit of 20% and commits the remaining 80% to automatic payment on delivery.
3. Check **Treaties** for deliveries. Cover the remaining gap by negotiating elsewhere, buying on the spot market or releasing reserves at the expense of readiness. Transport relief softens a shortfall without adding fuel.
4. Press Play and use the speed button to cycle through 1×, 4× and 12×. Space works when keyboard focus is outside controls. Time pauses when the tab is hidden. The impact report arrives on day 31.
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

Natural Earth 1:50m Admin 0 geometry drives both map projections. Geographical entities and playable governments are separate. Small island states can be easier to select via search. Both projections and hit testing use India’s claimed boundary for Jammu and Kashmir and Ladakh, including PoK, Gilgit-Baltistan, Shaksgam, Siachen and Aksai Chin. This simplified map describes claims rather than administrative control. It is not an official survey. See the [Survey of India reference](https://surveyofindia.gov.in/pages/political-map-of-india). The build merges the four India-claim features in `data/india-claims.json` extracted from [Natural Earth disputed areas](https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_50m_admin_0_breakaway_disputed_areas.geojson) and subtracts them from the previous shapes in `scripts/india-map.mjs`. Some capital and administrative seat labels are curated. See [credits](public/credits.txt).

Treasury, growth, relations, defense, oil, contracts and news are game models. All countries begin with the same basic supply scenario scaled by their economy. The map shows illustrative traffic in the Indian Ocean with a specific dispatch marker for the UAE–India tutorial. Other deliveries are tracked in the ledger. The energy layer identifies simulated suppliers. The relations layer shows game estimates updated by campaign history. Background events affect available supply, oil prices and relations. Foreign governments do not yet simulate full domestic economies.

## Defense and territorial control

Open **Defense → Forces** to call up reserves, inspect the treasury burden and follow civilian and military losses. **Orders** lets you choose any other playable government. Alternatively, select a country on the **Control** map. Confirming a mobilization, declaration of war, or sanctions pauses the clock for review. Press Play when ready to proceed. The game pauses when another government declares war on you.

- **Forces.** Personnel are calculated from population, economic capacity and the country's scenario priorities. These are modeled estimates. Calling up reserves costs 0.1% of GDP immediately and takes seven days. Maintaining them reduces civilian growth and costs 1.6% of GDP per year. Defense funding affects readiness. The front model combines active personnel, output, exhaustion, available cash, home control, distance, allies and concurrent fronts.
- **War.** Advance, hold or withdraw on each front. Advancing consumes more resources. Withdrawal progressively relinquishes occupied territory. Front pressure transfers one sector at 100%. Control can change in both directions. Campaign costs include casualties, displacement, reconstruction, replacement training and political pressure. High exhaustion, instability or severe treasury strain can halt advances. Recovery takes time even after a settlement.
- **Alliances.** Propose mutual defense under Orders or type “Would you enter a defense alliance for two years?” Eligible partners automatically provide defensive support, incurring costs and readiness penalties. The guarantee does not cover offensive wars. There is a four-alliance limit per country.
- **Sanctions.** Both sides bear costs proportional to trading exposure. Sanctions and war cancel bilateral trade and undelivered oil contracts. The advance is lost, remaining funds are released and bookings do not resume automatically. Each side controls its own restrictions.
- **Settlements.** After seven days either side may seek a peace treaty or armistice. Acceptance depends on losses, territory, national interests and elapsed time. Peace returns occupied sectors between both sides. Armistice preserves control and ongoing occupation costs. Occupiers may voluntarily return territory. The guarantee prevents another war until expiry. Sanctions are separate. Review terms before signing.
- **World.** Inspect international conflicts, agreements, sanctions, occupation and dispatches. Non-player governments conduct staggered security reviews every 21 days and reconsider active fronts weekly. They can mobilize, impose or lift sanctions, initiate wars, support allies, negotiate settlements and demobilize independently. The local language model handles conversation. The simulation validates executable decisions.

Each country has eight game sectors, each of equal strategic weight. They are synthetic regions clipped to the existing map geometry on both projections. Hatching indicates military control without changing the underlying sovereignty map. Regenerate sector sites and approximate land neighbors with `node scripts/sectors.mjs` after updating geography. A new campaign begins with home control and an empty security ledger, including where real-world conflicts and alliances already exist. This is a simulated alternative timeline. Forces are abstracted at the national level, with no individual units, municipal boundaries or permanent annexations.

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
