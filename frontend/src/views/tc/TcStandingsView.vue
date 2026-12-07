<template>
  <main-layout>
    <template #hero>
      <tc-hero :source="source" :state="state" active="standings" :followed="followed" :event="event" />
    </template>

    <template #default>
      <div v-if="source && event" class="results-page tc">
        <section class="card table-card">
          <h3>{{ $t('tc.standings') }}</h3>
          <p v-if="standingsState === 'error'" class="empty">{{ $t('tc.error') }}</p>
          <div v-else-if="standings" class="table-scroll">
            <table class="table">
              <thead>
                <tr>
                  <sort-th :sort="sort" col="rank" class="rank">{{ $t('common.rank') }}</sort-th>
                  <sort-th :sort="sort" col="number" class="num muted">{{ $t('tc.number') }}</sort-th>
                  <sort-th :sort="sort" col="name">{{ event.kind === 'teams' ? $t('tc.team') : $t('common.pair') }}</sort-th>
                  <sort-th v-if="hasAdjustments" :sort="sort" col="adjustment" class="num">{{ $t('tc.adjustment') }}</sort-th>
                  <sort-th :sort="sort" col="score" class="num">{{ $t('common.result') }}</sort-th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="s in sort.sorted.value" :key="s.participant.number" :class="{ followed: isFollowed(s.participant) }">
                  <td class="rank">{{ formatTcRank(s) }}</td>
                  <td class="num muted">{{ s.participant.number }}</td>
                  <td class="col-name" :class="{ 'followed-name': isFollowed(s.participant) }">
                    <router-link :to="pairLink(s.participant.number)">{{ s.participant.name }}</router-link>
                  </td>
                  <td v-if="hasAdjustments" class="num">
                    <span v-if="s.adjustment" :class="{ explained: s.adjustments.length }" :title="tcAdjustmentsTitle(event, s.adjustments)"
                          :tabindex="s.adjustments.length ? 0 : undefined">{{ (s.adjustment > 0 ? '+' : '') + formatNumber(s.adjustment, { maximumFractionDigits: 2 }) }}</span>
                  </td>
                  <td class="num strong score">{{ formatTcScore(event, s.score) }}<tc-bar :value="s.score" :max="scale" /></td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </template>
  </main-layout>
</template>

<script setup lang="ts">
import MainLayout from '@/layouts/MainLayout.vue';
import TcHero from '@/components/tc/TcHero.vue';
import SortTh from '@/components/tc/SortTh.vue';
import TcBar from '@/components/tc/TcBar.vue';
import { computed, ref, watch } from 'vue';
import { formatNumber } from '@/i18n';
import { useTcSource } from '@/tc/useTcSource';
import { useTcFollow } from '@/tc/follow';
import { useSort } from '@/tc/useSort';
import { formatTcRank, formatTcScore, tcAdjustmentsTitle } from '@/tc/format';
import { TcStanding } from '@/tc/types';

const { source, tc, event, state } = useTcSource();
const { followed, isFollowed } = useTcFollow(source);
const standings = ref<TcStanding[]>();
const standingsState = ref<'loading' | 'loaded' | 'error'>('loading');

const sort = useSort(() => standings.value ?? [], {
  rank: (s) => -s.rankFrom,
  number: (s) => -s.participant.number,
  name: (s) => s.participant.name,
  score: (s) => s.score,
  adjustment: (s) => s.adjustment,
});

/** % out of 100, VP out of 20 for every round played so far. */
const scale = computed(() => event.value?.scoring === 'mp' ? 100
  : 20 * Math.max(1, event.value?.lastPlayedRound ?? event.value?.rounds.length ?? 1));

const hasAdjustments = computed(() => standings.value?.some((s) => s.adjustment) ?? false);

watch(tc, async (loaded) => {
  if (!loaded) return;
  try {
    standings.value = (await loaded.standings()).filter((s) => !s.participant.sitOut);
    standingsState.value = 'loaded';
    document.title = `${source.value?.title} – ${source.value?.subtitle}`;
  } catch (e) {
    console.error(e);
    standingsState.value = 'error';
  }
}, { immediate: true });

function pairLink(pair: number) {
  return { name: source.value!.routes.pair, params: { ...source.value!.params, pair: String(pair) } };
}
</script>

<style scoped>
.tc {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.empty {
  margin: 0 8px 10px;
  color: var(--ink-muted);
}

.table .muted {
  color: var(--ink-muted);
}

td.score {
  white-space: nowrap;
}
</style>
