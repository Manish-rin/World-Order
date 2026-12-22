# World Order

A single-player browser strategy prototype. Open **World Order.html** directly in Chrome or use the development server. The self-contained file and hosted game store separate local saves. Use normal browsing mode to keep them between sessions.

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

The build emits a relative-path web bundle in `dist/` and the standalone HTML file. With Chrome installed and Vite running on localhost port 5173, run `npm run test:browser`. Set the URL environment variable to test a different HTTP address or the standalone file. To create a fresh archive run `(cd dist && zip -qr '../World Order.zip' .)` after the build.

The archive is a local test build. It has no ads, CrazyGames SDK, analytics, network dialogue service or online accounts. Platform QA and any required launch integrations are outstanding.

## Real data and modeling limits

The scenario is dated 22 December 2026. Starting population and nominal GDP use the latest nonempty observations returned by the [World Bank](https://data.worldbank.org/) on that date. The profile lists each year. These are observations from different reporting years. Updates do not stream into a running game. Where a series is unavailable the game uses Natural Earth estimates. The Vatican has no GDP in this dataset, so it gets a fictional $100 million gameplay baseline.

Natural Earth 1:50m Admin 0 geometry drives both map projections. Geographical entities and playable governments are separate. Small island states can be easier to select via search. This edition uses a single map convention. It does not model competing claims, and the rendering implies no political recognition. Some capital and administrative seat labels are curated. See [credits](public/credits.txt).

Treasury, growth, relations, defense, oil, contracts and news are game models. All countries begin with the same basic supply scenario scaled by their economy. The map shows illustrative traffic in the Indian Ocean with a specific dispatch marker for the UAE–India tutorial. Other deliveries are tracked in the ledger. The energy layer identifies simulated suppliers. The relations layer uses seeded values, proximity and gameplay history. These are fictional diplomatic scores. Background events affect available supply, oil prices and relations. Foreign governments do not yet simulate full domestic economies.

Diplomacy runs in the browser. A rules-based English interpreter handles crude purchases and revisions, development aid, mutual trade and non-aggression. It cannot conduct unrestricted conversation or negotiate arbitrary treaty clauses. Decisions are validated by the simulation. A chat message alone cannot sign a treaty. Defense currently models funding, readiness and pacts. Wars, elections, international institutions and multiplayer remain future work in [the design](GAME_DESIGN.md).

## Rebuild the geographic snapshot

The following inputs already have processed versions in the repository. To deliberately update the snapshot, download these into a separate directory and run `node scripts/countries.mjs <directory>`. Review observation years, missing values, boundaries and flags before changing the campaign baseline.

- [ne.json](https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_50m_admin_0_countries.geojson)
- [countries.json](https://api.worldbank.org/v2/country?format=json&per_page=400)
- [pop.json](https://api.worldbank.org/v2/country/all/indicator/SP.POP.TOTL?format=json&mrnev=1&per_page=400)
- [gdp.json](https://api.worldbank.org/v2/country/all/indicator/NY.GDP.MKTP.CD?format=json&mrnev=1&per_page=400)

Terrain and ocean rasters are browser encodings of Natural Earth's [cross-blended hypsometric relief](https://www.naturalearthdata.com/downloads/50m-raster-data/50m-cross-blend-hypso/) and [ocean bottom](https://www.naturalearthdata.com/downloads/50m-raster-data/50m-ocean-bottom/). Flag files are the corresponding 4×3 SVGs from flag-icons.
