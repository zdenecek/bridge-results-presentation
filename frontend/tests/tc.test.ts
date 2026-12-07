import { readdirSync, readFileSync } from "fs";
import { join } from "path";
import { gunzipSync } from "zlib";
import { describe, expect, it } from "vitest";
import { nsScore } from "@/model/Scoring";
import { fetchTc, tcBase, tcExport, TcFileMissing } from "@/tc/fetchTc";
import { mapBoard, mapButler, mapHistory, mapRound, mapSegment, mapSettings, mapSitting, mapStandings, mapVpTable, tcBoardCount, tcDate } from "@/tc/mapTc";
import { standingsByRound, tcCurrentRound, tcDatum, tcNextSitting } from "@/tc/progress";
import { tcInitialsName, tcSurnames } from "@/tc/names";
import { jackGame, jackName, jackSystems, tcPbn } from "@/tc/jack";
import { splitRobots } from "@/tc/robots";
import { parseJackPbn } from "@/parse/JackPbnParser";

const FIXTURES = join(__dirname, "fixtures", "tc");
const EXPORTS = ["bavlnka-1013", "top-02", "imp-02", "liga"];

const raw = (event: string, name: string): unknown =>
    JSON.parse(gunzipSync(readFileSync(join(FIXTURES, event, `${name}.json.gz`))).toString("utf-8").replace(/^\uFEFF/, ""));

const files = (event: string, prefix: string): string[] =>
    readdirSync(join(FIXTURES, event))
        .filter((f) => new RegExp(`^${prefix}\\d+\\.json\\.gz$`).test(f))
        .map((f) => f.replace(".json.gz", ""));

describe("TC settings", () => {
    it("tells pairs in %, the IMP swiss and teams apart", () => {
        const kinds = EXPORTS.map((e) => {
            const s = mapSettings(raw(e, "settings"));
            return [s.kind, s.scoring, s.hasRoundResults];
        });
        expect(kinds).toEqual([
            ["pairs", "mp", false],
            ["pairs", "mp", false],
            ["pairs", "imp", true],
            ["teams", "imp", true],
        ]);
    });

    it("reads name, boards and participants", () => {
        const s = mapSettings(raw("bavlnka-1013", "settings"));
        expect(s.name).toBe("Bavlnka 13. 10. 2026");
        expect(s.boards).toHaveLength(21);
        expect(s.participants).toHaveLength(10);
        expect(s.rounds).toHaveLength(7);
        expect(s.live).toBe(false);
        expect(s.dataVersion).toBeNull();
        expect(mapSettings(raw("liga", "settings")).dataVersion).toBe("9CC36F0983590EC2");
    });
});

describe("TC standings", () => {
    it("reads the winner of each export", () => {
        const winners = EXPORTS.map((e) => {
            const first = mapStandings(raw(e, "results"))[0]!;
            return [first.rankFrom, Math.round(first.score * 100) / 100];
        });
        expect(winners).toEqual([[1, 67.59], [1, 60.04], [1, 83.95], [1, 41.8]]);
    });

    it("gives tied participants the same range of places", () => {
        for (const e of EXPORTS) {
            const standings = mapStandings(raw(e, "results"));
            for (const s of standings) {
                const same = standings.filter((o) => o.rankFrom === s.rankFrom);
                expect(s.rankTo).toBe(s.rankFrom + same.length - 1);
            }
        }
    });

    it("keeps registered players' numbers, not guests'", () => {
        const pairs = mapStandings(raw("bavlnka-1013", "results"));
        const people = pairs.flatMap((p) => p.participant.people);
        expect(people.every((p) => p.first && p.last)).toBe(true);
        expect(people.some((p) => p.cbsId)).toBe(true);
        const robots = mapStandings(raw("imp-02", "results")).flatMap((p) => p.participant.people).filter((p) => p.last === "Robot");
        expect(robots.every((p) => p.cbsId === undefined)).toBe(true);
    });

    it("lists the players of a team", () => {
        const team = mapStandings(raw("liga", "results"))[0]!.participant;
        expect(team.name).not.toBe("");
        expect(team.people.length).toBeGreaterThanOrEqual(4);
    });
});

