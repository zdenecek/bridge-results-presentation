import { reactive, watch } from "vue";
import { useRoute } from "vue-router";
import { Pair, PairNumber } from "@/model/modelTypes";
import { Tournament } from "@/model/Tournament";

const STORAGE_KEY = "settings";

export type ResultsOrder = "score" | "table";
export type ThemeChoice = "auto" | "light" | "dark";

export interface Settings {
    /** The pair followed in each tournament, by the tournament's address. */
    followPairs: Record<string, PairNumber>;
    /** ČBS number of the player followed in every skupinovka. */
    followPlayer: string;
    showHcp: boolean;
    /** The double dummy table and the minimax beside each deal. */
    showDd: boolean;
    resultsOrder: ResultsOrder;
    /** "auto" follows the device. */
    theme: ThemeChoice;
    /** Tables of Tournament Calculator's stand-in robot pairs on the boards. */
    showRobots: boolean;
    /** Robot tables in one table with the players' instead of their own. */
    robotsTogether: boolean;
    /** Jack's matches in the round results; off unless asked for. */
    showRobotMatches: boolean;
    /** On a phone, NS and EW one under the other in one column. */
    compactPairs: boolean;
    /** The frequency summary under a board's results. */
    showFrequency: boolean;
}

function defaults(): Settings {
    return { followPairs: {}, followPlayer: "", showHcp: false, showDd: true, resultsOrder: "score", theme: "auto", showRobots: true, robotsTogether: false, showRobotMatches: false, compactPairs: true, showFrequency: true };
}

function read(): Settings {
    try {
        const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}");
        return { ...defaults(), ...stored };
    } catch {
        return defaults();
    }
}

export const settings = reactive<Settings>(read());

watch(settings, (value) => {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(value));
    } catch {
        // Blocked storage: the settings last until the page is reloaded.
    }
}, { deep: true });

export function followedPair(tournament: string): PairNumber | undefined {
    return settings.followPairs[tournament];
}

export function setFollowedPair(tournament: string, pair: PairNumber | undefined) {
    if (pair === undefined) delete settings.followPairs[tournament];
    else settings.followPairs[tournament] = pair;
}

export function resetFollowing() {
    settings.followPairs = {};
    settings.followPlayer = "";
}

/** A pair is followed when it is the one chosen in this tournament or the followed player plays in it. */
export function isFollowed(tournament: string, pair: Pair | undefined): boolean {
    if (!pair) return false;
    if (settings.followPairs[tournament] === pair.id) return true;
    return !!settings.followPlayer && pair.players.some((p) => p.id === settings.followPlayer);
}

/** For the tables of the tournament on the current page: whether a pair number is followed. */
export function useFollowed(tournament: () => Tournament | undefined) {
    const route = useRoute();
    return (pair: PairNumber | undefined) =>
        pair !== undefined && isFollowed(String(route.params.tournament), tournament()?.getPair(pair));
}
