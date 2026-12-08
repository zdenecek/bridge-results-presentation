<template>
  <main-layout>
    <template #hero>
      <tc-hero :source="source" :state="state" active="butler" :followed="followed" :event="event" />
    </template>

    <template #default>
      <div v-if="source && event" class="results-page tc">
        <nav v-if="event.butlers.length > 1" class="pills" :aria-label="$t('tc.tabButler')">
          <router-link v-for="(b, i) in event.butlers" :key="i" :to="butlerLink(i)" :class="{ active: i === current }">
            {{ b.name }}
          </router-link>
        </nav>

        <section class="card table-card">
          <h3>{{ event.butlers[current]?.name }}</h3>
          <p v-if="rowsState === 'error'" class="empty">{{ $t('tc.error') }}</p>
          <div v-else class="table-scroll">
            <table class="table butler">
              <thead>
                <tr>
                  <sort-th :sort="sort" col="place" class="rank"><abbr :title="$t('common.rank')">#</abbr></sort-th>
                  <sort-th :sort="sort" col="name">{{ event.butlers[current]?.pairwise ? $t('common.pair') : $t('common.player') }}</sort-th>
                  <sort-th :sort="sort" col="result" class="num"><abbr :title="$t('tc.impsPerBoard')">{{ $t('tc.impsPerBoardShort') }}</abbr></sort-th>
                  <sort-th :sort="sort" col="boards" class="num"><abbr :title="$t('tc.boardsPlayed')">{{ $t('tc.boardsPlayedShort') }}</abbr></sort-th>
                  <sort-th :sort="sort" col="team">{{ $t('tc.team') }}</sort-th>
                  <th v-for="n in rounds" :key="n" class="num">{{ $t('common.roundShort', { n }) }}</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="r in sort.sorted.value" :key="r.participant.number" :class="{ followed: isFollowed(r.participant) }">
                  <td class="rank">{{ r.place }}.</td>
                  <td class="col-name" :class="{ 'followed-name': isFollowed(r.participant) }">
                    <template v-for="(n, j) in players(r)" :key="j">{{ j ? ' ' : '' }}<span class="player">{{ n }}</span></template>
                  </td>
                  <td class="num strong">{{ imps(r.result) }}</td>
                  <td class="num muted">{{ r.boards }}</td>
                  <td>
                    <router-link v-if="r.team" :to="teamLink(r.team.number)">{{ r.team.name }}</router-link>
                  </td>
                  <td v-for="n in rounds" :key="n" class="num muted">{{ roundImps(r, n) }}</td>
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
import { computed, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { formatNumber } from '@/i18n';
import { useTcSource } from '@/tc/useTcSource';
import { useTcFollow } from '@/tc/follow';
import { useSort } from '@/tc/useSort';
import { TcButlerRow } from '@/tc/types';

const route = useRoute();
const { source, tc, event, state } = useTcSource();
const { followed, isFollowed } = useTcFollow(source);
const rows = ref<TcButlerRow[]>([]);
const rowsState = ref<'loading' | 'loaded' | 'error'>('loading');

const current = computed(() => Number(route.params.butler) || 0);

watch(() => [tc.value, current.value] as const, async ([loaded, index]) => {
  if (!loaded) return;
  rowsState.value = 'loading';
  try {
    rows.value = await loaded.butler(index);
    rowsState.value = 'loaded';
    document.title = `${event.value?.butlers[index]?.name ?? 'Butler'} – ${source.value?.title}`;
  } catch (e) {
    console.error(e);
    rowsState.value = 'error';
  }
}, { immediate: true });

const sort = useSort(() => rows.value, {
  place: (r) => -(Number.parseInt(r.place) || 999),
  name: (r) => r.participant.name,
  team: (r) => r.team?.name,
  boards: (r) => r.boards,
  result: (r) => r.result,
});

/** Rounds anyone played, a column each with their IMPs in it. */
const rounds = computed(() => [...new Set(rows.value.flatMap((r) => r.rounds.map((x) => x.round)))].sort((a, b) => a - b));
/** "Helena Valčíková -", "Josef Kurka": a pair breaks only between its players. */
function players(r: TcButlerRow): string[] {
  const names = r.participant.name.split(' - ');
  return names.map((x, i) => i < names.length - 1 ? `${x} -` : x);
}

function roundImps(r: TcButlerRow, round: number): string {
  const x = r.rounds.find((y) => y.round === round);
  return x ? (x.imps > 0 ? '+' : '') + formatNumber(x.imps, { maximumFractionDigits: 0 }) : '';
}

const imps = (v: number) => (v > 0 ? '+' : '') + formatNumber(v, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function butlerLink(i: number) {
  return { name: source.value!.routes.butler!, params: { ...source.value!.params, butler: String(i) } };
}

function teamLink(team: number) {
  return { name: source.value!.routes.pair, params: { ...source.value!.params, pair: String(team) } };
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

.muted {
  color: var(--ink-muted);
}

/* Every column stays: the table scrolls sideways, the result right after the name. */
abbr {
  text-decoration: none;
}

.butler td {
  white-space: nowrap;
}

.butler th + th,
.butler td + td {
  border-left: 1px solid var(--rule);
}

.butler td.col-name {
  white-space: normal;
}

.player {
  white-space: nowrap;
}
</style>
