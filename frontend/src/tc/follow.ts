import { computed, Ref } from "vue";
import { settings, setFollowedPair } from "@/settings";
import { Contract, Strain } from "@/model/Scoring";
import { tcBase } from "./fetchTc";
import { TcParticipant } from "./types";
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

const STRAINS: Strain[] = ["C", "D", "H", "S", "NT"];

/** Orders contracts by level and strain, pass first. */
export function contractRank(contract: Contract | "pass" | undefined): number | undefined {
    if (contract === undefined) return undefined;
    if (contract === "pass") return 0;
    return contract.level * 10 + STRAINS.indexOf(contract.strain) * 2 + contract.doubled / 2;
}
