import { Board, PositionString } from "@/model/Board";
import { Strain } from "@/model/Scoring";
import { normalizeVul, parseDeal } from "@/parse/JackPbnParser";
import {
    TcAdjustment, TcBoard, TcBoardRow, TcEvent, TcHistory, TcMatch, TcParticipant, TcPerson, TcRound, TcScore, TcStanding, TcVpStep, TcSegment, TcButlerRow, TcSitting,
} from "./types";

// TC writes its .NET objects as they are; only the fields read here are typed.
type Raw = Record<string, unknown>;

const DECLARERS: PositionString[] = ["N", "S", "W", "E"];
const STRAINS: Strain[] = ["C", "D", "H", "S", "NT"];
const LEAD_SUITS = ["C", "D", "H", "S"];
const LEAD_RANKS = "23456789TJQKA";
const ARTIFICIAL: Record<string, string> = {
    "ArtificialScoreAverage:#CalculatingEngine": "AA",
    "ArtificialScoreAveragePlus:#CalculatingEngine": "AP",
    "ArtificialScoreAverageMinus:#CalculatingEngine": "AM",
    "ArtificialAdjustedScore:#CalculatingEngine": "ARB",
    "ArtificialScoreSitOut:#CalculatingEngine": "SIT-OUT",
};

function obj(value: unknown): Raw {
    return value && typeof value === "object" && !Array.isArray(value) ? value as Raw : {};
}

function list(value: unknown): Raw[] {
    return Array.isArray(value) ? value.map(obj) : [];
}

function str(value: unknown): string {
    return typeof value === "string" ? value.replace(/\s+/g, " ").trim() : "";
}

/** Plain numbers, or results written as `{ _pointsDecimal }`. */
export function tcNumber(value: unknown): number {
    if (typeof value === "number") return value;
    const decimal = obj(value)["_pointsDecimal"];
    return typeof decimal === "number" ? decimal : 0;
}

/** TC writes -10000 where it has no value. */
function optional(value: unknown): number | undefined {
    const n = tcNumber(value);
    return value === null || value === undefined || n <= -10000 ? undefined : n;
}

/** `/Date(1794412500000+0100)/` → ISO time. */
export function tcDate(value: unknown): string | null {
    const m = /^\/Date\((-?\d+)(?:[+-]\d{4})?\)\/$/.exec(str(value));
    return m ? new Date(Number(m[1])).toISOString() : null;
}

function mapPerson(raw: Raw): TcPerson | null {
    const first = str(raw["_firstName"]);
    const last = str(raw["_lastName"]);
    const name = `${first} ${last}`.trim();
    if (!name) return null;
    const pid = obj(raw["_pid"]);
    const club = str(raw["_club"]);
    const registered = str(pid["__type"]).startsWith("RealPid:") && typeof pid["Number"] === "number";
    return {
        name, first, last,
        ...(club && { club }),
        ...(registered && { cbsId: pid["Number"] as number }),
    };
}

export function mapParticipant(value: unknown): TcParticipant {
    const raw = obj(value);
    const people = Array.isArray(raw["_people"])
        ? list(raw["_people"])
        : Object.keys(raw)
            .filter((k) => /^_person\d*$/.test(k))
            .sort((a, b) => Number(a.slice(7)) - Number(b.slice(7)))
            .map((k) => obj(raw[k]));
    // TC's stand-in for a bye: SIT-OUT players in pairs events, a team called "pauza" with nobody in the league.
    const sitOut = people.length > 0 ? people.every((p) => str(p["_lastName"]) === "SIT-OUT") : /^(pauza|bye)$/i.test(str(raw["_name"]));
    return {
        number: typeof raw["Number"] === "number" ? raw["Number"] : 0,
        name: str(raw["_name"]),
        people: sitOut ? [] : people.map(mapPerson).filter((p): p is TcPerson => p !== null),
        ...(sitOut && { sitOut: true as const }),
    };
}

export function mapAdjustments(value: unknown): TcAdjustment[] {
    return list(value).map((a) => ({
        session: Number(a["Session"]) || 0,
        round: Number(a["Round"]) || 0,
        value: tcNumber(a["Value"]),
        description: str(a["Description"]),
    }));
}

