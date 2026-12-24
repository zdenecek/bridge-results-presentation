import { onBeforeUnmount, reactive, ref, shallowRef, watch } from "vue";
import { RouteLocationRaw, useRoute, useRouter } from "vue-router";
import BavlnkaApi from "@/api/BavlnkaApi";
import PreborApi from "@/api/PreborApi";
import ResultsApi, { ResultsSection } from "@/api/ResultsApi";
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
    routes: { standings: string; pair: string; boards: string; cross: string; matches: string; match: string; sitting: string; butler?: string };
}

const exports = new Map<string, TcExport>();

/** The export open on this page while TC reports it as live, and when it last changed. */
export const tcLive = reactive({ url: "", live: false, updated: null as Date | null });

export function tcExportFor(url: string): TcExport {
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
        routes: { standings: "tc-prebor-round", pair: "tc-prebor-pair", boards: "tc-prebor-boards", cross: "tc-prebor-cross", matches: "tc-prebor-matches", match: "tc-prebor-match", sitting: "tc-prebor-sitting" },
    };
}

let bavlnkaRanking: ReturnType<typeof BavlnkaApi.getRanking> | undefined;

/** Bavlnka results published from Tournament Calculator; Giborg pages have no files to read. */
export function isTcUrl(url: string | null | undefined): url is string {
    return !!url && !/6f\.sk\//i.test(url);
}

/** The ranking holds only the latest Bavlnky; an older one is found on its season's results page. */
async function bavlnkaFromSeason(date: string): Promise<string | undefined> {
    const [year, month] = date.split("-").map(Number) as [number, number];
    const start = month >= 9 ? year : year - 1;
    const page = await ResultsApi.getPage(`${start}-${String((start + 1) % 100).padStart(2, "0")}`);
    const find = (sections: ResultsSection[]): string | undefined => {
        for (const section of sections) {
            const event = section.kind === "bavlnka" ? section.events?.find((e) => e.date === date) : undefined;
            const url = event?.url ?? find(section.children);
            if (url) return url;
        }
        return undefined;
    };
    return find(page.sections);
}

async function bavlnka(date: string): Promise<TcSource> {
    bavlnkaRanking ??= BavlnkaApi.getRanking();
    bavlnkaRanking.catch(() => { bavlnkaRanking = undefined; });
    const url = (await bavlnkaRanking).tournaments.find((x) => x.date === date)?.url ?? await bavlnkaFromSeason(date);
    if (!isTcUrl(url)) throw new Error(`Bavlnka ${date} has no Tournament Calculator results`);
    return {
        url,
        title: t("tc.bavlnkaTitle"),
        subtitle: formatDate(date),
        back: { to: { name: "bavlnka-ranking" }, label: t("tc.backTo", { title: t("tc.bavlnkaRanking") }) },
        overall: { to: { name: "bavlnka-ranking" }, label: t("tc.bavlnkaRanking") },
        params: { date },
        routes: { standings: "tc-bavlnka", pair: "tc-bavlnka-pair", boards: "tc-bavlnka-boards", cross: "tc-bavlnka-cross", matches: "tc-bavlnka-matches", match: "tc-bavlnka-match", sitting: "tc-bavlnka-sitting" },
    };
}

/** An event exported from Tournament Calculator: on our own site or on bridge.zdenektomis.eu. */
export function isTcExportUrl(url: string | null | undefined): url is string {
    return !!url && /vysledky\.bkpraha\.cz\/prezentace\/|bridge\.zdenektomis\.eu\/vysledky\//i.test(url);
}

const pages = new Map<string, ReturnType<typeof ResultsApi.getPage>>();

/** The export's folder name, such as `vanocni-skupinovka`, when it can stand in the address. */
function tcFolder(url: string): string | null {
    const folder = tcBase(url).split("/").filter(Boolean).pop()?.toLowerCase() ?? "";
    return /^[a-z0-9][a-z0-9-]*$/.test(folder) && !/^\d+$/.test(folder) ? folder : null;
}

/** How a results-page event appears in our addresses: its export's folder name, else its id. */
export function tcEventParam(event: { id: number; url: string | null }): string {
    return (event.url && tcFolder(event.url)) || String(event.id);
}

/** An event of a season's results page, such as the league, by its folder name or id. */
async function resultsEvent(season: string, key: string): Promise<TcSource> {
    let request = pages.get(season);
    if (!request) {
        request = ResultsApi.getPage(season);
        request.catch(() => pages.delete(season));
        pages.set(season, request);
    }
    const page = await request;
    let found: { section: ResultsSection; event: NonNullable<ResultsSection["events"]>[number] } | undefined;
    const walk = (sections: ResultsSection[]) => {
        for (const section of sections) {
            const event = section.events?.find((e) => /^\d+$/.test(key)
                ? e.id === Number(key)
                : isTcExportUrl(e.url) && tcFolder(e.url) === key);
            if (event && !found) found = { section, event };
            walk(section.children);
        }
    };
    walk(page.sections);
    if (!found || !isTcExportUrl(found.event.url)) throw new Error(`Event ${key} of ${season} has no Tournament Calculator results`);
    const { section, event } = found;
    const sectionTitle = localName(language.value, section.title, section.title_en);
    const eventTitle = event.title ? localName(language.value, event.title, event.title_en) : null;
    const back = season === page.seasons[0] ? { name: "home" } : { name: "results", params: { season } };
    return {
        url: event.url!,
        title: sectionTitle,
        subtitle: [eventTitle, event.date ? formatDate(event.date) : null].filter(Boolean).join(" · ") || season.replace("-", "/"),
        back: { to: back, label: t("common.allResults") },
        params: { season, event: tcEventParam(event) },
        routes: {
            standings: "tc-event", pair: "tc-event-pair", boards: "tc-event-boards", cross: "tc-event-cross",
            matches: "tc-event-matches", match: "tc-event-match", sitting: "tc-event-sitting", butler: "tc-event-butler",
        },
    };
}

/** The přebor round, Bavlnka or results-page event the current route points at. */
function sourceOf(params: Record<string, unknown>): Promise<TcSource> | undefined {
    if (params.slug && params.round) return preborRound(String(params.slug), Number(params.round));
    if (params.date) return bavlnka(String(params.date));
    if (params.season && params.event) return resultsEvent(String(params.season), String(params.event));
    return undefined;
}

/**
 * Resolves the export behind the current route and loads its settings. A projector polls even
 * before TC goes live, so it shows the round as soon as play starts.
 */
export function useTcSource(options: { poll?: boolean } = {}) {
    const route = useRoute();
    const router = useRouter();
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
        if (!found || !current || (!current.live && !options.poll)) return;
        timer = setTimeout(async () => {
            try {
                const fresh = mapSettings(await fetchTc(tcBase(found.url), "settings"));
                if (!fresh.dataVersion || fresh.dataVersion !== current.dataVersion || fresh.live !== current.live) {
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

    watch(() => [route.params.slug, route.params.round, route.params.date, route.params.event], async () => {
        const request = sourceOf(route.params);
        if (!request) return;
        state.value = "loading";
        try {
            const found = await request;
            // An old `/turnaj/{id}` address shows the event's own address instead.
            if (route.params.event && found.params.event && route.params.event !== found.params.event && route.name) {
                router.replace({ name: route.name, params: { ...route.params, ...found.params }, query: route.query, hash: route.hash });
                return;
            }
            const loaded = tcExportFor(found.url);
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
