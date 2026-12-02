import { onBeforeUnmount, reactive, ref, shallowRef, watch } from "vue";
import { RouteLocationRaw, useRoute } from "vue-router";
import PreborApi from "@/api/PreborApi";
import { formatDate, language, t } from "@/i18n";
import { localName } from "@/i18n/names";
import { fetchTc, tcBase, tcExport, TcExport } from "./fetchTc";
import { mapSettings } from "./mapTc";
import { TcEvent } from "./types";

/** Where an export belongs in this app: the page it links back to and the route names of its own pages. */
export interface TcSource {
    url: string;
    title: string;
    subtitle: string;
    back: { to: RouteLocationRaw; label: string };
    /** A competition's standings over all its rounds, shown as the first tab. */
    overall?: { to: RouteLocationRaw; label: string };
    /** Route params shared by all pages of this export. */
    params: Record<string, string>;
    routes: { standings: string; pair: string; boards: string; cross: string; matches: string };
}

const exports = new Map<string, TcExport>();

/** The export open on this page while TC reports it as live, and when it last changed. */
export const tcLive = reactive({ url: "", live: false, updated: null as Date | null });

function exportFor(url: string): TcExport {
    let tc = exports.get(url);
    if (!tc) {
        tc = tcExport(url);
        exports.set(url, tc);
    }
    return tc;
}

const rankings = new Map<string, ReturnType<typeof PreborApi.getRanking>>();

async function preborRound(slug: string, number: number): Promise<TcSource> {
    let request = rankings.get(slug);
    if (!request) {
        request = PreborApi.getRanking(slug);
        request.catch(() => rankings.delete(slug));
        rankings.set(slug, request);
    }
    const ranking = await request;
    // A round being played is not among the counted rounds yet, it is listed as live.
    const round = ranking.rounds.find((r) => r.number === number) ?? ranking.live.find((r) => r.number === number);
    if (!round?.url) throw new Error(`Round ${number} of ${slug} has no results`);
    const title = localName(language.value, ranking.title, ranking.title_en);
    return {
        url: round.url,
        title,
        subtitle: round.date ? t("common.roundDate", { n: number, date: formatDate(round.date) }) : t("common.round", { n: number }),
        back: { to: { name: "prebor-ranking", params: { slug } }, label: t("tc.backTo", { title }) },
        overall: { to: { name: "prebor-ranking", params: { slug } }, label: t("tc.overall") },
        params: { slug, round: String(number) },
        routes: { standings: "tc-prebor-round", pair: "tc-prebor-pair", boards: "tc-prebor-boards", cross: "tc-prebor-cross", matches: "tc-prebor-matches" },
    };
}

/** Resolves the export behind the current route and loads its settings. */
export function useTcSource() {
    const route = useRoute();
    const source = ref<TcSource>();
    const tc = shallowRef<TcExport>();
    const event = ref<TcEvent>();
    const state = ref<"loading" | "loaded" | "error">("loading");

    let timer: ReturnType<typeof setTimeout> | undefined;

    /**
     * While TC marks the event live, its settings are checked at TC's own interval; a new
     * DataVersion (or the end of live play) replaces the export, and every page reloads its files.
     */
    function scheduleRefresh() {
        clearTimeout(timer);
        const found = source.value;
        const current = event.value;
        tcLive.url = found?.url ?? "";
        tcLive.live = !!current?.live;
        if (!found || !current?.live) return;
        timer = setTimeout(async () => {
            try {
                const fresh = mapSettings(await fetchTc(tcBase(found.url), "settings"));
                if (!fresh.dataVersion || fresh.dataVersion !== current.dataVersion || !fresh.live) {
                    const next = tcExport(found.url);
                    exports.set(found.url, next);
                    event.value = await next.event();
                    tc.value = next;
                    tcLive.updated = new Date();
                }
            } catch (e) {
                console.error(e);
            }
            if (source.value === found) scheduleRefresh();
        }, current.refreshSeconds * 1000);
    }

    watch(() => [route.params.slug, route.params.round], async ([slug, round]) => {
        if (!slug || !round) return;
        state.value = "loading";
        try {
            const found = await preborRound(String(slug), Number(round));
            const loaded = exportFor(found.url);
            event.value = await loaded.event();
            source.value = found;
            tc.value = loaded;
            state.value = "loaded";
            scheduleRefresh();
        } catch (e) {
            console.error(e);
            state.value = "error";
        }
    }, { immediate: true });

    onBeforeUnmount(() => clearTimeout(timer));

    return { source, tc, event, state };
}