export function mapScore(value: unknown): TcScore | null {
    if (value === null || value === undefined) return null;
    const raw = obj(value);
    const type = str(raw["__type"]);
    if (ARTIFICIAL[type]) return { artificial: ARTIFICIAL[type] };
    if (type === "WeightedScore:#CalculatingEngine") {
        const weighted = list(raw["_weightingComponents"]).flatMap((c) => {
            const score = mapScore(c["Score"]);
            const weight = typeof c["_scoreWeightDecimal"] === "number" ? c["_scoreWeightDecimal"] : 0;
            return score && weight > 0 ? [{ weight, score }] : [];
        });
        if (!weighted.length) return { artificial: "ARB" };
        return { weighted, nsScore: weighted.reduce((sum, c) => sum + c.weight * (c.score.nsScore ?? 0), 0) };
    }
    if (type !== "PointScore:#CalculatingEngine") return { artificial: "?" };

    const nsScore = typeof raw["Score"] === "number" ? raw["Score"] : 0;
    if (!raw["WithContract"]) return { nsScore };

    const contract = obj(obj(raw["Contract"])["Contract"]);
    const level = typeof contract["Height"] === "number" ? contract["Height"] : 0;
    if (level === 0) return { contract: "pass", nsScore: 0 };

    const declarer = DECLARERS[obj(raw["Contract"])["Declarer"] as number];
    const strain = STRAINS[contract["Denomination"] as number];
    if (!declarer || !strain) return { nsScore };

    const leadRaw = obj(raw["Lead"]);
    const suit = LEAD_SUITS[leadRaw["CardColor"] as number];
    const rank = LEAD_RANKS[leadRaw["CardHeight"] as number];
    return {
        contract: { level, strain, doubled: Math.min(2, Math.max(0, Number(contract["Xx"]) || 0)) as 0 | 1 | 2 },
        declarer,
        overtricks: typeof raw["Overtricks"] === "number" ? raw["Overtricks"] : 0,
        ...(suit && rank && { lead: suit + rank }),
        nsScore,
    };
}

export function mapSettings(value: unknown): TcEvent {
    const raw = obj(value);
    const teams = raw["TournamentType"] === 2;
    const numbers = (v: unknown) => Array.isArray(v) ? v.filter((n): n is number => typeof n === "number") : [];
    return {
        name: str(raw["FullName"]),
        kind: teams ? "teams" : "pairs",
        scoring: teams || raw["ShowVpTable"] === true ? "imp" : "mp",
        boards: numbers(raw["BoardsNumbers"]),
        boardsAsPlayed: numbers(raw["BoardsNumbersAsPlayed"]),
        participants: numbers(raw["AvailablePrivateScores"]),
        rounds: list(raw["AvailableRoundResults"]).map((r) => ({
            session: Number(r["Session"]),
            round: Number(r["Round"]),
            live: r["Live"] === true,
        })),
        hasRoundResults: raw["ShowRoundResults"] === true,
        live: raw["LiveResults"] === true,
        lastPlayedRound: typeof raw["LastPlayedRound"] === "number" ? raw["LastPlayedRound"] : null,
        refreshSeconds: typeof raw["RefreshEverySeconds"] === "number" && raw["RefreshEverySeconds"] > 0
            ? raw["RefreshEverySeconds"] : 30,
        dataVersion: str(raw["DataVersion"]) || null,
        pbnHeader: typeof raw["PbnHeader"] === "string" && raw["PbnHeader"].trim() ? raw["PbnHeader"] : null,
        segmentTables: Array.isArray(raw["AvailableSegmentsTables"]) ? raw["AvailableSegmentsTables"].map(String) : [],
        butlers: list(raw["IndividualClassifications"]).map((c) => ({ name: str(c["Name"]), pairwise: c["Pairwise"] === true })),
        startTimes: {
            sitting: raw["SittingsShowStartTimes"] !== false,
            projector: obj(raw["ProjectorSettings"])["RoundsStartTimesOnSittings"] !== false,
        },
    };
}

export function mapStandings(value: unknown): TcStanding[] {
    const results = list(obj(value)["Results"]);
    const tied = new Map<number, number>();
    for (const r of results) tied.set(Number(r["Place"]), (tied.get(Number(r["Place"])) ?? 0) + 1);
    return results.map((r) => {
        const place = Number(r["Place"]);
        return {
            rankFrom: place,
            rankTo: place + (tied.get(place) ?? 1) - 1,
            participant: mapParticipant(r["Participant"]),
            score: tcNumber(r["Result"]),
            adjustment: tcNumber(r["AdjustmentsSum"]),
            adjustments: mapAdjustments(r["ParticipantAdjustments"]),
        };
    });
}

