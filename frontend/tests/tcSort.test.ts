import { describe, expect, it } from "vitest";
import { contractRank } from "@/tc/follow";
import { useSort } from "@/tc/useSort";

describe("sortable TC tables", () => {
    const rows = [
        { name: "Čech", score: 50 },
        { name: "Adam", score: undefined },
        { name: "Bárta", score: 70 },
    ];

    it("sorts numbers from the highest, then reverses, then restores", () => {
        const sort = useSort(() => rows, { score: (r) => r.score, name: (r) => r.name });
        sort.toggle("score");
        expect(sort.sorted.value.map((r) => r.name)).toEqual(["Bárta", "Čech", "Adam"]);
        expect(sort.state("score")).toBe("desc");
        sort.toggle("score");
        expect(sort.sorted.value.map((r) => r.name)).toEqual(["Čech", "Bárta", "Adam"]);
        sort.toggle("score");
        expect(sort.sorted.value).toBe(rows);
        expect(sort.state("score")).toBeUndefined();
    });

    it("sorts text alphabetically in Czech first", () => {
        const sort = useSort(() => rows, { name: (r) => r.name });
        sort.toggle("name");
        expect(sort.sorted.value.map((r) => r.name)).toEqual(["Adam", "Bárta", "Čech"]);
    });

    it("orders contracts by level, strain and doubling", () => {
        const ranks = [
            contractRank({ level: 4, strain: "S", doubled: 0 }),
            contractRank("pass"),
            contractRank({ level: 3, strain: "NT", doubled: 0 }),
            contractRank({ level: 4, strain: "H", doubled: 1 }),
            contractRank({ level: 4, strain: "S", doubled: 1 }),
        ];
        expect([...ranks].sort((a, b) => a! - b!)).toEqual([ranks[1], ranks[2], ranks[3], ranks[0], ranks[4]]);
    });
});
