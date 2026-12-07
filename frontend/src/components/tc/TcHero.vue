<template>
  <div class="results-hero">
    <router-link v-if="source" :to="source.back.to" class="crumb">{{ source.back.label }}</router-link>
    <h1>{{ heading }}</h1>
    <div v-if="live" class="live-banner" role="status">
      <span class="dot" aria-hidden="true"></span>
      <span class="live-title">{{ $t('tc.liveNow') }}</span>
      <span class="live-note">{{ liveNote }}</span>
    </div>
    <p v-if="state === 'loading'" class="status">{{ $t('tc.loading') }}</p>
    <p v-else-if="state === 'error'" class="status">{{ $t('tc.error') }}</p>
    <p v-else-if="source" class="status">
      {{ status ?? source.subtitle }}
      <a :href="source.url" target="_blank" rel="noopener" class="original">{{ $t('tc.original') }}</a>
    </p>
    <nav v-if="shortcuts.length" class="shortcuts" :aria-label="$t('tc.sitting')">
      <router-link v-for="s in shortcuts" :key="s.key" :to="s.to" class="shortcut" :class="{ live: s.live }">
        <span v-if="s.live" class="mini-dot" aria-hidden="true"></span>{{ s.label }}<span class="arrow" aria-hidden="true">›</span>
      </router-link>
    </nav>
    <nav v-if="source" class="tabs" :aria-label="$t('tc.tabs')">
      <router-link v-if="source.overall" :to="source.overall.to">{{ source.overall.label }}</router-link>
      <router-link v-for="tab in shownTabs" :key="tab.key" :to="tabLink(tab.key)"
                   :class="{ active: tab.key === active }" :aria-current="tab.key === active ? 'page' : undefined">
        {{ $t(tabLabel(tab)) }}
      </router-link>
    </nav>
  </div>
</template>

<script setup lang="ts">
import { computed, shallowRef, watch } from 'vue';
import { RouteLocationRaw } from 'vue-router';
import { t } from '@/i18n';
import { tcExportFor, tcLive, TcSource } from '@/tc/useTcSource';
import { tcCurrentRound, tcNextSitting } from '@/tc/progress';
import { TcEvent, TcSitting } from '@/tc/types';
import { language } from '@/i18n';

type Tab = 'standings' | 'pair' | 'matches' | 'boards' | 'cross' | 'butler';

const props = defineProps<{
  source?: TcSource;
  state: 'loading' | 'loaded' | 'error';
  title?: string;
  status?: string;
  active?: Tab;
  followed?: number;
  roundResults?: boolean;
  /** The event, for what its tabs are: teams name their scorecards differently and have butler rankings. */
  event?: TcEvent;
}>();

const tabs: { key: Tab; label: string }[] = [
  { key: 'standings', label: 'tc.tabStandings' },
  { key: 'pair', label: 'tc.tabPair' },
  { key: 'matches', label: 'tc.tabMatches' },
  { key: 'boards', label: 'tc.tabBoards' },
  { key: 'cross', label: 'tc.tabCross' },
  { key: 'butler', label: 'tc.tabButler' },
];

/** Only the swiss has round results, and a cross table, where pairs meet in matches. */
const shownTabs = computed(() => tabs.filter((tab) => {
  if (tab.key === 'matches' || tab.key === 'cross') return props.roundResults || !!props.event?.hasRoundResults;
  if (tab.key === 'butler') return !!props.source?.routes.butler && !!props.event?.butlers.length;
  return true;
}));

function tabLabel(tab: { key: Tab; label: string }): string {
  if (tab.key === 'standings' && props.source?.params.round) return 'tc.tabRoundStandings';
  if (tab.key === 'pair' && props.event?.kind === 'teams') return 'tc.tabTeams';
  return tab.label;
}

/** Private scores open the followed pair, or the list of pairs to choose from. */
function tabLink(tab: Tab) {
  const params = { ...props.source!.params };
  if (tab === 'pair' && props.followed !== undefined) params.pair = String(props.followed);
  return { name: props.source!.routes[tab]!, params };
}

const live = computed(() => !!props.source && tcLive.live && tcLive.url === props.source.url);
const liveNote = computed(() => tcLive.updated
  ? t('tc.liveUpdated', { time: tcLive.updated.toLocaleTimeString(language.value === 'en' ? 'en-GB' : 'cs-CZ', { hour: '2-digit', minute: '2-digit' }) })
  : t('tc.liveRefresh'));

/** The sitting, for the round to come; read from the export the page has open. */
const sitting = shallowRef<TcSitting | null>(null);
watch(() => [props.source, props.event] as const, async ([source, event]) => {
  sitting.value = null;
  if (!source || !event) return;
  sitting.value = await tcExportFor(source.url).sitting(event.rounds[0]?.session ?? 1);
}, { immediate: true });

/** The latest round's results and the next round's tables, a click away from every page. */
const shortcuts = computed(() => {
  const source = props.source;
  const event = props.event;
  if (!source || !event) return [];
  const out: { key: string; label: string; to: RouteLocationRaw; live?: boolean }[] = [];
  const round = tcCurrentRound(event);
  if (round && (props.roundResults || event.hasRoundResults)) {
    const live = event.rounds.some((r) => r.round === round && r.live);
    out.push({
      key: 'results', live,
      label: t(live ? 'tc.shortcutLive' : 'tc.shortcutResults', { n: round }),
      to: { name: source.routes.matches, params: { ...source.params, match: String(round) } },
    });
  }
  const next = tcNextSitting(event, sitting.value);
  if (next) {
    out.push({
      key: 'sitting',
      label: t('tc.shortcutSitting', { n: next.round }),
      to: { name: source.routes.sitting, params: { ...source.params, kolo: String(next.round) } },
    });
  }
  return out;
});

const heading = computed(() => props.title ?? props.source?.title ?? t('tc.default'));
</script>

<style scoped>
.shortcuts {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 8px;
  margin: 2px 0 14px;
}

.shortcut {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 5px 12px 5px 14px;
  border: 1px solid var(--card-border);
  border-radius: 999px;
  background: var(--surface);
  color: var(--ink);
  font-size: 0.875rem;
  font-weight: 600;
}

.shortcut:hover {
  border-color: var(--felt);
  text-decoration: none;
}

.shortcut .arrow {
  color: var(--felt);
  font-size: 1.1em;
  line-height: 1;
}

.mini-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #d93025;
}

.live-banner {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 2px 12px;
  margin: 4px 0 12px;
  padding: 12px 16px;
  border-radius: 10px;
  background: var(--warm);
  color: var(--ink);
  box-shadow: inset 4px 0 0 #d93025;
}

.live-title {
  font-size: 1.125rem;
  font-weight: 700;
}

.live-note {
  color: var(--ink-muted);
  font-size: 0.875rem;
}

.dot {
  align-self: center;
  width: 12px;
  height: 12px;
  border-radius: 50%;
  background: #d93025;
  animation: pulse 1.6s ease-in-out infinite;
}

@keyframes pulse {
  50% { opacity: 0.3; }
}

@media (prefers-reduced-motion: reduce) {
  .dot { animation: none; }
}

.original {
  margin-left: 12px;
  white-space: nowrap;
}
</style>
