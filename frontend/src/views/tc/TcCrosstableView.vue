<template>
  <main-layout>
    <template #hero>
      <tc-hero :source="source" :state="state" active="cross" :followed="followed" :event="event" />
    </template>

    <template #default>
      <div v-if="source && event" class="results-page tc">
        <section class="card table-card">
          <h3>{{ $t('tc.tabCross') }}</h3>
          <p v-if="crossState === 'loading'" class="empty">{{ $t('tc.crossLoading') }}</p>
          <p v-else-if="crossState === 'error'" class="empty">{{ $t('tc.error') }}</p>
          <template v-else>
            <p class="empty">{{ $t('tc.crossHelp') }}</p>
            <div class="table-scroll">
              <table class="table cross">
                <thead>
                  <tr>
                    <sort-th :sort="sort" col="rank" class="rank">{{ $t('common.rank') }}</sort-th>
                    <sort-th :sort="sort" col="name">{{ event.kind === 'teams' ? $t('tc.team') : $t('common.pair') }}</sort-th>
                    <th v-for="c in sort.sorted.value" :key="c.participant.number" class="num"
                        :class="{ 'followed-col': isFollowed(c.participant) }" :title="c.participant.name">{{ c.participant.number }}</th>
                    <th v-if="hasByes" class="num muted">{{ $t('tc.bye') }}</th>
                    <sort-th :sort="sort" col="score" class="num">{{ $t('common.total') }}</sort-th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="row in sort.sorted.value" :key="row.participant.number" :class="{ followed: isFollowed(row.participant) }">
                    <td class="rank">{{ formatTcRank(row) }}</td>
                    <td class="col-name" :class="{ 'followed-name': isFollowed(row.participant) }">
                      <span class="muted">{{ row.participant.number }}</span>
                      <router-link :to="pairLink(row.participant.number)">{{ row.participant.name }}</router-link>
                    </td>
                    <td v-for="c in sort.sorted.value" :key="c.participant.number" class="num cell"
                        :class="{ self: c === row, good: good(cell(row, c)), bad: bad(cell(row, c)) }"
                        :title="title(row, c)">
                      <router-link v-if="cell(row, c)" :to="pairLink(row.participant.number)">{{ format(cell(row, c)!) }}</router-link>
                    </td>
                    <td v-if="hasByes" class="num cell muted" :title="byeTitle(row)">{{ bye(row) }}</td>
                    <td class="num strong">{{ formatTcScore(event, row.score) }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </template>
        </section>
      </div>
    </template>
  </main-layout>
</template>

<script setup lang="ts">
import MainLayout from '@/layouts/MainLayout.vue';
import TcHero from '@/components/tc/TcHero.vue';
import { computed, ref, shallowRef, watch } from 'vue';
import { formatNumber, t } from '@/i18n';
import SortTh from '@/components/tc/SortTh.vue';
import { useTcFollow } from '@/tc/follow';
import { useSort } from '@/tc/useSort';
import { isRoundPlayed, loadHistories } from '@/tc/progress';
import { useTcSource } from '@/tc/useTcSource';
import { formatTcRank, formatTcScore } from '@/tc/format';
import { TcHistory, TcStanding } from '@/tc/types';

interface Meeting {
  rounds: number[];
  /** Sum of % and number of boards, or VP. */
  result: number;
  boards: number;
}

const { source, tc, event, state } = useTcSource();
const { followed, isFollowed } = useTcFollow(source);
const standings = ref<TcStanding[]>([]);
const meetings = shallowRef(new Map<string, Meeting>());
const crossState = ref<'loading' | 'loaded' | 'error'>('loading');

watch(tc, async (loaded) => {
  if (!loaded || !event.value) return;
  try {
    const [all, histories] = await Promise.all([loaded.standings(), loadHistories(loaded, event.value)]);
    standings.value = all;
    meetings.value = collect(histories);
    crossState.value = 'loaded';
    document.title = `${t('tc.tabCross')} – ${source.value?.title}`;
  } catch (e) {
    console.error(e);
    crossState.value = 'error';
  }
}, { immediate: true });

function collect(histories: TcHistory[]): Map<string, Meeting> {
  const map = new Map<string, Meeting>();
  for (const h of histories) {
    for (const r of h.rounds) {
      if (!isRoundPlayed(event.value!, r.round)) continue;
      if (event.value!.scoring !== 'mp' && r.opponents.every((o) => o.sitOut)) {
        const key = `${h.participant.number}-bye`;
        const m = map.get(key) ?? { rounds: [], result: 0, boards: 0 };
        m.rounds.push(r.round);
        m.result += r.result;
        map.set(key, m);
        continue;
      }
      for (const o of r.opponents) {
        if (o.sitOut) continue;
        const key = `${h.participant.number}-${o.number}`;
        const m = map.get(key) ?? { rounds: [], result: 0, boards: 0 };
        m.rounds.push(r.round);
        m.result += r.result;
        m.boards += r.boards.length;
        map.set(key, m);
      }
    }
  }
  return map;
}

const pairs = computed(() => standings.value.filter((s) => !s.participant.sitOut));
const sort = useSort(() => pairs.value, {
  rank: (s) => -s.rankFrom,
  name: (s) => s.participant.name,
  score: (s) => s.score,
});

function cell(row: TcStanding, column: TcStanding): Meeting | undefined {
  return meetings.value.get(`${row.participant.number}-${column.participant.number}`);
}

/** Rounds a team sat out still score, in a column of their own. */
const hasByes = computed(() => [...meetings.value.keys()].some((k) => k.endsWith('-bye')));
const byeOf = (row: TcStanding) => meetings.value.get(`${row.participant.number}-bye`);
const bye = (row: TcStanding) => { const m = byeOf(row); return m ? format(m) : ''; };
function byeTitle(row: TcStanding): string | undefined {
  const m = byeOf(row);
  return m ? `${m.rounds.map((n) => t('common.round', { n })).join(', ')}: ${t('tc.bye')}` : undefined;
}

function value(m: Meeting): number {
  return event.value?.scoring === 'mp' ? (m.boards ? m.result / m.boards : 0) : m.result;
}

function format(m: Meeting): string {
  return formatNumber(value(m), { maximumFractionDigits: event.value?.scoring === 'mp' ? 0 : 2, minimumFractionDigits: event.value?.scoring === 'mp' ? 0 : 2 });
}

/** Above or below an even result: 50 % or 10 VP. */
const even = computed(() => event.value?.scoring === 'mp' ? 50 : 10);
const good = (m?: Meeting) => !!m && value(m) > even.value;
const bad = (m?: Meeting) => !!m && value(m) < even.value;

function title(row: TcStanding, column: TcStanding): string | undefined {
  const m = cell(row, column);
  if (!m) return undefined;
  return `${m.rounds.map((n) => t('common.round', { n })).join(', ')}: ${row.participant.name} – ${column.participant.name}`;
}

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

.muted {
  color: var(--ink-muted);
  margin-right: 6px;
}

.cross th.num,
.cross td.cell {
  min-width: 2.6em;
  padding-left: 4px;
  padding-right: 4px;
  text-align: center;
}

.cross th.followed-col {
  background: var(--followed);
  color: var(--followed-ink);
}

.cross td.self {
  background: var(--rule);
}

.cross td.good a {
  color: var(--felt);
  font-weight: 600;
}

.cross td.bad a {
  color: var(--ink-muted);
}
</style>
