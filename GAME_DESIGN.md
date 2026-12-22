# World Order

Single-player geopolitical strategy for the browser · Design proposal 0.1

## What the player controls

Choose a real country and govern it through elections, recessions and changes of leadership. The player sets national priorities, negotiates agreements and directs ministries. Parliamentary votes, regional powers, existing treaties, administrative capacity and available funds determine what can actually happen. Losing an election changes the governing coalition and available policies. The campaign continues.

The world runs in real time. Pause to investigate, write, negotiate or schedule orders. Proposed speeds are 1×, 4× and 12×, with one game day every ten seconds at 1×. A crisis can pause the clock automatically. Closing the game freezes the campaign. Both AI governments and the player operate under the same resource and treaty rules.

## The first playable story — 30 days of energy pressure

This optional tutorial uses a fictional supply disruption. All figures and dialogue below are invented for playtesting. The broader game is an open-ended sandbox.

1. **Day 1.** Playing India, you receive a warning that a delayed shipment will leave a regional fuel shortfall in 18 days. The briefing shows reserves, suppliers, household costs and the uncertainty around the arrival date.
2. **Pause.** Inspect the missing shipment on the globe, then switch to the flat map. Compare suppliers, delivery dates and existing contracts. Your finance ministry can offer targeted transport relief, but the money must come from borrowing or an existing budget.
3. **Negotiate.** Open a conversation with a simulated UAE delegation. You can ask about available supply, make a conditional offer, revise one clause, seek another supplier or walk away.
4. **Decide.** A spot purchase costs more and arrives sooner. A longer contract locks in future spending. Releasing strategic reserves buys time and leaves less protection against a second disruption. Combine measures or let prices rise.
5. **Resume.** A signed contract schedules payments and shipments. Watch the cargo move, pay invoices, and see whether the fuel reaches the affected region in time. Another buyer can claim unreserved supply while you deliberate.
6. **Day 30.** Review shortage days, reserve levels, household costs, public spending, supplier dependence and treaty performance. Select any change to trace its causes. Keep playing with all commitments intact.

For an exporter, the same shock creates a choice between a premium sale, domestic supply and existing customers. The scenario should work from either side of the table.

## Diplomacy in ordinary language

> **Player** — Could you deliver a million barrels before day 18? We can prepay 20% if you guarantee arrival.
>
> **Delegation** — We can guarantee 600,000 by day 15. The rest would arrive on day 24. We can offer both shipments at $80 per barrel.
>
> **Player** — Just the first shipment. Keep the price and prepayment. What happens if you're late?
>
> **Delegation** — We can refund the advance if we miss day 15 and you cancel.

The draft now shows 600,000 barrels, $48 million total, $9.6 million up front and $38.4 million due on delivery, with a day-15 cancellation and refund clause. The second shipment is excluded. The remaining 400,000-barrel gap still needs a decision.

### How conversations become actions

- Distinguish questions, conditional offers, requests for clarification, counteroffers, rejections and drafts. A question about cancellation never cancels an agreement.
- Keep a visible draft next to the conversation. Show additions, deletions, quantities, units, dates and currency. Ask when a phrase such as “cut it by ten” has multiple meanings.
- Use a language model for flexible phrasing and interpretation. Give it only information the speaker can know. The simulation checks feasibility, compares alternatives and decides the response. It records the reasons for the decision, including any reasons the delegation keeps private.
- Evaluate supply, domestic needs, alternative buyers, transport time, legal authority, credibility and existing commitments. A close ally can refuse. A rival can offer an attractive price.
- Require explicit confirmation of the exact terms by both sides. Recheck available stock, funds and deadlines when signing. Apply any required ratification before the deal takes effect.
- Keep the conversation and an agreement ledger across saves. Remember deliveries, breaches, renegotiations and compensation separately. A missed payment can affect credit terms even when security cooperation remains strong.
- Offer editable deal forms alongside chat. If the language service is unavailable, preserve the draft and allow all supported deals through the forms. Avoid model calls for routine background simulation. Measure cost per session before release and keep service credentials off the game client.

## One world, two views

| 2D map | 3D globe |
| --- | --- |
| Compare countries, read dense labels, inspect regions and overlay economic indicators. | Rotate around Earth, follow long-distance routes, and inspect ports, shipping corridors and geography. |

