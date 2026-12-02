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
