# Replacing bkpraha.cz/vysledky – plan

## What the page is today

The page is hand-edited in Webnode. It has one block per section, and each event inside a block is three paragraphs:

> Vítězem turnaje hraného 15. 9. 2026 je pár · 🏆 **Anna VĚRTELÁŘOVÁ** - **Milada FIŠEROVÁ** · [Výsledky](…)

| Section | Where the data lives now | Already in our DB |
| --- | --- | --- |
| Pražská bridžová liga | TC export in `/prezentace/2026/…` (team event, winner = team name) | no |
| Skupinovka A/B per cycle, "Soutěž začíná 30. 11." | our tournaments (`tournaments`) + club calendar | yes |
| TOP / IMP přebor: last round winner + overall standings widget | TC exports + Google Sheet CSV | yes (`prebor_*`) |
| Malé švýcaráky (memoriály) | TC export in `/prezentace/…` | no |
| Bavlnka by month + standings widget | TC on bridge.zdenektomis.eu, sometimes Giborg | yes (`bavlnka_*`) |
| Panonia, Velké ceny (Ústí, Znojmo …), Letní turnaje | Giborg 6f.sk, other clubs, mostly behind 1url.cz | no |
| Archiv 2022/23–2025/26 | separate Webnode pages with the same structure | no |

The homepage repeats the same facts as news blocks, for example "Ve 2. kole Topového přeboru … zvítězil pár …".

Two findings matter for the plan:

- **Webnode accepts HTML blocks with `<style>`/`<script>`.** The current ranking widgets are built this way, and our API already sends `Access-Control-Allow-Origin: *`. Embedding is therefore possible.
- **Bavlnka discovery reads bkpraha.cz/vysledky.** Once that page stops listing tournaments, discovery stops. It has to move to the new source before the switch.

## Status

- **Decided:** no iframe; bkpraha.cz/vysledky will only link to vysledky.bkpraha.cz/vysledky.
  The `/embed/*` parts below are dropped.
- **Done:** step 1 (Bavlnka discovery), step 2 (backend, `api/results.php`), step 4 (public page,
  now the home page `/`) and step 6 (admin tab Výsledky, without the inbox of new TC folders).
- **Done too:** step 3, the import (`api/results_import.php`).
- **Left:** the inbox of new TC folders, the switch on bkpraha.cz.

## Target

`vysledky.bkpraha.cz/vysledky` (and `/vysledky/2025-26` … for archives) shows the whole season. It is generated from the data we already have, plus one new kind of record for everything else. bkpraha.cz/vysledky shows it embedded. After each event the only manual step is pasting the results URL into the admin. The winner, date and links fill themselves in.

## Design

### Data

- **`results_sections`**: one row per section:
  - `season`, `parent` (for h1/h2 nesting), `title` and `order`
  - `kind`, which sets where the section's entries come from:
    - `skupinovka`: a list of tournaments, showing the leader after the last round, or the start date from the calendar
    - `prebor`: one competition, showing the last-round winner and the embedded standings
    - `bavlnka`: entries grouped by month, plus the standings
    - `events`: generic entries
- **`results_events`**: generic entries:
  - `section_id`, `date`, `title` (optional, e.g. "Hlavní párový turnaj – 1. část") and `url` (resolved, no 1url)
  - `format` (tc / giborg / link), the winner (`winner_kind` pair|team) and `winner_players` (JSON)
  - `winner_override` (free text) and `status`
- **Winner extraction:** reuse `bavlnkaFetchResults`; Place 1 gives the players or the TC team `_name`. Tied first places list every pair. For a link we can't parse, the winner is typed in.
- **Season:** derived from the date (September–August). The admin chooses which season is "current".

### Page

- **New public route `/vysledky` in this app.** The sections render in order and the styling mimics the Webnode look: green `#1A881A` and surnames in capitals.
- **Embed variant `/embed/vysledky`.** No header or footer, a transparent background, and a small script that posts its height to the parent page for auto-resize.
- **On Webnode,** Ondra replaces the content of `/vysledky/` with one HTML block: an iframe plus the 10-line resize listener. The URL bkpraha.cz/vysledky stays.
- **Optional second embed `/embed/novinky`.** These are "latest results" cards for the homepage: the last winner of each running competition, built from the same data.
- **The ranking CSV widgets become unnecessary**, because the standings are part of the embedded page. The CSV endpoints stay for anyone still using them.

