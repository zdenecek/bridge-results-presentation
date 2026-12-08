import { computed, reactive, Ref } from "vue";
import { settings, setFollowedPair } from "@/settings";
import { Contract, Strain } from "@/model/Scoring";
import { tcBase, TcExport } from "./fetchTc";
import { TcBoardRow, TcEvent, TcParticipant, TcRoom, TcSegment } from "./types";
import { TcSource } from "./useTcSource";

/**
 * The pair followed in this export, and the player followed everywhere by ČBS number, as on the
 * skupinovka pages.
 */
export function useTcFollow(source: Ref<TcSource | undefined>) {
    const key = computed(() => source.value ? `tc:${tcBase(source.value.url)}` : "");
    const followed = computed(() => key.value ? settings.followPairs[key.value] : undefined);

    function isFollowed(p: TcParticipant | undefined): boolean {
        if (!p || p.sitOut) return false;
        if (followed.value === p.number) return true;
        return !!settings.followPlayer && p.people.some((x) => x.cbsId !== undefined && String(x.cbsId) === settings.followPlayer);
    }

    function toggle(pair: number) {
        if (key.value) setFollowedPair(key.value, followed.value === pair ? undefined : pair);
    }

    return { followed, isFollowed, toggle };
}

const hasPlayer = (p: TcParticipant, player: string) => p.people.some((x) => x.cbsId !== undefined && String(x.cbsId) === player);

/**
 * Teams: the board files name the teams; who sat in each room comes from the match's segment files.
 * A followed player is in only one room of the team's match, or in neither.
 */
export function useTcPlayerSeats(tc: Ref<TcExport | undefined>, event: Ref<TcEvent | undefined>) {
    const segments = reactive(new Map<string, TcSegment | null>());

    const key = (r: TcBoardRow) => `${r.table}-${r.session}-${r.round}-${r.segment}`;
    const teamOf = (r: TcBoardRow) => [...r.ns, ...r.ew].find((p) => hasPlayer(p, settings.followPlayer));

    function load(rows: TcBoardRow[]) {
        const loaded = tc.value;
        if (!loaded || event.value?.kind !== "teams") return;
        for (const r of rows) {
            if (r.segment === undefined || !event.value.segmentTables.includes(r.table) || segments.has(key(r))) continue;
            const k = key(r);
            segments.set(k, null);
            loaded.segment(r.table, r.session, r.round, r.segment)
                .then((s) => segments.set(k, s))
                .catch(() => segments.delete(k));
        }
    }

    /** The pairs that sat at the row's table, once the segment file is loaded. */
    function room(r: TcBoardRow): TcRoom | undefined {
        if (r.segment === undefined) return undefined;
        const s = segments.get(key(r));
        return s ? (r.openRoom ? s.open : s.closed) : undefined;
    }

    /** Whether the player sat at the row's table; undefined leaves it to the team. */
    function sat(r: TcBoardRow, followedTeam: number | undefined): boolean | undefined {
        if (event.value?.kind !== "teams" || !settings.followPlayer || r.segment === undefined) return undefined;
        if ([...r.ns, ...r.ew].some((p) => p.number === followedTeam) || !teamOf(r)) return undefined;
        if (!segments.has(key(r))) return undefined;
        const seats = room(r);
        return !!seats && (hasPlayer(seats.ns, settings.followPlayer) || hasPlayer(seats.ew, settings.followPlayer));
    }

    return { load, sat, room };
}

const STRAINS: Strain[] = ["C", "D", "H", "S", "NT"];

/** Orders contracts by level and strain, pass first. */
export function contractRank(contract: Contract | "pass" | undefined): number | undefined {
    if (contract === undefined) return undefined;
    if (contract === "pass") return 0;
    return contract.level * 10 + STRAINS.indexOf(contract.strain) * 2 + contract.doubled / 2;
}
