import {
    createRouter,
    createWebHistory,
    RouteLocationNormalized,
    RouteRecordRaw,
} from "vue-router";
import { applyRouteLanguage, t } from "@/i18n";
import TournamentView from "../views/TournamentView.vue";

import TournamentResultsView from "../views/TournamentResultsView.vue";
import PairResultsView from "../views/PairResultsView.vue";

import RoundResultsView from "../views/RoundResultsView.vue";
import RoundsResultsView from "../views/RoundsResultsView.vue";
import RoundPairResultsView from "../views/RoundPairResultsView.vue";
import RoundBoardResultsView from "../views/RoundBoardResultsView.vue";
import PostponedSessionView from "../views/PostponedSessionView.vue";
import PostponedSessionPairView from "../views/PostponedSessionPairView.vue";
import TournamentCrosstablesView from "../views/TournamentCrosstablesView.vue";
import TournamentProgressionView from "../views/TournamentProgressionView.vue";

import TournamentsIndexView from "../views/index/TournamentsIndexView.vue";
import AdminView from "../views/admin/AdminView.vue";

import CreateTournamentView from "../views/admin/CreateTournamentView.vue";
import IndexTournamentsView from "../views/admin/IndexTournamentsView.vue";
import EditTournamentView from "../views/admin/EditTournamentView.vue";
import RoundsSeatingsViewVue from "@/views/RoundsSeatingsView.vue";
import FinalResultsViewVue from "@/views/prints/FinalResultsPrint.vue";
import BavlnkaRankingView from "@/views/BavlnkaRankingView.vue";
import BavlnkaAdminView from "@/views/admin/BavlnkaAdminView.vue";
import PreborRankingView from "@/views/PreborRankingView.vue";
import PreborIndexView from "@/views/PreborIndexView.vue";
import ResultsView from "@/views/ResultsView.vue";
import PreborAdminView from "@/views/admin/PreborAdminView.vue";
import ResultsAdminView from "@/views/admin/ResultsAdminView.vue";
import BannerAdminView from "@/views/admin/BannerAdminView.vue";
import TvAdminView from "@/views/admin/TvAdminView.vue";
import TvSeatingsView from "@/views/TvSeatingsView.vue";
import TcStandingsView from "@/views/tc/TcStandingsView.vue";
import TcPairView from "@/views/tc/TcPairView.vue";
import TcBoardsView from "@/views/tc/TcBoardsView.vue";
import TcCrosstableView from "@/views/tc/TcCrosstableView.vue";
import TcMatchesView from "@/views/tc/TcMatchesView.vue";
import TcMatchView from "@/views/tc/TcMatchView.vue";
import TcButlerView from "@/views/tc/TcButlerView.vue";
import TcSittingView from "@/views/tc/TcSittingView.vue";
import TcProjectorSittingView from "@/views/tc/TcProjectorSittingView.vue";
import TcProjectorRoundView from "@/views/tc/TcProjectorRoundView.vue";

/** Who sits where, and the projector screens of a round: linked only from the admin. */
function tcSittingRoutes(base: string, prefix: string, title: () => string, legacy?: string): RouteRecordRaw[] {
    return withLegacy(base, legacy, [
        { path: `${base}/rozpis/:kolo(\\d+)?`, name: `${prefix}-sitting`, component: TcSittingView, meta: { title } },
        { path: `${base}/projektor/rozpis/:kolo(\\d+)?`, name: `${prefix}-tv-sitting`, component: TcProjectorSittingView },
        { path: `${base}/projektor/vysledky/:kolo(\\d+)?`, name: `${prefix}-tv-round`, component: TcProjectorRoundView },
    ]);
}

/** Keeps addresses under an older `legacy` base working as aliases of the same pages. */
function withLegacy(base: string, legacy: string | undefined, records: RouteRecordRaw[]): RouteRecordRaw[] {
    return legacy ? records.map((r) => ({ ...r, alias: legacy + r.path.slice(base.length) })) : records;
}

/** The pages of one Tournament Calculator export under `base`. */
function tcRoutes(base: string, standings: string, prefix: string, title: () => string, legacy?: string): RouteRecordRaw[] {
    const meta = { title };
    return [
        ...tcSittingRoutes(base, prefix, title, legacy),
        ...withLegacy(base, legacy, [
        { path: base, name: standings, component: TcStandingsView, meta },
        { path: `${base}/par/:pair(\\d+)?`, name: `${prefix}-pair`, component: TcPairView, meta },
        { path: `${base}/rozdani/:board(\\d+|all)?`, name: `${prefix}-boards`, component: TcBoardsView, meta },
        { path: `${base}/krizova`, name: `${prefix}-cross`, component: TcCrosstableView, meta },
        { path: `${base}/zapasy/:match(\\d+)?`, name: `${prefix}-matches`, component: TcMatchesView, meta },
        { path: `${base}/zapasy/:match(\\d+)/stul/:table`, name: `${prefix}-match`, component: TcMatchView, meta },
        { path: `${base}/butler/:butler(\\d+)?`, name: `${prefix}-butler`, component: TcButlerView, meta },
        ]),
    ];
}

