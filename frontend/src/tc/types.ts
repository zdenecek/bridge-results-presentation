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
}

export interface TcStanding {
    rankFrom: number;
    rankTo: number;
    participant: TcParticipant;
    score: number;
    /** Penalties and bonuses of the director, already in `score`. */
    adjustment: number;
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
    boards: TcHistoryBoard[];
}

export interface TcHistory {
    participant: TcParticipant;
    place: number;
    score: number;
    adjustment: number;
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