describe("TC scores", () => {
    it("decodes every contract so that its score matches the North-South score TC wrote", () => {
        for (const e of EXPORTS) {
            const vul = new Map(files(e, "p").map((p) => {
                const b = mapBoard(raw(e, p));
                return [b.number, b.board?.vul ?? "None"] as const;
            }));
            let checked = 0;
            for (const h of files(e, "h")) {
                for (const round of mapHistory(raw(e, h)).rounds) {
                    for (const b of round.boards) {
                        const { contract, declarer, overtricks, nsScore: written } = b.score;
                        if (!contract || contract === "pass" || !vul.has(b.board)) continue;
                        expect(nsScore(contract, declarer, overtricks ?? 0, vul.get(b.board)!), `${e} ${h} board ${b.board}`).toBe(written);
                        checked++;
                    }
                }
            }
            expect(checked, e).toBeGreaterThan(50);
        }
    });

    it("reads a pair's scorecard from its side of the table", () => {
        const history = mapHistory(raw("bavlnka-1013", "h1"));
        expect(history.participant.number).toBe(1);
        expect(history.place).toBe(1);
        const board1 = history.rounds[0]!.boards[0]!;
        expect(board1).toEqual({
            board: 1,
            side: "EW",
            score: {
                contract: { level: 4, strain: "H", doubled: 0 },
                declarer: "S",
                overtricks: -2,
                lead: "CA",
                nsScore: -100,
            },
            result: 100,
        });
        expect(history.rounds[0]!.opponents[0]!.number).toBe(10);
    });

    it("gives IMPs on boards and VP for the round in the swiss", () => {
        const round = mapHistory(raw("imp-02", "h1")).rounds[0]!;
        expect(round.boards.map((b) => b.result)).toEqual([0, 0, -2, -2]);
        expect(round.result).toBe(7.71);
    });
});

describe("TC boards", () => {
    it("reads the deal, double dummy and all scores", () => {
        const board = mapBoard(raw("bavlnka-1013", "p1"));
        expect(board.number).toBe(1);
        expect(board.board).toEqual({
            dealer: "N",
            vul: "None",
            deal: ["AT6.KJ42.KQT5.32", "QJ73.97.J64.J854", "K842.AQT6.873.Q7", "95.853.A92.AKT96"],
            ability: [7, 8, 9, 9, 6, 6, 4, 4, 4, 7, 7, 8, 9, 9, 6, 6, 5, 4, 4, 7],
            minimax: "2HS140",
        });
        expect(board.rows).toHaveLength(5);
        for (const row of board.rows.filter((r) => !r.score?.artificial)) {
            expect(row.ns).toHaveLength(1);
            expect(row.ew).toHaveLength(1);
            expect(row.nsResult + row.ewResult).toBeCloseTo(100);
        }
        const sitOut = board.rows.find((r) => r.score?.artificial)!;
        expect(sitOut).toMatchObject({ table: "5", score: { artificial: "SIT-OUT" }, ew: [{ sitOut: true }] });
    });

    it("seats teams by room", () => {
        const board = mapBoard(raw("liga", "p1"));
        const a1 = board.rows.filter((r) => r.table === "A1");
        expect(a1).toHaveLength(2);
        expect(a1[0]!.ns[0]!.number).toBe(a1[1]!.ew[0]!.number);
        expect(a1[0]!.nsResult).toBe(-a1[0]!.ewResult);
    });
});