Both views share country and region identifiers, selection, time, active layers, open negotiations and alerts. Switching views keeps the selected location in focus. Use searchable entries and selectable markers for small states and islands. Compute route length from the underlying path, independent of projection. Ships follow navigable routes through ports and straits.

Start with political boundaries, trade flows, energy supply, diplomatic commitments and public sentiment. Show disputed areas with distinct markings and separate administration, claims and recognition. Explain the map convention in the legend.

## Starting world and evidence

Each new campaign uses the latest reviewed data release. Store source, observation period, publication or retrieval date, units, coverage and reuse terms with every imported series. Mark observed figures, estimates, model assumptions and simulated outcomes distinctly. Missing values stay unknown unless an explicit estimation method is documented. Never treat an absent trade report as zero trade.

| Subject | Proposed source and treatment |
| --- | --- |
| Population, GDP and inflation | Query the [World Bank Indicators API](https://datahelpdesk.worldbank.org/knowledgebase/articles/898581-api-basic-call-structures) for the latest available values and history. Display each observation year because [reporting lags vary](https://datahelpdesk.worldbank.org/knowledgebase/articles/114938-do-you-have-more-recent-data-than-i-currently-find). Review each series for redistribution rights. |
| Geography | Use [Natural Earth boundaries and disputed areas](https://www.naturalearthdata.com/about/disputed-boundaries-policy/) as a base. Review changes against dated sources before releasing a scenario. Map polygons and playable governments have separate identifiers. |
| Bilateral trade | Evaluate CEPII BACI for historical product flows and verify rights for the selected release. Respect the [UN Comtrade usage agreement](https://comtrade.un.org/en/license-agreement) when considering any direct data imports. Annual trade is a baseline for modeling, never a live shipping manifest. |
| Institutions and commitments | Record treaty parties, ratification, entry into force, exceptions and expiry from official texts and membership registers. Review changes by hand before release. |
| Trust, risk and intentions | Derive game estimates from documented commitments, dependence, recent events and simulated behavior. Show the main contributing factors and uncertainty. Never present a hidden preference score as a verified fact about a government. |

Freeze the starting release, simulation version and random seed for each save. Later real-world developments enter new campaigns through reviewed updates. News in an active game describes its own timeline and is labeled as simulation.

## How the world responds

- **Daily** — Move shipments, settle invoices, consume stocks, process deadlines and resolve urgent decisions. Inventory and money must reconcile across both parties. Record losses, production and consumption explicitly.
- **Weekly** — Governments compare options, initiate talks with each other, reassess risks and review policy. Keep trust, economic dependence, perceived threats and treaty obligations directional and distinct.
- **Monthly** — Update prices, employment, output, public finances and political support. Distinguish a one-off price jump from sustained inflation. Show a breakdown of causes and delayed effects.
- **Over years** — Infrastructure, education, migration, industrial capacity, technology, climate and demographics change the choices available. Elections and leadership changes can alter priorities while treaties and debts carry forward.

## Build order and tests

1. **World and time.** Load a dated real-country dataset, select a nation, switch projections, run, pause, save and reload. Check small states, disputed areas and routes crossing the date line. Pause must freeze all deadlines.
2. **First complete campaign loop.** Connect energy, trade, treasury, domestic relief, supplier AI and natural-language talks. Demonstrate the 30-day scenario with and without an agreement. Verify that the example deal charges the advance once, reserves stock once and handles lateness correctly. Test ambiguous phrasing, revisions, expired offers and service outages.
3. **National politics and global institutions.** Add cabinets, legislative votes, elections, central banks, investment, migration, alliances, sanctions, multilateral votes and mediation. Ministers can handle routine decisions within player-set limits.
4. **Wider world.** Expand production chains, research, development, climate, public health, culture, strategic defence, intelligence uncertainty, conflict, displacement, peace settlements and reconstruction. Extend negotiation vocabulary with each working system.
5. **Browser release.** Profile a full simulated year on modest hardware, test readable interfaces at CrazyGames embed sizes, verify source credits and data permissions, and test saves and interruptions against [CrazyGames requirements](https://docs.crazygames.com/requirements/intro/). Multiplayer is outside the first release.

The first playtest succeeds if a player can explain why a deal was refused, which concession changed the outcome, who paid for it, and what problem remains after delivery.
