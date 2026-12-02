import { SessionLine } from "@/model/PostponedSession";
import { formatContract } from "@/model/Scoring";
import { JackPbn } from "@/parse/JackPbnParser";
import { TcBoard, TcBoardRow, TcEvent } from "./types";

/** Jack's own file with bidding and play, uploaded by hand next to TC's files. */
export const JACK_FILE = "jack.pbn";

/**
 * The robot tables come from Jack through pbn2bws: table B1 has Jack's first game of each board,
 * B2 the second and so on. A game is only returned when it is the same contract, declarer and
 * score as the table, so a file of another round gives nothing rather than wrong play.
 */
export function jackGame(jack: JackPbn, board: number, row: TcBoardRow): SessionLine | undefined {
    const n = Number(/(\d+)$/.exec(row.table)?.[1]);
    if (!n || !row.score) return undefined;
    const game = jack.field.filter((line) => line.deal === board)[n - 1];
    const { contract, declarer, nsScore } = row.score;
    if (!game || !contract || formatContract(contract) !== game.contract) return undefined;
    // A passed-out board has no play, Jack's file keeps no auction for it either.
    if (contract === "pass") return { ...game, auction: game.auction ?? "p p p p", play: game.play ?? "" };
    if (!game.play || !game.auction || declarer !== game.declarer || nsScore !== game.points) return undefined;
    return game;
}

function fileName(name: string): string {
    return (name.replace(/[\\/:*?"<>|]/g, "").trim() || "boards") + ".pbn";
}

/** A PBN of the boards as TC builds it for its own download: its header, then each board. */
export function tcPbn(event: TcEvent, boards: TcBoard[], suffix = ""): { name: string; text: string } {
    const header = event.pbnHeader ?? "% PBN 2.1\r\n% EXPORT";
    const fragments = boards.map((b) => b.pbn.trim()).filter(Boolean);
    return {
        name: fileName(event.name + suffix),
        text: `${header.trimEnd()}\r\n\r\n${fragments.join("\r\n\r\n")}\r\n`,
    };
}

/** Robot pairs are Jack; with Jack's file, also the convention card it played at that table. */
export function jackName(system: string | undefined): string {
    return system ? `Jack (${system})` : "Jack";
}

/** Jack's convention cards at a robot table, from its game of the first board of the round. */
export function jackSystems(jack: JackPbn | null | undefined, board: number | undefined, table: string): { ns?: string; ew?: string } {
    const n = Number(/(\d+)$/.exec(table)?.[1]);
    if (!jack || !board || !n) return {};
    const game = jack.field.filter((line) => line.deal === board)[n - 1];
    return { ns: game?.systemNS, ew: game?.systemEW };
}