describe("TC rounds", () => {
    it("reads swiss matches with IMPs and VP", () => {
        const round = mapRound(raw("imp-02", "o1-1"));
        expect(round.boards).toBe("1-4");
        expect(round.start).toBe("2026-11-11T17:00:00.000Z");
        expect(round.matches[0]).toMatchObject({ table: "A1", impsNs: 0, impsEw: 4, resultNs: 7.71, resultEw: 12.29 });
        expect(round.matches[0]!.ns.number).toBe(1);
        expect(round.matches[0]!.ew!.number).toBe(16);
        const [played, bye] = [round.matches.filter((m) => !m.ns.sitOut && !m.ew?.sitOut), round.matches.filter((m) => m.ns.sitOut)];
        for (const m of played) expect(m.resultNs + m.resultEw).toBeCloseTo(20);
        expect(bye).toHaveLength(1);
        expect(bye[0]).toMatchObject({ table: "A10", ns: { name: "SIT-OUT - SIT-OUT", people: [] }, resultEw: 12 });
    });

    it("reads league matches", () => {
        const round = mapRound(raw("liga", "o1-1"));
        expect(round.matches).toHaveLength(6);
        expect(round.matches.some((m) => m.ns.name === "ACOL")).toBe(true);
    });

    it("reads TC dates", () => {
        expect(tcDate("/Date(1791449700000+0200)/")).toBe("2026-10-08T08:55:00.000Z");
        expect(tcDate(null)).toBeNull();
    });
});

describe("TC loader", () => {
    const gz = readFileSync(join(FIXTURES, "bavlnka-1013", "settings.json.gz"));
    const plain = gunzipSync(gz);

    const server = (served: Record<string, Buffer>) => {
        const requested: string[] = [];
        const fetchFn = async (url: string) => {
            requested.push(url);
            const body = served[url];
            return body ? new Response(body) : new Response("", { status: 404 });
        };
        return { fetchFn, requested };
    };

    it("finds the folder of an export", () => {
        expect(tcBase("https://x.cz/2026/bavlnka/1013bavlnka/#000000RR0000")).toBe("https://x.cz/2026/bavlnka/1013bavlnka/");
        expect(tcBase("https://x.cz/2026/top-prebor/03")).toBe("https://x.cz/2026/top-prebor/03/");
        expect(tcBase("https://x.cz/2026/liga/index.html?x=1")).toBe("https://x.cz/2026/liga/");
    });

    it("unpacks gzip and falls back to plain JSON", async () => {
        const a = server({ "https://x.cz/a/settings.json.gz": gz });
        expect(mapSettings(await fetchTc("https://x.cz/a/", "settings", a.fetchFn)).name).toBe("Bavlnka 13. 10. 2026");

        const b = server({ "https://x.cz/b/settings.json": plain });
        expect(mapSettings(await fetchTc("https://x.cz/b/", "settings", b.fetchFn)).name).toBe("Bavlnka 13. 10. 2026");
        expect(b.requested).toEqual(["https://x.cz/b/settings.json.gz", "https://x.cz/b/settings.json"]);

        await expect(fetchTc("https://x.cz/c/", "settings", server({}).fetchFn)).rejects.toBeInstanceOf(TcFileMissing);
    });

    it("tries plain JSON when the gzip request fails without a response", async () => {
        const requested: string[] = [];
        const fetchFn = async (url: string) => {
            requested.push(url);
            if (url.endsWith(".gz")) throw new TypeError("Failed to fetch");
            return url.endsWith("settings.json") ? new Response(plain) : new Response("", { status: 404 });
        };
        expect(mapSettings(await fetchTc("https://x.cz/old/", "settings", fetchFn)).name).toBe("Bavlnka 13. 10. 2026");
        await expect(fetchTc("https://x.cz/old/", "results", fetchFn)).rejects.toBeInstanceOf(TcFileMissing);
        expect(requested).toEqual([
            "https://x.cz/old/settings.json.gz", "https://x.cz/old/settings.json",
            "https://x.cz/old/results.json", "https://x.cz/old/results.json.gz",
        ]);
    });

    it("downloads each file once until cleared", async () => {
        const s = server({ "https://x.cz/a/settings.json.gz": gz });
        const tc = tcExport("https://x.cz/a/#000000RR0000", s.fetchFn);
        await tc.event();
        await tc.event();
        expect(s.requested).toHaveLength(1);
        tc.clear();
        await tc.event();
        expect(s.requested).toHaveLength(2);
    });
});

