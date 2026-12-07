import { JackPbn, parseJackPbn } from "@/parse/JackPbnParser";
import { JACK_FILE } from "./jack";
import { mapBoard, mapButler, mapHistory, mapRound, mapSegment, mapSettings, mapSitting, mapStandings, mapVpTable } from "./mapTc";
import { TcBoard, TcButlerRow, TcEvent, TcHistory, TcRound, TcSegment, TcSitting, TcStanding, TcVpStep } from "./types";

type FetchFn = (url: string, init?: RequestInit) => Promise<Response>;

export class TcFileMissing extends Error {}

/** The export's folder: drops the `#…` state of TC's page and a file name such as `index.html`. */
export function tcBase(url: string): string {
    let base = url.replace(/[?#].*$/, "");
    if (/\/[^/]+\.[a-z0-9]+$/i.test(base)) base = base.replace(/[^/]+$/, "");
    return base.endsWith("/") ? base : base + "/";
}

async function gunzip(bytes: Uint8Array): Promise<Uint8Array> {
    // Missing from the DOM types of TypeScript 4.5.
    const Decompression = (globalThis as unknown as {
        DecompressionStream?: new (format: "gzip") => TransformStream<Uint8Array, Uint8Array>;
    }).DecompressionStream;
    if (!Decompression) throw new Error("Tento prohlížeč neumí rozbalit výsledky z Tournament Calculatoru");
    const stream = new Blob([bytes]).stream().pipeThrough(new Decompression("gzip"));
    return new Uint8Array(await new Response(stream).arrayBuffer());
}

/** Accepts gzip or plain JSON; a server may already have unpacked a `.gz` through Content-Encoding. */
export async function parseTcBytes(bytes: Uint8Array): Promise<unknown> {
    const plain = bytes[0] === 0x1f && bytes[1] === 0x8b ? await gunzip(bytes) : bytes;
    return JSON.parse(new TextDecoder("utf-8").decode(plain).replace(/^\uFEFF/, ""));
}

/** One file of the export by its name without extension, e.g. `results` or `p12`. Old exports have only `.json`. */
/** Exports found to have only plain `.json`, so their other files are asked for that way first. */
const plainExports = new Set<string>();

export async function fetchTc(base: string, name: string, fetchFn: FetchFn = fetch): Promise<unknown> {
    const files = [`${name}.json.gz`, `${name}.json`];
    if (plainExports.has(base)) files.reverse();
    let failure: unknown;
    let missing = false;
    for (const file of files) {
        let response: Response;
        try {
            response = await fetchFn(base + file, { cache: "no-cache" });
        } catch (e) {
            // A server that sends CORS headers only with found files makes a missing one look like a network error.
            failure ??= e;
            continue;
        }
        if (response.status === 404) {
            missing = true;
            continue;
        }
        if (!response.ok) throw new Error(`${file}: HTTP ${response.status}`);
        if (!file.endsWith(".gz")) plainExports.add(base);
        return parseTcBytes(new Uint8Array(await response.arrayBuffer()));
    }
    throw missing || !failure ? new TcFileMissing(`${base}${name}.json.gz`) : failure;
}

/** A text file of the export, or null when there is none. */
export async function fetchTcText(base: string, file: string, fetchFn: FetchFn = fetch): Promise<string | null> {
    const response = await fetchFn(base + file, { cache: "no-cache" });
    if (response.status === 404) return null;
    if (!response.ok) throw new Error(`${file}: HTTP ${response.status}`);
    const bytes = new Uint8Array(await response.arrayBuffer());
    const plain = bytes[0] === 0x1f && bytes[1] === 0x8b ? await gunzip(bytes) : bytes;
    return new TextDecoder("utf-8").decode(plain).replace(/^\uFEFF/, "");
}

export interface TcExport {
    base: string;
    event(): Promise<TcEvent>;
    standings(): Promise<TcStanding[]>;
    history(participant: number): Promise<TcHistory>;
    board(board: number): Promise<TcBoard>;
    round(session: number, round: number): Promise<TcRound>;
    vpTable(): Promise<TcVpStep[]>;
    /** Teams: one part of a match, board by board. */
    segment(table: string, session: number, round: number, segment: number): Promise<TcSegment>;
    butler(index: number): Promise<TcButlerRow[]>;
    /** Who sits where in each round of a session; null when TC did not export it. */
    sitting(session: number): Promise<TcSitting | null>;
    /** Jack's games with bidding and play, when someone uploaded them; null otherwise. */
    jack(): Promise<JackPbn | null>;
    /** Forgets downloaded files, for reloading a live event. */
    clear(): void;
}

export function tcExport(url: string, fetchFn: FetchFn = fetch): TcExport {
    const base = tcBase(url);
    let cache = new Map<string, Promise<unknown>>();
    let jack: Promise<JackPbn | null> | undefined;
    const load = <T>(name: string, map: (raw: unknown) => T): Promise<T> => {
        let file = cache.get(name);
        if (!file) {
            file = fetchTc(base, name, fetchFn);
            file.catch(() => cache.delete(name));
            cache.set(name, file);
        }
        return file.then(map);
    };
    return {
        base,
        event: () => load("settings", mapSettings),
        standings: () => load("results", mapStandings),
        history: (participant) => load(`h${participant}`, mapHistory),
        board: (board) => load(`p${board}`, (raw) => mapBoard(raw, board)),
        round: (session, round) => load(`o${session}-${round}`, mapRound),
        vpTable: () => load("vp", mapVpTable),
        segment: (table, session, round, segment) => load(`s${table}-${session}-${round}-${segment}`, mapSegment),
        butler: (index) => load(`butler${index}`, mapButler),
        sitting: (session) => load(`sitting${session}`, mapSitting).catch(() => null),
        jack: () => {
            jack ??= fetchTcText(base, JACK_FILE, fetchFn)
                .then((text) => text ? parseJackPbn(text) : null)
                .catch(() => null);
            return jack;
        },
        clear: () => { cache = new Map(); jack = undefined; },
    };
}