export function mapHistory(value: unknown): TcHistory {
    const raw = obj(value);
    return {
        participant: mapParticipant(raw["Participant"]),
        place: Number(raw["Place"]) || 0,
        score: tcNumber(raw["Result"]),
        adjustment: tcNumber(raw["AdjustmentsSum"]),
        adjustments: mapAdjustments(raw["Adjustments"]),
        rounds: list(raw["Rounds"]).map((r) => ({
            session: Number(r["Session"]),
            round: Number(r["Round"]),
            table: str(r["Table"]),
            opponents: list(r["Opponents"]).map(mapParticipant),
            result: tcNumber(r["Result"]),
            adjustment: tcNumber(r["AdjustmentsSum"]),
            adjustments: mapAdjustments(r["Adjustments"]),
            imps: { we: tcNumber(r["ResultWe1"]), opponents: tcNumber(r["ResultOpponents1"]) },
            boards: list(r["Scores"]).map((s) => ({
                board: Number(s["Board"]),
                side: s["Line"] === 1 ? "EW" : "NS",
                score: mapScore(s["Score"]) ?? {},
                result: tcNumber(s["Result"]),
                ...(optional(s["BoardDatum"]) !== undefined && { datum: optional(s["BoardDatum"]) }),
            })),
        })),
    };
}

export function parsePbnBoard(pbn: string): Board | undefined {
    const tags: Record<string, string> = {};
    for (const m of pbn.matchAll(/^\[(\w+)\s+"(.*)"\]\s*$/gm)) tags[m[1]!] = m[2]!;
    const deal = parseDeal(tags["Deal"] ?? "");
    if (!deal) return undefined;

    const board: Board = { dealer: tags["Dealer"] ?? "", vul: normalizeVul(tags["Vulnerable"] ?? ""), deal };
    // "N:78996 E:64447 S:78996 W:65447", tricks in NT, S, H, D, C for each declarer
    const ability = /^N:([0-9A-D]{5}) E:([0-9A-D]{5}) S:([0-9A-D]{5}) W:([0-9A-D]{5})$/i.exec(tags["Ability"]?.trim() ?? "");
    if (ability) {
        board.ability = ability.slice(1).join("").split("").map((c) => Number.parseInt(c, 16));
        if (tags["Minimax"]) board.minimax = tags["Minimax"];
    }
    return board;
}

const SEATS = ["N", "E", "S", "W"] as const;
const OLD_SUITS = ["Spades", "Hearts", "Diamonds", "Clubs"];
const OLD_STRAINS = ["Nt", "Spades", "Hearts", "Diamonds", "Clubs"];
const VULNERABILITY = ["None", "NS", "EW", "All"];

/** "2nt S +120" → "2NS120", "4sx E -500" → "4SDE-500", the notation of PBN's [Minimax]. */
function oldMinimax(text: string): string | undefined {
    const m = /^(\d)\s*(nt|[shdc])(x{0,2})\s+([NESW])\s*([+-]?\d+)$/i.exec(text.trim());
    if (!m) return undefined;
    const strain = m[2]!.toLowerCase() === "nt" ? "N" : m[2]!.toUpperCase();
    return `${m[1]}${strain}${"D".repeat(m[3]!.length)}${m[4]!.toUpperCase()}${Number(m[5])}`;
}

/**
 * Exports of older TC versions have no PBN: the board is a hand record with each hand by suit,
 * tricks for each declarer and a minimax. The dealer is not kept there, it follows the board number.
 */
function oldHandRecord(value: unknown, number: number): Board | undefined {
    const raw = obj(value);
    const hands = SEATS.map((seat) => {
        const hand = obj(raw[`Hand${seat}`]);
        return OLD_SUITS.map((suit) => str(hand[suit]).replace(/10/g, "T").replace(/\s/g, "")).join(".");
    });
    if (hands.some((h) => h === "...")) return undefined;
    const board: Board = {
        dealer: SEATS[(number - 1) % 4]!,
        vul: VULNERABILITY[Number(raw["Vulnerability"])] ?? "None",
        deal: hands as [string, string, string, string],
    };
    const tricks = SEATS.map((seat) => obj(raw[`TricksFrom${seat}`]));
    if (tricks.every((t) => OLD_STRAINS.every((s) => typeof t[s] === "number"))) {
        board.ability = tricks.flatMap((t) => OLD_STRAINS.map((s) => t[s] as number));
        const minimax = oldMinimax(str(raw["MiniMax"]));
        if (minimax) board.minimax = minimax;
    }
    return board;
}

