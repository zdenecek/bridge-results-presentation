import { computed, reactive, Ref } from "vue";
import { settings, setFollowedPair } from "@/settings";
import { Contract, Strain } from "@/model/Scoring";
import { tcBase, TcExport } from "./fetchTc";
import { TcBoardRow, TcEvent, TcParticipant, TcRoom } from "./types";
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
 * Teams: a followed player is in only one room of the team's match, or in neither. The board files
 * name the teams; who sat in each room comes from the match's segment files.
 */
export function useTcPlayerSeats(tc: Ref<TcExport | undefined>, event: Ref<TcEvent | undefined>) {
    const rooms = reactive(new Map<string, { open: boolean; closed: boolean } | null>());

    const key = (r: TcBoardRow) => `${r.table}-${r.session}-${r.round}-${r.segment}`;
    const teamOf = (r: TcBoardRow) => [...r.ns, ...r.ew].find((p) => hasPlayer(p, settings.followPlayer));

    function load(rows: TcBoardRow[]) {
        const loaded = tc.value;
        if (!loaded || event.value?.kind !== "teams" || !settings.followPlayer) return;
        for (const r of rows) {
            if (r.segment === undefined || !teamOf(r) || !event.value.segmentTables.includes(r.table) || rooms.has(key(r))) continue;
            const k = key(r);
            const player = settings.followPlayer;
            rooms.set(k, null);
            const sat = (room: TcRoom) => hasPlayer(room.ns, player) || hasPlayer(room.ew, player);
            loaded.segment(r.table, r.session, r.round, r.segment)
                .then((s) => rooms.set(k, { open: sat(s.open), closed: sat(s.closed) }))
                .catch(() => rooms.delete(k));
        }
    }

    /** Whether the player sat at the row's table; undefined leaves it to the team. */
    function sat(r: TcBoardRow, followedTeam: number | undefined): boolean | undefined {
        if (event.value?.kind !== "teams" || !settings.followPlayer || r.segment === undefined) return undefined;
        if ([...r.ns, ...r.ew].some((p) => p.number === followedTeam) || !teamOf(r)) return undefined;
        if (!rooms.has(key(r))) return undefined;
        const seats = rooms.get(key(r));
        return !!seats && (r.openRoom ? seats.open : seats.closed);
    }

    return { load, sat };
}

const STRAINS: Strain[] = ["C", "D", "H", "S", "NT"];

/** Orders contracts by level and strain, pass first. */
export function contractRank(contract: Contract | "pass" | undefined): number | undefined {
    if (contract === undefined) return undefined;
    if (contract === "pass") return 0;
    return contract.level * 10 + STRAINS.indexOf(contract.strain) * 2 + contract.doubled / 2;
}
