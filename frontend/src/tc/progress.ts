import { impsForDifference, trimmedDatum } from "@/model/Scoring";
import { TcBoard, TcEvent, TcHistory, TcSitting, TcSittingRound } from "./types";

export interface TcStandingAfter {
    round: number;
    /** VP so far, or the average % so far. */
    total: number;
    place: number;
    /** Last place shared with this one, when several pairs have the same total. */
    placeTo: number;
}

/**
 * The standings after every round, from the pairs' histories. In VP the rounds and the director's
 * adjustments add up; in % it is the average of all boards played so far.
 */
export function standingsByRound(histories: TcHistory[], event: TcEvent): Map<number, TcStandingAfter[]> {
    const rounds = [...new Set(histories.flatMap((h) => h.rounds.map((r) => r.round)))].sort((a, b) => a - b);
    const totals = new Map<number, { sum: number; boards: number }>();
    const result = new Map<number, TcStandingAfter[]>();

    // TC's round results already hold the round's penalties when they add up to the total.
    const addAdjustments = new Map(histories.map((h) => {
        const sum = h.rounds.reduce((acc, r) => acc + r.result, 0);
        return [h.participant.number, Math.abs(sum - h.score) > 0.005] as const;
    }));

    for (const round of rounds) {
        for (const h of histories) {
            const t = totals.get(h.participant.number) ?? { sum: 0, boards: 0 };
            for (const r of h.rounds.filter((r) => r.round === round)) {
                if (event.scoring === "imp") {
                    t.sum += r.result + (addAdjustments.get(h.participant.number) ? r.adjustment : 0);
                    continue;
                }
                // A bye is scored afterwards with the pair's own average, it does not move it.
                const played = r.boards.filter((b) => b.score.artificial !== "SIT-OUT");
                t.sum += played.reduce((sum, b) => sum + b.result, 0);
                t.boards += played.length;
            }
            totals.set(h.participant.number, t);
        }
        const values = histories.map((h) => {
            const t = totals.get(h.participant.number)!;
            const total = event.scoring === "mp" ? (t.boards ? t.sum / t.boards : 0) : t.sum;
            return { pair: h.participant.number, total: Math.round(total * 100) / 100 };
        });
        for (const v of values) {
            const place = values.filter((o) => o.total > v.total).length + 1;
            const placeTo = place + values.filter((o) => o.total === v.total).length - 1;
            const list = result.get(v.pair) ?? [];
            list.push({ round, total: v.total, place, placeTo });
            result.set(v.pair, list);
        }
    }
    return result;
}

/**
 * The IMP datum of a board. Newer TC versions export it as the board average; for older exports
 * it is rebuilt as the trimmed average of all scores, and only kept when it gives exactly TC's
 * IMPs at every table.
 */
export function tcDatum(board: TcBoard): number | undefined {
    if (board.nsAverage !== undefined) return board.nsAverage;
    const scored = board.rows.filter((r) => r.score && !r.score.artificial && !r.score.weighted && r.score.nsScore !== undefined);
    const datum = trimmedDatum(scored.map((r) => r.score!.nsScore!));
    if (datum === undefined) return undefined;
    return scored.every((r) => impsForDifference(r.score!.nsScore! - datum) === r.nsResult) ? datum : undefined;
}

const allHistories = new WeakMap<object, Promise<TcHistory[]>>();

/** Every pair's history of one export, downloaded once; pairs whose file is missing are left out. */
export function loadHistories(tc: { history(n: number): Promise<TcHistory> }, event: TcEvent): Promise<TcHistory[]> {
    let all = allHistories.get(tc);
    if (!all) {
        all = Promise.all(event.participants.map((n) => tc.history(n).catch(() => null)))
            .then((list) => list.filter((h): h is TcHistory => h !== null && !h.participant.sitOut));
        allHistories.set(tc, all);
    }
    return all;
}

/** The league lists every round in advance: a round counts once played or while it is being played. */
export function isRoundPlayed(event: TcEvent, round: number): boolean {
    if (event.rounds.some((r) => r.round === round && r.live)) return true;
    return event.lastPlayedRound === null || round <= event.lastPlayedRound;
}

/** The round being played now, or else the last one played. */
export function tcCurrentRound(event: TcEvent): number | null {
    const live = event.rounds.filter((r) => r.live).map((r) => r.round);
    if (live.length) return Math.max(...live);
    return event.lastPlayedRound;
}

/** The first round of the sitting still to come, if the event goes on. */
export function tcNextSitting(event: TcEvent, sitting: TcSitting | null): TcSittingRound | undefined {
    const current = tcCurrentRound(event) ?? 0;
    return sitting?.rounds.filter((r) => r.round > current).sort((a, b) => a.round - b.round)[0];
}
