import { Tournament } from "@/model/Tournament";
import { Pair, PairNumber } from "@/model/modelTypes";
import { groupRows } from "./groupRows";

export type MoveKind = "up" | "down" | "side" | "stay" | "left";

export type PairMove = {
  pair: PairNumber;
  title: string;
  place: number;
  rank: string;
  from: string;
  to?: string;
  /** The pair's number in the later cycle. */
  nextPair?: PairNumber;
  kind: MoveKind;
};

export type GroupFlow = { from: string; to: string; kind: MoveKind; places: number[] };

export type Progression = {
  /** Groups of the earlier cycle by level, as `groupRows` lays them out, each with its pairs in final order. */
  levels: { name: string; moves: PairMove[] }[][];
  /** Moves between two groups added up, with the places they came from. */
  flows: GroupFlow[];
  /** Pairs of the later cycle that did not play the earlier one. */
  newcomers: { title: string; group: string }[];
};

function playerKeys(pair: Pair): string[] {
  return pair.players.map((p) => p.id ? `#${p.id}` : p.name.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase());
}

/**
 * Where each pair of a finished cycle went in the next one, found by the players they share
 * (a pair may change a player between cycles).
 */
export function computeProgression(prev: Tournament, next: Tournament): Progression {
  const prevPairs = [...prev.players.values()].filter((p) => !p.isBye && prev.getPairGroup(p.id));
  const nextPairs = [...next.players.values()].filter((p) => !p.isBye && next.getPairGroup(p.id));

  const candidates = prevPairs.flatMap((a) => {
    const keys = new Set(playerKeys(a));
    return nextPairs.map((b) => ({ a: a.id, b: b.id, shared: playerKeys(b).filter((k) => keys.has(k)).length }));
  }).filter((c) => c.shared > 0).sort((x, y) => y.shared - x.shared);

  const target = new Map<PairNumber, PairNumber>();
  const taken = new Set<PairNumber>();
  for (const c of candidates) {
    if (target.has(c.a) || taken.has(c.b)) continue;
    target.set(c.a, c.b);
    taken.add(c.b);
  }

  const levelOf = new Map<string, number>();
  groupRows(prev.groups).forEach((row, level) => row.forEach(({ group }) => levelOf.set(group.name, level)));
  groupRows(next.groups).forEach((row, level) => row.forEach(({ group }) => {
    if (!levelOf.has(group.name)) levelOf.set(group.name, level);
  }));

  const results = prev.getPairResults();
  const levels = groupRows(prev.groups).map((row) => row.map(({ group }) => {
    const ordered = group.players
      .map((pair) => ({ pair, result: results.get(pair) }))
      .sort((x, y) => (x.result?.rank.rank ?? 99) - (y.result?.rank.rank ?? 99));
    const moves = ordered.map(({ pair, result }, index): PairMove => {
      const nextPair = target.get(pair);
      const to = nextPair === undefined ? undefined : next.getPairGroup(nextPair)?.name;
      const kind: MoveKind = to === undefined ? "left"
        : to === group.name ? "stay"
        : (levelOf.get(to) ?? 0) < (levelOf.get(group.name) ?? 0) ? "up"
        : (levelOf.get(to) ?? 0) > (levelOf.get(group.name) ?? 0) ? "down"
        : "side";
      return {
        pair,
        title: prev.getPair(pair)?.title ?? "",
        place: index + 1,
        rank: result?.rank.toString() ?? `${index + 1}.`,
        from: group.name,
        to,
        nextPair,
        kind,
      };
    });
    return { name: group.name, moves };
  }));

  const flows: GroupFlow[] = [];
  for (const move of levels.flat().flatMap((g) => g.moves)) {
    if (!move.to || move.kind === "stay") continue;
    const flow = flows.find((f) => f.from === move.from && f.to === move.to);
    if (flow) flow.places.push(move.place);
    else flows.push({ from: move.from, to: move.to, kind: move.kind, places: [move.place] });
  }

  const newcomers = nextPairs
    .filter((p) => !taken.has(p.id))
    .map((p) => ({ title: p.title, group: next.getPairGroup(p.id)!.name }));

  return { levels, flows, newcomers };
}

/** "1.–4." for consecutive places, "4., 6." otherwise. */
export function formatPlaces(places: number[]): string {
  const sorted = [...places].sort((a, b) => a - b);
  const parts: string[] = [];
  for (let i = 0; i < sorted.length; i++) {
    let j = i;
    while (j + 1 < sorted.length && sorted[j + 1] === sorted[j]! + 1) j++;
    parts.push(j > i ? `${sorted[i]}.–${sorted[j]}.` : `${sorted[i]}.`);
    i = j;
  }
  return parts.join(", ");
}