/** The board as PBN, for exports that do not carry TC's own. */
function boardPbn(board: Board, number: number): string {
    const lines = [`[Board "${number}"]`, `[Dealer "${board.dealer}"]`, `[Vulnerable "${board.vul}"]`, `[Deal "N:${board.deal.join(" ")}"]`];
    if (board.ability) {
        const seat = (i: number) => board.ability!.slice(i * 5, i * 5 + 5).map((n) => n.toString(16).toUpperCase()).join("");
        lines.push(`[Ability "N:${seat(0)} E:${seat(1)} S:${seat(2)} W:${seat(3)}"]`);
    }
    if (board.minimax) lines.push(`[Minimax "${board.minimax}"]`);
    return lines.join("\r\n");
}

function sides(row: Raw): { ns: TcParticipant[]; ew: TcParticipant[] } {
    if (Array.isArray(row["ParticipantsNs"]) || Array.isArray(row["ParticipantsWe"])) {
        return { ns: list(row["ParticipantsNs"]).map(mapParticipant), ew: list(row["ParticipantsWe"]).map(mapParticipant) };
    }
    // Teams: the host sits North-South in the open room and East-West in the closed room.
    const host = row["Host"] ? [mapParticipant(row["Host"])] : [];
    const guest = row["Guest"] ? [mapParticipant(row["Guest"])] : [];
    return row["OpenRoom"] === false ? { ns: guest, ew: host } : { ns: host, ew: guest };
}

/** `number` is the board asked for: while a round is live, TC publishes the scores without the deal. */
export function mapBoard(value: unknown, requested?: number): TcBoard {
    const groups = list(obj(value)["ScoringGroups"]);
    const first = groups[0] ?? {};
    const number = Number(obj(first["Distribution"])["Number"]) || requested || 0;
    const tcPbn = typeof first["Pbn"] === "string" ? first["Pbn"] : "";
    const board = tcPbn ? parsePbnBoard(tcPbn) : oldHandRecord(obj(first["Distribution"])["_handRecord"], number);
    const pbn = tcPbn || (board ? boardPbn(board, number) : "");
    const rows: TcBoardRow[] = groups.flatMap((g) => list(g["Scores"]).map((s) => ({
        session: Number(s["Session"]),
        round: Number(s["Round"]),
        table: str(s["TableToShow"]) || str(s["Table"]),
        ...sides(s),
        score: mapScore(s["NsScore"]),
        nsResult: tcNumber(s["NsResult"]),
        ewResult: tcNumber(s["WeResult"]),
        ...(typeof s["OpenRoom"] === "boolean" && { segment: Number(s["Segment"]) || 0, openRoom: s["OpenRoom"] }),
    })));
    return {
        number,
        ...(board && { board }),
        pbn,
        ...(optional(first["NsAverage"]) !== undefined && { nsAverage: optional(first["NsAverage"]) }),
        ...(optional(first["WeAverage"]) !== undefined && { ewAverage: optional(first["WeAverage"]) }),
        rows,
    };
}

export function mapRound(value: unknown): TcRound {
    const raw = obj(value);
    return {
        session: Number(raw["Session"]),
        round: Number(raw["Round"]),
        boards: str(raw["Boards"]),
        start: tcDate(raw["StartTime"]),
        matches: list(raw["Results"]).map((m): TcMatch => ({
            table: str(m["Table"]),
            ns: mapParticipant(m["Ns"]),
            ew: m["We"] ? mapParticipant(m["We"]) : null,
            impsNs: tcNumber(m["Sum1Ns"]),
            impsEw: tcNumber(m["Sum1We"]),
            resultNs: tcNumber(m["ResultNs"]),
            resultEw: tcNumber(m["ResultWe"]),
            adjustmentNs: tcNumber(m["AdjustmentsSumNs"]),
            adjustmentEw: tcNumber(m["AdjustmentsSumWe"]),
            adjustmentsNs: mapAdjustments(m["AdjustmentsNs"]),
            adjustmentsEw: mapAdjustments(m["AdjustmentsWe"]),
            segments: list(m["Segments"]).filter((g) => g["NotMeantToBePlayed"] !== true).map((g) => ({
                segment: Number(g["Segment"]) || 0,
                impsNs: tcNumber(g["Result1Ns"]),
                impsEw: tcNumber(g["Result1We"]),
                started: g["Started"] === true,
                live: g["Live"] === true,
                boardsCounted: Number(g["BoardsCounted"]) || 0,
            })),
        })),
    };
}

