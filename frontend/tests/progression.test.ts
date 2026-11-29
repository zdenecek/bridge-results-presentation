import { describe, expect, it } from "vitest";
import { Tournament, TournamentData } from "@/model/Tournament";
import { computeProgression, formatPlaces } from "@/utils/progression";

const pair = (id: number, a: string, b: string) => ({ id, title: `${a} - ${b}`, players: [{ name: a, id: a }, { name: b, id: b }] });

// A1 (1, 2) over A2 (3, 4); round 1 ends 1 > 2 and 3 > 4.
const autumn = {
    title: "Podzim",
    totalRounds: 1,
    groups: [{ name: "A1", players: [1, 2] }, { name: "A2", players: [3, 4] }],
    players: { 1: pair(1, "a", "b"), 2: pair(2, "c", "d"), 3: pair(3, "e", "f"), 4: pair(4, "g", "h") },
    rotations: { "1": { "1": { ns: 1, ew: 2 }, "2": { ns: 3, ew: 4 } } },
    rounds: {
        "1": {
            boardResults: [
                { status: "played", deal: 1, ns: 1, ew: 2, contract: "3NT", declarer: "S", result: "=", points: 400, res_ns: 5, res_ew: -5 },
                { status: "played", deal: 1, ns: 3, ew: 4, contract: "3NT", declarer: "S", result: "=", points: 400, res_ns: 5, res_ew: -5 },
            ],
        },
    },
} as unknown as TournamentData;

// The winner of A2 goes up, the last of A1 down with a new partner, pair 4 leaves and a new pair comes.
const winter = {
    title: "Zima",
    previous: "podzim",
    totalRounds: 1,
    groups: [{ name: "A1", players: [1, 2] }, { name: "A2", players: [3, 4] }],
    players: { 1: pair(1, "a", "b"), 2: pair(2, "e", "f"), 3: pair(3, "c", "x"), 4: pair(4, "y", "z") },
    rotations: { "1": { "1": { ns: 1, ew: 2 }, "2": { ns: 3, ew: 4 } } },
    rounds: { "1": { boardResults: [] } },
} as unknown as TournamentData;

describe("progression between cycles", () => {
    it("finds where each pair went by the players it kept", () => {
        const p = computeProgression(new Tournament(autumn), new Tournament(winter));
        const moves = p.levels.flat().flatMap((g) => g.moves.map((m) => [m.title, m.place, m.kind, m.to]));
        expect(moves).toEqual([
            ["a - b", 1, "stay", "A1"],
            ["c - d", 2, "down", "A2"],
            ["e - f", 1, "up", "A1"],
            ["g - h", 2, "left", undefined],
        ]);
        expect(p.flows).toEqual([
            { from: "A1", to: "A2", kind: "down", places: [2] },
            { from: "A2", to: "A1", kind: "up", places: [1] },
        ]);
        expect(p.newcomers).toEqual([{ title: "y - z", group: "A2" }]);
    });

    it("writes runs of places as ranges", () => {
        expect(formatPlaces([4, 1, 2, 3])).toBe("1.–4.");
        expect(formatPlaces([6, 4])).toBe("4., 6.");
        expect(formatPlaces([2, 3, 5])).toBe("2.–3., 5.");
    });
});
