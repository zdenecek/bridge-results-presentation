import { Ref, shallowRef, watch } from "vue";
import { TcExport } from "./fetchTc";
import { TcEvent, TcSitting } from "./types";

/** The event's sitting, reloaded with the export; null when TC did not export one. */
export function useTcSitting(tc: Ref<TcExport | undefined>, event: Ref<TcEvent | undefined>) {
    const sitting = shallowRef<TcSitting | null>(null);
    const state = shallowRef<"loading" | "loaded">("loading");
    watch(tc, async (loaded) => {
        if (!loaded || !event.value) return;
        const session = event.value.rounds[0]?.session ?? 1;
        sitting.value = await loaded.sitting(session);
        state.value = "loaded";
    }, { immediate: true });
    return { sitting, state };
}