/** `vp.json`: one "10.24 : 9.76" per IMP difference from 0. */
export function mapVpTable(value: unknown): TcVpStep[] {
    if (!Array.isArray(value)) return [];
    return value.flatMap((line, imps) => {
        const m = /^\s*([\d.]+)\s*:\s*([\d.]+)\s*$/.exec(String(line));
        return m ? [{ imps, winner: Number(m[1]), loser: Number(m[2]) }] : [];
    });
}

/** `s{table}-{session}-{round}-{segment}.json`: one part of a teams match, board by board in both rooms. */
export function mapSegment(value: unknown): TcSegment {
    const raw = obj(value);
    const pair = (v: unknown) => mapParticipant(v);
    return {
        host: mapParticipant(raw["Host"]),
        guest: mapParticipant(raw["Guest"]),
        open: { ns: pair(raw["OpenNs"]), ew: pair(raw["OpenWe"]) },
        closed: { ns: pair(raw["ClosedNs"]), ew: pair(raw["ClosedWe"]) },
        boards: list(raw["Scores"]).map((b) => ({
            board: Number(b["Board"]),
            asPlayed: Number(b["BoardAsPlayed"]) || Number(b["Board"]),
            open: b["ScoreNs"] ? mapScore(obj(b["ScoreNs"])["NsScore"]) : null,
            closed: b["ScoreWe"] ? mapScore(obj(b["ScoreWe"])["NsScore"]) : null,
            impsHost: Math.max(0, tcNumber(b["ImpsHost1"])),
            impsGuest: Math.max(0, tcNumber(b["ImpsGuest1"])),
        })),
        impsHost: tcNumber(raw["ResultHostSegment1"]),
        impsGuest: tcNumber(raw["ResultGuestSegment1"]),
        afterHost: tcNumber(raw["ImpsHostAfter1"]),
        afterGuest: tcNumber(raw["ImpsGuestAfter1"]),
    };
}

/** `butler{n}.json`: pairs or players of a teams event by IMPs a board. */
export function mapButler(value: unknown): TcButlerRow[] {
    return list(obj(value)["ParticipantsResultsBySegments"]).map((r) => ({
        place: str(r["Place"]),
        participant: mapParticipant(r["Person"]),
        team: r["Team"] ? mapParticipant(r["Team"]) : null,
        result: tcNumber(r["Result"]),
        boards: Number(r["CountedBoards"]) || 0,
        rounds: list(r["ResultsFromSegments"]).reduce((rounds: { round: number; imps: number }[], g) => {
            const round = Number(g["Round"]);
            const found = rounds.find((x) => x.round === round);
            if (found) found.imps += tcNumber(g["Result"]);
            else rounds.push({ round, imps: tcNumber(g["Result"]) });
            return rounds;
        }, []),
    }));
}

export function mapSitting(value: unknown): TcSitting {
    const raw = obj(value);
    const people = new Map(list(raw["Participants"]).map((p) => {
        const participant = mapParticipant(p);
        return [participant.number, participant] as const;
    }));
    const find = (n: unknown): TcParticipant => people.get(tcNumber(n)) ?? { number: tcNumber(n), name: String(n), people: [] };
    return {
        session: tcNumber(raw["Session"]) || 1,
        rounds: list(raw["Rounds"]).map((r) => ({
            round: tcNumber(r["Round"]),
            start: tcDate(r["StartTime"]),
            tables: list(r["Tables"]).map((t) => ({
                table: str(r["MultipleSections"] ? t["TableFull"] : t["Table"]) || str(t["Table"]),
                ns: (Array.isArray(t["NsOrHome"]) ? t["NsOrHome"] : []).map(find),
                ew: (Array.isArray(t["WeOrAway"]) ? t["WeOrAway"] : []).map(find),
            })),
        })),
    };
}

/** How many boards TC's "1-28" or "1-14, 15-28" names. */
export function tcBoardCount(boards: string): number {
    return boards.split(",").reduce((sum, part) => {
        const m = /^\s*(\d+)\s*(?:-\s*(\d+))?\s*$/.exec(part);
        return m ? sum + (m[2] ? Number(m[2]) - Number(m[1]) + 1 : 1) : sum;
    }, 0);
}