const routes: Array<RouteRecordRaw> = [
    {
        path: "/",
        name: "home",
        component: ResultsView,
    },
    {
        path: "/skupinovky",
        name: "tournaments",
        component: TournamentsIndexView,
        meta: { title: () => t("routes.tournaments") },
    },
    {
        path: "/admin",
        name: "admin",
        component: AdminView,
        children: [
            {
                path: "create",
                name: "admin-tournament-create",
                component: CreateTournamentView,
            },
            {
                path: "",
                name: "admin-tournament-show",
                component: IndexTournamentsView,
            },
            {
                path: "edit/:tournament",
                name: "admin-tournament-edit",
                component: EditTournamentView,
            },
            {
                path: "bavlnka",
                name: "admin-bavlnka",
                component: BavlnkaAdminView,
            },
            {
                path: "prebor",
                name: "admin-prebor",
                component: PreborAdminView,
            },
            {
                path: "vysledky",
                name: "admin-results",
                component: ResultsAdminView,
            },
            {
                path: "pozvanka",
                name: "admin-banner",
                component: BannerAdminView,
            },
            {
                path: "televize",
                name: "admin-tv",
                component: TvAdminView,
            },
        ]
    },
    {
        path: "/bavlnka",
        name: "bavlnka-ranking",
        component: BavlnkaRankingView,
        meta: { title: () => t("routes.bavlnka") },
    },
    ...tcRoutes("/bavlnka/:date(\\d{4}-\\d{2}-\\d{2})", "tc-bavlnka", "tc-bavlnka", () => t("routes.bavlnka")),
    ...tcRoutes("/vysledky/:season(\\d{4}-\\d{2})/:event([a-z0-9][a-z0-9-]*)", "tc-event", "tc-event", () => t("results.title"),
        "/vysledky/:season(\\d{4}-\\d{2})/turnaj/:event(\\d+)"),
    {
        path: "/vysledky/:season(\\d{4}-\\d{2})?",
        name: "results",
        component: ResultsView,
    },
    {
        path: "/prebor",
        name: "prebor-index",
        component: PreborIndexView,
        meta: { title: () => t("routes.prebory") },
    },
    {
        path: "/prebor/:slug",
        name: "prebor-ranking",
        component: PreborRankingView,
        meta: { title: () => t("routes.prebor") },
    },
    ...tcSittingRoutes("/prebor/:slug/kolo/:round(\\d+)", "tc-prebor", () => t("routes.prebor")),
    {
        path: "/prebor/:slug/kolo/:round(\\d+)",
        name: "tc-prebor-round",
        component: TcStandingsView,
        meta: { title: () => t("routes.prebor") },
    },
    {
        path: "/prebor/:slug/kolo/:round(\\d+)/par/:pair(\\d+)?",
        name: "tc-prebor-pair",
        component: TcPairView,
        meta: { title: () => t("routes.prebor") },
    },
    {
        path: "/prebor/:slug/kolo/:round(\\d+)/rozdani/:board(\\d+|all)?",
        name: "tc-prebor-boards",
        component: TcBoardsView,
        meta: { title: () => t("routes.prebor") },
    },
    {
        path: "/prebor/:slug/kolo/:round(\\d+)/krizova",
        name: "tc-prebor-cross",
        component: TcCrosstableView,
        meta: { title: () => t("routes.prebor") },
    },
    {
        path: "/prebor/:slug/kolo/:round(\\d+)/zapasy/:match(\\d+)?",
        name: "tc-prebor-matches",
        component: TcMatchesView,
        meta: { title: () => t("routes.prebor") },
    },
    {
        path: "/prebor/:slug/kolo/:round(\\d+)/zapasy/:match(\\d+)/stul/:table",
        name: "tc-prebor-match",
        component: TcMatchView,
        meta: { title: () => t("routes.prebor") },
    },
    {
        path: "/tv/:tournament/:round?",
        name: "tv-seatings",
        component: TvSeatingsView,
    },
    {
        path: "/tournament/:tournament",
        name: "tournament",
        component: TournamentView,
        children: [
            {
                path: "",
                name: "tournament-results",
                component: TournamentResultsView,
            },
            {
                path: "seatings/:round?",
                name: "seatings",
                component: RoundsSeatingsViewVue,
            },
            {
                path: "pair/:pair",
                name: "pair-results",
                component: PairResultsView,
            },
            {
                path: "crosstables",
                name: "crosstables",
                component: TournamentCrosstablesView,
            },
            {
                path: "postupy",
                name: "progression",
                component: TournamentProgressionView,
            },
            {
                path: "round/:round",
                name: "round-results",
                component: RoundResultsView,
            },
            {
                path: "rounds/:round?",
                name: "rounds-results",
                component: RoundsResultsView,
            },
            {
                path: "round/:round/boards/:board?",
                name: "round-board-results",
                component: RoundBoardResultsView,
            },
            {
                path: "round/:round/pair/:pair",
                name: "round-pair-results",
                component: RoundPairResultsView,
            },
            {
                path: "dohravka/:session/pair/:pair",
                name: "postponed-session-pair",
                component: PostponedSessionPairView,
            },
            {
                path: "dohravka/:session/:board?",
                name: "postponed-session",
                component: PostponedSessionView,
            },
            {
                path: "print-results",
                name: "print-results",
                component: FinalResultsViewVue,
            }
        ],
    },
];

const router = createRouter({
    history: createWebHistory(import.meta.env.BASE_URL ?? "/"),
    routes,
});

router.beforeEach((to, _, next) => {
    applyRouteLanguage(String(to.name ?? ""));
    const defaultTitle = (window.location.hostname === 'localhost' ? "(DEV) " : "") + t("tournament.defaultTitle");
    const getter = to.meta["title"] as
        | ((route: RouteLocationNormalized) => string)
        | undefined;

    if (getter) document.title = getter(to);
    else document.title = defaultTitle;
    next();
});

export default router;