describe("Jack's play for the robot tables", () => {
    const jack = parseJackPbn(gunzipSync(readFileSync(join(FIXTURES, "imp-02", "jack.pbn.gz"))).toString("utf-8"));
    const event = mapSettings(raw("imp-02", "settings"));

    it("finds the game of every robot table", () => {
        let found = 0;
        for (const p of files("imp-02", "p")) {
            const board = mapBoard(raw("imp-02", p));
            for (const row of splitRobots(board, event).robots) {
                const game = jackGame(jack, board.number, row);
                expect(game, `board ${board.number} ${row.table}`).toBeDefined();
                expect(game!.auction).toBeTruthy();
                if (row.score?.contract !== "pass") expect(game!.play!.length).toBeGreaterThan(0);
                found++;
            }
        }
        expect(found).toBe(480);
    });

    it("gives nothing for a table whose result differs", () => {
        const board = mapBoard(raw("imp-02", "p1"));
        const row = splitRobots(board, event).robots[0]!;
        expect(jackGame(jack, board.number, { ...row, table: "B99" })).toBeUndefined();
        expect(jackGame(jack, board.number + 1, row)).toBeUndefined();
    });

    it("names robot pairs after Jack and its convention card", () => {
        const board = mapBoard(raw("imp-02", "p23"));
        const row = splitRobots(board, event).robots.find((r) => r.table === "B1")!;
        const game = jackGame(jack, 23, row)!;
        expect(jackSystems(jack, 23, "B1")).toEqual({ ns: game.systemNS, ew: game.systemEW });
        expect(jackName(game.systemNS)).toBe(`Jack (${game.systemNS})`);
        expect(jackName(undefined)).toBe("Jack");
        expect(jackSystems(null, 23, "B1")).toEqual({});
    });

    it("builds a PBN of the boards with TC's header", () => {
        const boards = files("imp-02", "p").map((p) => mapBoard(raw("imp-02", p))).sort((a, b) => a.number - b.number);
        const file = tcPbn(event, boards);
        expect(file.name).toBe("IMPový přebor BK Praha - 2. kolo - podzim 2026.pbn");
        expect(file.text.startsWith("% PBN")).toBe(true);
        expect(file.text.match(/\[Board "/g)).toHaveLength(24);
    });
});

describe("TC progress", () => {
    const histories = (e: string) => files(e, "h").map((h) => mapHistory(raw(e, h)));

    it("ends with TC's own places", () => {
        for (const e of ["bavlnka-1013", "top-02", "imp-02"]) {
            const event = mapSettings(raw(e, "settings"));
            const hs = histories(e).filter((h) => !h.participant.sitOut);
            const byRound = standingsByRound(hs, event);
            for (const h of hs) {
                const last = byRound.get(h.participant.number)!.at(-1)!;
                expect(last.place, `${e} pair ${h.participant.number}`).toBeLessThanOrEqual(h.place);
                expect(last.placeTo, `${e} pair ${h.participant.number}`).toBeGreaterThanOrEqual(h.place);
                expect(last.total).toBeCloseTo(h.score, 1);
            }
        }
    });

    it("rebuilds the IMP datum of every board", () => {
        const boards = files("imp-02", "p").map((p) => mapBoard(raw("imp-02", p)));
        const datums = boards.map((b) => tcDatum(b));
        expect(datums.filter((d) => d === undefined)).toHaveLength(0);
        expect(tcDatum(boards.find((b) => b.number === 1)!)).toBeGreaterThanOrEqual(-470);
    });

    it("reads the VP scale", () => {
        const vp = mapVpTable(raw("imp-02", "vp"));
        expect(vp[0]).toEqual({ imps: 0, winner: 10, loser: 10 });
        expect(vp[1]).toEqual({ imps: 1, winner: 10.61, loser: 9.39 });
        expect(vp.at(-1)!.winner).toBe(20);
    });
});

describe("TC datum", () => {
    it("reads the datum when TC exports it and ignores -10000", () => {
        const p1 = raw("imp-02", "p1") as { ScoringGroups: Record<string, unknown>[] };
        expect(mapBoard(p1).nsAverage).toBeUndefined();
        const exported = { ScoringGroups: [{ ...p1.ScoringGroups[0], NsAverage: -460, WeAverage: 460 }] };
        const board = mapBoard(exported);
        expect(board.nsAverage).toBe(-460);
        expect(tcDatum(board)).toBe(-460);

        const h1 = raw("imp-02", "h1") as { Rounds: { Scores: Record<string, unknown>[] }[] };
        expect(mapHistory(h1).rounds[0]!.boards[0]!.datum).toBeUndefined();
        h1.Rounds[0]!.Scores[0]!["BoardDatum"] = -460;
        expect(mapHistory(h1).rounds[0]!.boards[0]!.datum).toBe(-460);
    });
});

describe("TC short names", () => {
    it("keeps only the surnames of a pair", () => {
        const pair = mapStandings(raw("bavlnka-1013", "results"))[0]!.participant;
        expect(tcSurnames(pair)).toEqual(pair.people.map((p) => p.last));
        const team = mapStandings(raw("liga", "results"))[0]!.participant;
        expect(tcSurnames(team)).toEqual([team.name]);
    });
});

describe("TC initials", () => {
    it("writes a pair as initials and surnames", () => {
        const pair = mapStandings(raw("bavlnka-1013", "results"))[0]!.participant;
        const [a, b] = pair.people;
        expect(tcInitialsName(pair)).toBe(`${a!.first[0]}. ${a!.last} – ${b!.first[0]}. ${b!.last}`);
    });
});

describe("TC exports of older versions", () => {
    const old = (name: string): unknown =>
        JSON.parse(readFileSync(join(FIXTURES, "bavlnka-2025-0923", `${name}.json`), "utf-8").replace(/^﻿/, ""));

    it("reads the deal from the hand record when there is no PBN", () => {
        const b1 = mapBoard(old("p1"));
        expect(b1.board).toEqual({
            dealer: "N",
            vul: "None",
            deal: ["KQT92.K4.Q72.862", "A653.762.KT43.97", "J8.QJT83.J6.AKJ4", "74.A95.A985.QT53"],
            ability: [8, 8, 8, 6, 7, 5, 4, 5, 7, 6, 8, 8, 8, 6, 7, 5, 4, 5, 7, 6],
            minimax: "2NS120",
        });
        expect(b1.pbn).toContain('[Deal "N:KQT92.K4.Q72.862 ');
        const b2 = mapBoard(old("p2"));
        expect([b2.board?.dealer, b2.board?.vul, b2.board?.minimax]).toEqual(["E", "NS", "3NS630"]);
    });

    it("reads standings and scorecards as the newer exports", () => {
        expect(mapStandings(old("results")).length).toBeGreaterThan(0);
        expect(mapHistory(old("h1")).rounds.length).toBeGreaterThan(0);
        expect(mapSettings(old("settings")).kind).toBe("pairs");
    });
});

describe("TC live exports", () => {
    it("keeps the board number when TC leaves the deal out", () => {
        const p1 = raw("imp-02", "p1") as { ScoringGroups: Record<string, unknown>[] };
        const live = { ScoringGroups: [{ ...p1.ScoringGroups[0], Distribution: null, Pbn: null, Number: 0 }] };
        const board = mapBoard(live, 7);
        expect(board.number).toBe(7);
        expect(board.board).toBeUndefined();
        expect(board.rows.length).toBeGreaterThan(0);
    });
});

describe("TC teams", () => {
    it("reads both rooms of a match part and its IMPs", () => {
        const seg = mapSegment(raw("liga", "sA1-1-1-0"));
        expect(seg.host.name).toBe("ACOL");
        expect(seg.guest.name).toBe("TRUMF");
        expect(seg.open.ns.people.map((p) => p.last)).toEqual(["Kurka", "Svoboda"]);
        expect(seg.boards).toHaveLength(14);
        expect(seg.boards.reduce((s, b) => s + b.impsHost, 0)).toBe(seg.impsHost);
        expect(seg.boards.reduce((s, b) => s + b.impsGuest, 0)).toBe(seg.impsGuest);
        expect(seg.boards.find((b) => b.board === 2)).toMatchObject({ impsHost: 0, impsGuest: 12 });
        expect(seg.boards[0]!.open?.contract).toBeDefined();
    });

    it("counts the boards of a round", () => {
        expect(tcBoardCount("85-112")).toBe(28);
        expect(tcBoardCount("1-14, 15-28")).toBe(28);
        expect(tcBoardCount("7")).toBe(1);
    });

    it("reads the parts of league matches", () => {
        const round = mapRound(raw("liga", "o1-1"));
        const m = round.matches.find((x) => x.table === "A1")!;
        expect(m.segments).toHaveLength(2);
        expect(m.segments.reduce((s, g) => s + g.impsNs, 0)).toBe(m.impsNs);
        expect(m.segments.reduce((s, g) => s + g.impsEw, 0)).toBe(m.impsEw);
    });

    it("reads the butler rankings of pairs and of players", () => {
        const event = mapSettings(raw("liga", "settings"));
        expect(event.butlers.map((b) => b.pairwise)).toEqual([true, false]);
        const pairs = mapButler(raw("liga", "butler0"));
        expect(pairs[0]!.participant.people).toHaveLength(2);
        expect(pairs[0]!.team?.name).toBeTruthy();
        const players = mapButler(raw("liga", "butler1"));
        expect(players[0]!.participant.people).toHaveLength(1);
        expect(players[0]!.result).toBeCloseTo(pairs[0]!.result, 5);
    });

    it("reads who sits where and finds the next round", () => {
        const sitting = mapSitting(raw("liga", "sitting1"));
        expect(sitting.rounds).toHaveLength(11);
        const round4 = sitting.rounds.find((r) => r.round === 4)!;
        expect(round4.tables[0]).toMatchObject({ table: "A1" });
        expect(round4.tables[0]!.ns[0]!.name).toBeTruthy();
        expect(round4.tables.some((t) => [...t.ns, ...t.ew].some((p) => p.sitOut))).toBe(true);
        expect(round4.start).toMatch(/^\d{4}-/);

        const event = mapSettings(raw("liga", "settings"));
        expect(tcCurrentRound(event)).toBe(3);
        expect(tcNextSitting(event, sitting)?.round).toBe(4);
        expect(tcNextSitting({ ...event, lastPlayedRound: 11 }, sitting)).toBeUndefined();
    });
});

describe("TC penalties and adjusted scores", () => {
    const slow = { session: 1, round: 4, value: -0.25, description: "pomalá hra" };

    it("reads the director's penalties with their reasons", () => {
        const pondelni = mapStandings(raw("liga-penalty", "results")).find((s) => s.participant.name === "Pondělní Beerek")!;
        expect(pondelni.adjustment).toBe(-0.25);
        expect(pondelni.adjustments).toEqual([slow]);

        const m = mapRound(raw("liga-penalty", "o1-4")).matches.find((x) => x.table === "A5")!;
        expect(m.adjustmentsEw).toEqual([slow]);
        expect(m.adjustmentsNs[0]!.description).toMatch(/^pomalá hra, /);

        const h = mapHistory(raw("liga-penalty", "h7"));
        expect(h.adjustments).toHaveLength(1);
        expect(h.rounds.find((r) => r.round === 4)!.adjustments).toEqual(h.adjustments);
    });

    it("does not count a penalty twice in the standings after a round", () => {
        const h = mapHistory(raw("liga-penalty", "h7"));
        const after = standingsByRound([h], mapSettings(raw("liga", "settings"))).get(h.participant.number)!;
        expect(after.find((a) => a.round === 4)!.total).toBe(h.score);
    });

    it("reads a weighted adjusted score with its parts", () => {
        const row = mapBoard(raw("liga-penalty", "p107")).rows.find((r) => r.table === "A5" && r.openRoom)!;
        expect(row.segment).toBe(1);
        expect(row.score?.weighted?.map((c) => [c.weight, c.score.nsScore, c.score.declarer])).toEqual([[0.5, 110, "N"], [0.5, -110, "E"]]);
        expect(row.score?.nsScore).toBe(0);
        expect(row.nsResult).toBe(5);
    });
});
