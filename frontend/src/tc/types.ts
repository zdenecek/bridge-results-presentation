import { Board, PositionString } from "@/model/Board";
import { Contract } from "@/model/Scoring";

/** Pairs score boards in % (`mp`) or IMPs turned into VP (`imp`, the swiss). Teams always use IMPs. */
export type TcScoring = "mp" | "imp";

export interface TcPerson {
    name: string;
    first: string;
    last: string;
    club?: string;
    /** Only registered players; guests get a different number in every tournament. */
    cbsId?: number;
}

export interface TcParticipant {
    number: number;
    name: string;
    people: TcPerson[];
    /** TC's stand-in opponent for the pair that has a bye. */
    sitOut?: true;
}

export interface TcRoundInfo {
    session: number;
    round: number;
    live: boolean;
}

export interface TcEvent {
    name: string;
    kind: "pairs" | "teams";
    scoring: TcScoring;
    boards: number[];
    participants: number[];
    rounds: TcRoundInfo[];
    /** Only events with round results publish `o{session}-{round}` files: the swiss and teams. */
    hasRoundResults: boolean;
    live: boolean;
    lastPlayedRound: number | null;
    refreshSeconds: number;
    /** Changes with every upload; the export is unchanged while it stays the same. */
    dataVersion: string | null;
    /** Start of a PBN file, as TC writes it before the boards. */
    pbnHeader: string | null;
    /** Teams: the tables whose matches have board-by-board files, `s{table}-{session}-{round}-{segment}`. */
    segmentTables: string[];
    /** The number each board was played as, in the order of `boards`: the league plays 1–28 every round. */
    boardsAsPlayed: number[];
    /** Teams: TC's butler rankings, by their index in `butler{n}`. */
    butlers: { name: string; pairwise: boolean }[];
    /** Whether TC's director wants round start times on the seating and on its projector screen; older exports do not say. */
    startTimes: { sitting: boolean; projector: boolean };
}

/** A penalty or bonus of the director, with the reason TC was given. */
export interface TcAdjustment {
    session: number;
    round: number;
    value: number;
    description: string;
}

export interface TcStanding {
    rankFrom: number;
    rankTo: number;
    participant: TcParticipant;
    score: number;
    /** Penalties and bonuses of the director, already in `score`. */
    adjustment: number;
    adjustments: TcAdjustment[];
}

export type TcSide = "NS" | "EW";

/** What happened at one table. `nsScore` is from North-South's point of view. */
export interface TcScore {
    contract?: Contract | "pass";
    declarer?: PositionString;
    overtricks?: number;
    /** Suit and rank, e.g. "HK". */
    lead?: string;
    nsScore?: number;
    /** Adjusted scores: AA, AP, AM, ARB, SIT-OUT. */
    artificial?: string;
    /** A weighted adjusted score: the director's scores with their shares; `nsScore` is their weighted sum. */
    weighted?: { weight: number; score: TcScore }[];
}

export interface TcHistoryBoard {
    board: number;
    side: TcSide;
    score: TcScore;
    /** % on the board, or IMPs in the swiss and teams. */
    result: number;
    /** The board's datum, when TC exports it in private scores. */
    datum?: number;
}

export interface TcHistoryRound {
    session: number;
    round: number;
    table: string;
    opponents: TcParticipant[];
    /** Sum of % on the round's boards, or VP. */
    result: number;
    adjustment: number;
    adjustments: TcAdjustment[];
    /** Teams: the IMPs of the match, ours and the opponents'. */
    imps: { we: number; opponents: number };
    boards: TcHistoryBoard[];
}

export interface TcHistory {
    participant: TcParticipant;
    place: number;
    score: number;
    adjustment: number;
    adjustments: TcAdjustment[];
    rounds: TcHistoryRound[];
}

export interface TcBoardRow {
    session: number;
    round: number;
    table: string;
    ns: TcParticipant[];
    ew: TcParticipant[];
    score: TcScore | null;
    nsResult: number;
    ewResult: number;
    /** Teams: the part of the match and the room the board was played in. */
    segment?: number;
    openRoom?: boolean;
}

export interface TcBoard {
    number: number;
    board?: Board;
    /** The board's PBN as TC wrote it. */
    pbn: string;
    /** TC's board average, the datum in IMP events; missing in exports of older TC versions. */
    nsAverage?: number;
    ewAverage?: number;
    rows: TcBoardRow[];
}

export interface TcMatch {
    table: string;
    ns: TcParticipant;
    ew: TcParticipant | null;
    impsNs: number;
    impsEw: number;
    resultNs: number;
    resultEw: number;
    adjustmentNs: number;
    adjustmentEw: number;
    adjustmentsNs: TcAdjustment[];
    adjustmentsEw: TcAdjustment[];
    /** Teams: the match in parts of a round's boards, each with its IMPs. */
    segments: TcMatchSegment[];
}

export interface TcMatchSegment {
    segment: number;
    impsNs: number;
    impsEw: number;
    started: boolean;
    live: boolean;
    /** Boards scored so far, during play. */
    boardsCounted: number;
}

/** One room of a teams match: the pair NS and the pair EW. */
export interface TcRoom {
    ns: TcParticipant;
    ew: TcParticipant;
}

export interface TcSegmentBoard {
    board: number;
    asPlayed: number;
    open: TcScore | null;
    closed: TcScore | null;
    /** IMPs the side won on the board; the other side has 0. */
    impsHost: number;
    impsGuest: number;
}

/** A part of a teams match board by board, as in TC's `s` files. The host sits NS in the open room. */
export interface TcSegment {
    host: TcParticipant;
    guest: TcParticipant;
    open: TcRoom;
    closed: TcRoom;
    boards: TcSegmentBoard[];
    impsHost: number;
    impsGuest: number;
    /** IMPs of the match after this part. */
    afterHost: number;
    afterGuest: number;
}

export interface TcButlerRow {
    place: string;
    participant: TcParticipant;
    /** The team the pair or player played for. */
    team: TcParticipant | null;
    /** IMPs a board. */
    result: number;
    boards: number;
    /** IMPs in each round. */
    rounds: { round: number; imps: number }[];
}

export interface TcRound {
    session: number;
    round: number;
    /** As TC writes it, e.g. "1-4". */
    boards: string;
    start: string | null;
    matches: TcMatch[];
}

/** One line of TC's VP scale: the VP of both sides for an IMP difference. */
export interface TcVpStep {
    imps: number;
    winner: number;
    loser: number;
}

/** Who sits where in one round, from TC's `sitting` file. */
export interface TcSittingTable {
    /** The table as TC shows it, with the section where there are several. */
    table: string;
    ns: TcParticipant[];
    ew: TcParticipant[];
}

export interface TcSittingRound {
    round: number;
    /** ISO time the round starts, when TC has one. */
    start: string | null;
    tables: TcSittingTable[];
}

export interface TcSitting {
    session: number;
    rounds: TcSittingRound[];
}