### Admin ("Výsledky" tab)

- **Season picker, then sections.** Sections can be added, renamed and reordered (up/down links), and the next season can be started by copying this season's structure.
- **Add an event.** You choose a section, paste a URL and optionally a date. It fetches straight away and shows the parsed winner, which can be overridden.
- **Inbox.** New TC folders found on disk under `/prezentace/<year>/` (the API runs on the same docroot), and Bavlnka folders on bridge.zdenektomis.eu if a listing is possible, appear as "nezařazené". Assigning one to a section takes one click.
- **Skupinovka, přebor and Bavlnka sections** need nothing per event; they read their own tables.

### Import of what exists

- **One-off import of the current page and archives 2022/23–2025/26.** It generalises `bavlnkaParseListing` to every h1/h2 section and reads the paragraphs: date, 🏆 winner and link. It resolves 1url.cz and creates sections and events. The 2022/23 links to old Webnode subpages (`/pt-2022-09-14/`) stay as plain links.
- **Check the import** against the pages by eye, season by season. The admin can fix leftovers.

## Steps

1. **Bavlnka discovery off bkpraha.cz.** Bavlnka tournaments get added the same way as any event (inbox / URL in admin), and the scraper is kept only for the import. This step is needed before the switch.
2. **Backend:** the tables, the winner extraction for TC pairs and teams and for Giborg, the section/event CRUD, and `GET /api/results/{season}` with everything the page needs in one response. Tests use saved pages from all three formats.
3. **Import script** for the current page and the 4 archive pages, then review.
4. **Public page** `/vysledky` and `/vysledky/{season}`, and the archive list.
5. **Embed:** `/embed/vysledky` with auto-height, tested inside a local HTML page that mimics Webnode, then handed to Ondra as a snippet.
6. **Admin "Výsledky"** with the inbox.
7. **Switch:** Ondra swaps the Webnode content and archive pages for the embed and removes the CSV widgets. Afterwards, check the page on a phone.
8. *(optional)* Homepage `/embed/novinky`, and "Soutěž začíná …" generated from the club calendar (the first `A1`/`B1` event after the previous cycle).

Steps 1–4 can ship without touching bkpraha.cz. The page just lives at vysledky.bkpraha.cz/vysledky until the switch.

## Open questions

- **Embed or link.** An iframe keeps the bkpraha.cz URL and look. A plain menu link to vysledky.bkpraha.cz/vysledky is less work and nothing breaks if Webnode changes. Recommendation: iframe, because people and the homepage already link to /vysledky/.
- **Who adds events.** If it's only you, the admin can stay minimal. If Ondra or Kevin add Velké ceny, the add form and inbox need to be foolproof.
- **External events** (Velké ceny in other cities, Panonia). Keep them on the page? They make up most of the 1url links and can't be auto-discovered, so they will always need a pasted URL.
- **Homepage news.** Replace it with `/embed/novinky` too, or keep it hand-written as editorial content.

# Our own presentation of Tournament Calculator results

## Goal

The league, TOP and IMP přebor rounds, Bavlnka and the small swiss tournaments are scored in
Tournament Calculator (TC). Today the results page only takes the winner from them and links to
TC's own presentation. Instead, show the full results in this app, in the same look as the
skupinovky: standings, rounds, a pair's or team's scorecard, and every board with the deal
viewer and double dummy. TC's page stays available as a link.

## Decision: read TC's files live, do not import them

The database keeps only the URL of each export, as it does now (`results_events.url`,
`prebor_rounds.url`, `bavlnka_tournaments.results_url`). The page downloads TC's files when it
opens.

- TC uploads the files again after every correction and every few minutes during play. An
  import would have to be re-run each time, and the league lasts all season.
- Nothing can go stale, and there is no migration.
- The cost is that we depend on TC's undocumented format. Saved exports as test fixtures catch
  a change in a new TC version.

## What a TC export contains

A folder of gzipped JSON files. TC's `main.js` always asks for `<name>.json.gz`.

