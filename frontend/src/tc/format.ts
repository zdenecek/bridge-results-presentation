import { formatNumber } from "@/i18n";
import { TcEvent, TcStanding } from "./types";

export function formatTcScore(event: TcEvent, value: number): string {
    const number = formatNumber(value, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    return event.scoring === "mp" ? `${number} %` : `${number} VP`;
}

export function formatTcRank(standing: Pick<TcStanding, "rankFrom" | "rankTo">): string {
    return standing.rankTo > standing.rankFrom ? `${standing.rankFrom}.–${standing.rankTo}.` : `${standing.rankFrom}.`;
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
