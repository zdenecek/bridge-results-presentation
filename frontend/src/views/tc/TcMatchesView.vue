<template>
  <main-layout>
    <template #hero>
      <tc-hero :source="source" :state="state" active="matches" :followed="followed" :event="event" />
    </template>

    <template #default>
      <div v-if="source && event" class="results-page tc">
        <nav class="pills" :aria-label="$t('tc.tabMatches')">
          <router-link v-for="r in event.rounds" :key="r.round" :to="matchLink(r.round)" :class="{ active: r.round === current, upcoming: !isRoundPlayed(event, r.round) }"
                       :title="r.live ? $t('tc.liveRound') : isRoundPlayed(event, r.round) ? undefined : $t('tc.roundNotPlayed')">
            {{ r.round }}<span v-if="r.live" class="live-dot" aria-hidden="true"></span>
          </router-link>
        </nav>

        <p v-if="roundState === 'error'" class="card empty">{{ $t('tc.error') }}</p>

        <section v-if="round" class="card table-card">
          <h3>{{ $t('tc.matchesOfRound', { n: round.round }) }}<span v-if="round.boards" class="muted"> · {{ $t('common.board') }} {{ boardsText }}</span></h3>
          <tc-table-menu class="menu" show="showRobotMatches" :robots="split.robots.length > 0" />
          <tc-match-table v-if="together" :matches="[...split.field, ...split.robots]" :source="source" :is-followed="isFollowed"
                          :is-robot="isRobot" :jack="jack" :first-board="firstBoard" :round="round.round" :teams="teams" />
          <p v-else-if="!split.field.length" class="empty">{{ $t('tc.notPlayedYet') }}</p>
          <tc-match-table v-else :matches="split.field" :source="source" :is-followed="isFollowed" :round="round.round" :teams="teams" />
          <template v-if="!together && settings.showRobotMatches && split.robots.length">
            <h4 class="robots-head">{{ $t('tc.robots') }}</h4>
            <tc-match-table :matches="split.robots" :source="source" :is-followed="isFollowed"
                            :is-robot="() => true" :jack="jack" :first-board="firstBoard" :round="round.round" :teams="teams" />
          </template>
        </section>

        <section v-if="after.length" class="card table-card">
          <h3>{{ $t('tc.standingsAfter', { n: current }) }}</h3>
          <div class="table-scroll">
            <table class="table">
              <thead>
                <tr>
                  <sort-th :sort="afterSort" col="place" class="rank">{{ $t('common.rank') }}</sort-th>
                  <sort-th :sort="afterSort" col="name">{{ teams ? $t('tc.team') : $t('common.pair') }}</sort-th>
                  <sort-th :sort="afterSort" col="total" class="num">{{ $t('common.total') }}</sort-th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="a in afterSort.sorted.value" :key="a.pair.number" :class="{ followed: isFollowed(a.pair) }">
                  <td class="rank">{{ a.place === a.placeTo ? `${a.place}.` : `${a.place}.–${a.placeTo}.` }}</td>
                  <td class="col-name" :class="{ 'followed-name': isFollowed(a.pair) }">
                    <router-link :to="pairLink(a.pair.number)">{{ a.pair.name }}</router-link>
                  </td>
                  <td class="num strong score">{{ formatTcScore(event, a.total) }}<tc-bar :value="a.total" :max="event.scoring === 'mp' ? 100 : 20 * (current ?? 1)" /></td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <details v-if="vpScale.length" class="card vp-scale">
          <summary>{{ $t('tc.vpScale') }}</summary>
          <p class="empty">{{ $t('tc.vpScaleHelp') }}</p>
          <ol class="steps">
            <li v-for="s in vpScale" :key="s.imps">
              <span class="muted">{{ s.imps === vpScale.length - 1 ? `${s.imps}+` : s.imps }}</span>
              <span>{{ vp(s.winner) }} : {{ vp(s.loser) }}</span>
            </li>
          </ol>
        </details>
      </div>
    </template>
  </main-layout>
</template>

<script setup lang="ts">
import MainLayout from '@/layouts/MainLayout.vue';
import TcHero from '@/components/tc/TcHero.vue';
import SortTh from '@/components/tc/SortTh.vue';
import TcBar from '@/components/tc/TcBar.vue';
import TcMatchTable from '@/components/tc/TcMatchTable.vue';
import TcTableMenu from '@/components/tc/TcTableMenu.vue';
import { settings } from '@/settings';
import { computed, ref, shallowRef, watch } from 'vue';
import { useRoute } from 'vue-router';
import { formatNumber, t } from '@/i18n';
import { useTcSource } from '@/tc/useTcSource';
import { useTcFollow } from '@/tc/follow';
import { useSort } from '@/tc/useSort';
import { formatTcScore, tcAsPlayed, tcBoardRange } from '@/tc/format';
import { isRoundPlayed, loadHistories, standingsByRound } from '@/tc/progress';
import { TcHistory, TcMatch, TcRound, TcVpStep } from '@/tc/types';
import { JackPbn } from '@/parse/JackPbnParser';