| File | Content |
| --- | --- |
| `settings.json.gz` | name, `TournamentType` (0 pairs, 2 teams), boards, rounds, `LiveResults`, `LastPlayedRound`, `DataVersion` |
| `results.json.gz` | overall standings (`Results[]`: `Place`, `Participant`, `Result._pointsDecimal`) |
| `o{session}-{round}.json.gz` | one round's results (in the league: matches and segments) |
| `h{participant}.json.gz` | one pair's or team's history: rounds, opponents, scores on every board |
| `p{board}.json.gz` | one board: PBN with `[Ability]`/`[Minimax]`, all scores, averages |
| `s{table}-{session}-{round}-{segment}.json.gz` | one league table's segment, board by board |
| `butler{n}-….json.gz`, `vp.json.gz` | league butler rankings and the VP table |

The format comes from .NET serialization: numbers arrive as `_pointsDecimal` or as
`BigInteger` with `_sign`, dates as `/Date(ms+0200)/`, and a person's `_pid.__type` tells
registered players from guests. `bavlnkaParseTournamentCalculator` in `api/bavlnka.php`
already reads `results.json`.

## Design

- **Loader** `frontend/src/tc/`: `fetchTc(base, file)` downloads the file and unpacks it with
  `DecompressionStream('gzip')`, then removes the BOM. Mappers turn each file into our own
  types (`TcStandings`, `TcRound`, `TcHistory`, `TcBoard`). Views never see TC's raw fields.
- **Access.** Exports on `vysledky.bkpraha.cz/prezentace` are on the same site. Bavlnka on
  `bridge.zdenektomis.eu` sends no CORS header. Add `Access-Control-Allow-Origin: *` there with
  `.htaccess`. A proxy `/api/tc?url=`, limited to those two hosts, is the fallback if that
  doesn't work.
- **Routes** go by our record, not by the TC path: `/turnaj/{eventId}` for events,
  `/prebor/{slug}/kolo/{n}`, and `/bavlnka/{date}`. Subpages: `…/kolo/{r}`, `…/par/{n}`,
  `…/rozdani/{b}`, and for teams `…/zapas/{table}`. The API returns the export URL with the
  record. Links in `ResultsEventRow`, the přebor ranking and the Bavlnka ranking point here.
  TC's page stays as a "Původní výsledky" link.
- **Reuse:** `BoardPartial`, `BoardCardsPartial`, `DoubleDummyPartial`, `MinimaxPartial`,
  `BoardPlay` (bridge-play) and `BoardStepper`. The PBN parsing comes from `model/PBN.ts`.
  Boards without `[Ability]` get double dummy from `bridge-dds-wasm`, as in the editor, but
  only in the viewer and without saving anything.
- **Live.** When `LiveResults` is set, reload every `RefreshEverySeconds` and only when
  `DataVersion` changes. A round that is still being played gets the "probíhá" label used
  elsewhere.

## Steps

1. **Fixtures and loader.** Save one complete export of each kind into
   `frontend/tests/fixtures/tc/`: Bavlnka (pairs, %), TOP (pairs, %), IMP (swiss, IMP → VP)
   and the league (teams). Then write the loader, the mappers and their tests. Add the CORS
   header on `bridge.zdenektomis.eu`.
2. **Pairs: standings and a pair's page.** Standings come from `results.json` and a pair's
   page from `h{n}.json`: each board with the opponents, contract, lead, score and %, with
   round totals. This covers Bavlnka and TOP.
3. **Boards.** `p{b}.json`: the deal, double dummy and all scores with % or IMP. Use the
   stepper between boards.
4. **Swiss (IMP přebor).** Round results from `o{s}-{r}.json`: who played whom, IMP and VP,
   and the order after each round. The pair page shows the VP per round.
5. **Links from our pages.** Results page, přebor ranking, Bavlnka ranking, and the "live
   results" link of a running přebor round. Add the route meta and both languages.
6. **Teams (league).** Standings, round matches (`o`), a match's segments board by board
   (`s`), and a team's history (`h`). Butler rankings are optional.
7. **Check against TC's own page** for one event of each kind, on a phone too.

Steps 1–5 cover Bavlnka, TOP and IMP. Step 6 is about as much work again.

## Open questions

- **Older exports.** Some old Bavlnkas have only `results.json` (no `.gz`, and maybe no `h` or
  `p` files). Show the standings only, or link straight to TC?
- **Giborg results** have no boards. They keep the link to their own page.
- **Settings we follow.** TC has dozens of display settings (`ShowLeads`,
  `ShowContractsNotTricks`, `ShowClubs` …). Pick a fixed look, or follow the few that change
  what the page means?
