import { computed, onBeforeUnmount, onMounted, Ref } from "vue";
import { useRoute, useRouter } from "vue-router";
import { t } from "@/i18n";
import { tcCurrentRound, tcNextSitting } from "./progress";
import { TcEvent, TcSitting } from "./types";
import { tcLive } from "./useTcSource";

/** The round being played, else the one about to start: what the players need to find their table. */
export function tcRoundToSit(event: TcEvent, sitting: TcSitting | null): number | undefined {
    const live = event.rounds.filter((r) => r.live).map((r) => r.round);
    if (live.length) return Math.max(...live);
    return tcNextSitting(event, sitting)?.round ?? tcCurrentRound(event) ?? undefined;
}

/** The round in the address, or `fallback`; the arrow keys step to the round before or after. */
export function useProjectorRound(fallback: Ref<number | undefined>, rounds: Ref<number[]>) {
    const route = useRoute();
    const router = useRouter();
    const round = computed(() => Number(route.params.kolo) || fallback.value);

    function onKey(e: KeyboardEvent) {
        if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
        const list = rounds.value;
        const i = list.indexOf(round.value ?? -1);
        const next = list[i + (e.key === "ArrowRight" ? 1 : -1)];
        if (next !== undefined) void router.replace({ name: route.name!, params: { ...route.params, kolo: String(next) } });
    }
    onMounted(() => window.addEventListener("keydown", onKey));
    onBeforeUnmount(() => window.removeEventListener("keydown", onKey));
    return round;
}

/** "aktualizováno v 19:42", once a live round has changed on screen. */
export const projectorFooter = computed(() => tcLive.updated
    ? t("tc.liveUpdated", { time: tcLive.updated.toLocaleTimeString("cs-CZ", { hour: "2-digit", minute: "2-digit" }) })
    : "");