const route = useRoute();
const { source, tc, event, state } = useTcSource();
const { followed, isFollowed } = useTcFollow(source);
const round = ref<TcRound>();
const roundState = ref<'loading' | 'loaded' | 'error'>('loading');
const histories = shallowRef<TcHistory[]>([]);
const vpScale = ref<TcVpStep[]>([]);
const jack = shallowRef<JackPbn | null>(null);

const teams = computed(() => event.value?.kind === 'teams');
/** The round's boards as played, 1–28 in every league round. */
const boardsText = computed(() => {
  const boards = tcBoardRange(round.value?.boards ?? '');
  if (!event.value || !boards.length) return round.value?.boards ?? '';
  const [from, to] = [tcAsPlayed(event.value, boards[0]!), tcAsPlayed(event.value, boards[boards.length - 1]!)];
  return from === to ? String(from) : `${from}–${to}`;
});
const firstBoard = computed(() => Number(/^\d+/.exec(round.value?.boards ?? '')?.[0]) || undefined);

const current = computed(() => {
  const n = Number(route.params.match);
  if (Number.isInteger(n) && n > 0) return n;
  // During play TC already lists the next rounds with Jack's tables only; open the one being played.
  const rounds = event.value?.rounds ?? [];
  const live = rounds.filter((r) => r.live);
  if (live.length) return live[live.length - 1]!.round;
  return event.value?.lastPlayedRound ?? rounds[rounds.length - 1]?.round;
});

watch(tc, async (loaded) => {
  if (!loaded || !event.value) return;
  histories.value = await loadHistories(loaded, event.value);
  vpScale.value = await loaded.vpTable().catch(() => []);
  jack.value = await loaded.jack();
}, { immediate: true });

watch(() => [tc.value, current.value] as const, async ([loaded, n]) => {
  if (!loaded || !event.value || n === undefined) return;
  const info = event.value.rounds.find((r) => r.round === n);
  roundState.value = 'loading';
  try {
    round.value = await loaded.round(info?.session ?? 1, n);
    roundState.value = 'loaded';
    document.title = `${t('tc.matchesOfRound', { n })} – ${source.value?.title}`;
  } catch (e) {
    console.error(e);
    round.value = undefined;
    roundState.value = 'error';
  }
}, { immediate: true });

const vp = (value: number) => formatNumber(value, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Matches of TC's robot pairs, which are no participants of the event. */
const split = computed(() => {
  const known = new Set(event.value?.participants ?? []);
  const field: TcMatch[] = [];
  const robots: TcMatch[] = [];
  for (const m of round.value?.matches ?? []) {
    ([m.ns, m.ew].some((p) => p && known.has(p.number)) ? field : robots).push(m);
  }
  return { field, robots };
});
const together = computed(() => settings.showRobotMatches && settings.robotsTogether && split.value.robots.length > 0);
const isRobot = (m: TcMatch) => split.value.robots.includes(m);

const after = computed(() => {
  if (!event.value || current.value === undefined) return [];
  const byRound = standingsByRound(histories.value, event.value);
  return histories.value.flatMap((h) => {
    const a = byRound.get(h.participant.number)?.find((x) => x.round === current.value);
    return a ? [{ ...a, pair: h.participant }] : [];
  }).sort((a, b) => a.place - b.place);
});

const afterSort = useSort(() => after.value, {
  place: (a) => -a.place,
  name: (a) => a.pair.name,
  total: (a) => a.total,
});

function matchLink(n: number) {
  return { name: source.value!.routes.matches, params: { ...source.value!.params, match: String(n) } };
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
}

.live-dot {
  display: inline-block;
  width: 7px;
  height: 7px;
  margin-left: 5px;
  border-radius: 50%;
  background: #d93025;
  vertical-align: 2px;
}

.robots-head {
  margin: 18px 8px 4px;
  color: var(--ink-muted);
  font-size: 0.875rem;
  font-weight: 600;
}

.vp-scale summary {
  cursor: pointer;
  font-weight: 600;
}

.vp-scale .empty {
  margin: 8px 0;
}

.steps {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(9em, 1fr));
  gap: 2px 16px;
  font-size: 0.875rem;
  font-variant-numeric: tabular-nums;
}

.steps li {
  display: flex;
  justify-content: space-between;
  gap: 8px;
}

td.score {
  white-space: nowrap;
}
</style>
