<template>
  <div class="results-hero">
    <router-link v-if="source" :to="source.back.to" class="crumb">{{ source.back.label }}</router-link>
    <h1>{{ heading }}</h1>
    <p v-if="state === 'loading'" class="status">{{ $t('tc.loading') }}</p>
    <p v-else-if="state === 'error'" class="status">{{ $t('tc.error') }}</p>
    <p v-else-if="source" class="status">
      <span v-if="live" class="live">{{ liveText }}</span>
      {{ status ?? source.subtitle }}
      <a :href="source.url" target="_blank" rel="noopener" class="original">{{ $t('tc.original') }}</a>
    </p>
    <nav v-if="source" class="tabs" :aria-label="$t('tc.tabs')">
      <router-link v-if="source.overall" :to="source.overall.to">{{ source.overall.label }}</router-link>
      <router-link v-for="tab in shownTabs" :key="tab.key" :to="tabLink(tab.key)"
                   :class="{ active: tab.key === active }" :aria-current="tab.key === active ? 'page' : undefined">
        {{ $t(tab.key === 'standings' && source.params.round ? 'tc.tabRoundStandings' : tab.label) }}
      </router-link>
    </nav>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { t } from '@/i18n';
import { tcLive, TcSource } from '@/tc/useTcSource';
import { language } from '@/i18n';

type Tab = 'standings' | 'pair' | 'matches' | 'boards' | 'cross';

const props = defineProps<{
  source?: TcSource;
  state: 'loading' | 'loaded' | 'error';
  title?: string;
  status?: string;
  active?: Tab;
  followed?: number;
  roundResults?: boolean;
}>();

const tabs: { key: Tab; label: string }[] = [
  { key: 'standings', label: 'tc.tabStandings' },
  { key: 'pair', label: 'tc.tabPair' },
  { key: 'matches', label: 'tc.tabMatches' },
  { key: 'boards', label: 'tc.tabBoards' },
  { key: 'cross', label: 'tc.tabCross' },
];

/** Only the swiss has round results, and a cross table, where pairs meet in matches. */
const shownTabs = computed(() => tabs.filter((tab) => (tab.key !== 'matches' && tab.key !== 'cross') || props.roundResults));

/** Private scores open the followed pair, or the list of pairs to choose from. */
function tabLink(tab: Tab) {
  const params = { ...props.source!.params };
  if (tab === 'pair' && props.followed !== undefined) params.pair = String(props.followed);
  return { name: props.source!.routes[tab], params };
}

const live = computed(() => !!props.source && tcLive.live && tcLive.url === props.source.url);
const liveText = computed(() => tcLive.updated
  ? t('tc.liveUpdated', { time: tcLive.updated.toLocaleTimeString(language.value === 'en' ? 'en-GB' : 'cs-CZ', { hour: '2-digit', minute: '2-digit' }) })
  : t('tc.live'));

const heading = computed(() => props.title ?? props.source?.title ?? t('tc.default'));
</script>

<style scoped>
.live {
  display: inline-block;
  margin-right: 10px;
  padding: 1px 9px;
  border-radius: 999px;
  background: var(--warm);
  color: var(--ink);
  font-size: 0.8125rem;
  font-weight: 600;
}

.original {
  margin-left: 12px;
  white-space: nowrap;
}
</style>
