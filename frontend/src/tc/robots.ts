import { TcBoard, TcBoardRow, TcEvent } from "./types";

/**
 * TC adds tables of stand-in "Robot" pairs to the TOP and IMP exports. They are not participants
 * of the event, so they have no scorecard and no place. The sit-out row of the pair with a bye
 * is left out altogether.
 */
export function splitRobots(board: TcBoard, event: TcEvent): { field: TcBoardRow[]; robots: TcBoardRow[] } {
    const known = new Set(event.participants);
    const field: TcBoardRow[] = [];
    const robots: TcBoardRow[] = [];
    for (const row of board.rows) {
        const all = [...row.ns, ...row.ew];
        if (all.some((p) => p.sitOut)) continue;
        (all.some((p) => known.has(p.number)) ? field : robots).push(row);
    }
    const byScore = (a: TcBoardRow, b: TcBoardRow) => (b.score?.nsScore ?? -Infinity) - (a.score?.nsScore ?? -Infinity);
    return { field: field.sort(byScore), robots: robots.sort(byScore) };
}
