import { formatNumber, language, t } from "@/i18n";
import { TcAdjustment, TcEvent, TcStanding } from "./types";

export function formatTcScore(event: TcEvent, value: number): string {
    const number = formatNumber(value, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    return event.scoring === "mp" ? `${number} %` : `${number} VP`;
}

export function formatTcRank(standing: Pick<TcStanding, "rankFrom" | "rankTo">): string {
    return standing.rankTo > standing.rankFrom ? `${standing.rankFrom}.–${standing.rankTo}.` : `${standing.rankFrom}.`;
}

/** A penalty or bonus with its sign and unit, e.g. "−0.25 VP". */
export function formatTcAdjustmentValue(event: TcEvent, value: number): string {
    const number = formatNumber(Math.abs(value), { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    return `${value < 0 ? "−" : "+"}${number} ${event.scoring === "mp" ? "%" : "VP"}`;
}

/** One line per adjustment, for a tooltip: "Round 4: −0.25 VP, slow play". */
export function tcAdjustmentsTitle(event: TcEvent, adjustments: TcAdjustment[], withRound = true): string | undefined {
    if (!adjustments.length) return undefined;
    return adjustments.map((a) => {
        const value = formatTcAdjustmentValue(event, a.value);
        const text = a.description ? `${value}, ${a.description}` : value;
        return withRound && a.round ? `${t("tc.adjustmentRound", { n: a.round })}: ${text}` : text;
    }).join("\n");
}

/** % on a board, IMPs with a sign. */
export function formatTcBoardResult(event: TcEvent, value: number): string {
    if (event.scoring === "mp") return formatNumber(value, { maximumFractionDigits: 0 });
    const number = formatNumber(value, { maximumFractionDigits: 2 });
    return value > 0 ? `+${number}` : number;
}

/** "17-20" or "1-4, 9-12" as board numbers. */
export function tcBoardRange(text: string): number[] {
    return text.split(/[,;]\s*/).flatMap((part) => {
        const m = /^(\d+)(?:-(\d+))?$/.exec(part.trim());
        if (!m) return [];
        const from = Number(m[1]);
        const to = Number(m[2] ?? m[1]);
        return Array.from({ length: Math.max(0, to - from + 1) }, (_, i) => from + i);
    });
}

/** The number a board was played as: the league plays boards 1–28 in every round. */
export function tcAsPlayed(event: TcEvent, board: number): number {
    const i = event.boards.indexOf(board);
    return (i >= 0 ? event.boardsAsPlayed[i] : undefined) ?? board;
}

/** Boards in the rounds they were played in, a new round where the numbering starts again. */
export function tcBoardGroups(event: TcEvent): { round: number; boards: number[] }[] {
    const groups: { round: number; boards: number[] }[] = [];
    let previous = Infinity;
    for (const board of event.boards) {
        const played = tcAsPlayed(event, board);
        if (played <= previous && (groups.length === 0 || played === 1)) groups.push({ round: groups.length + 1, boards: [] });
        groups[groups.length - 1]!.boards.push(board);
        previous = played;
    }
    return groups;
}

/** "19:15", the time a round starts. */
export function tcTime(iso: string): string {
    return new Date(iso).toLocaleTimeString(language.value === "en" ? "en-GB" : "cs-CZ", { hour: "2-digit", minute: "2-digit" });
}

/** TC estimates when later rounds start; only today's estimate is worth showing. */
export function tcStartToday(iso: string | null, now = new Date()): string | null {
    return iso && new Date(iso).toDateString() === now.toDateString() ? iso : null;
}
