<template>
  <main-layout>
    <template #hero>
      <tc-hero :source="source" :state="state" active="matches" :followed="followed" :event="event"
               :title="title" :status="status" />
    </template>

    <template #default>
      <div v-if="source && event" class="results-page tc">
        <p class="back">
          <router-link :to="{ name: source.routes.matches, params: { ...source.params, match: String(roundNumber) } }">
            {{ $t('tc.backToRound', { n: roundNumber }) }}
          </router-link>
        </p>
        <p v-if="matchState === 'error'" class="card empty">{{ $t('tc.error') }}</p>

        <template v-else-if="match">
          <section class="card match-head">
            <div v-for="(side, i) in [match.ns, match.ew]" :key="i" class="side" :class="{ followed: isFollowed(side ?? undefined) }">
              <span class="line">{{ teams ? $t(i ? 'tc.guest' : 'tc.host') : i ? 'EW' : 'NS' }}</span>
              <router-link v-if="side && !side.sitOut" :to="pairLink(side.number)" class="name">{{ side.name }}</router-link>
              <span v-else class="name muted">{{ $t('tc.bye') }}</span>
              <span class="imps">{{ i ? match.impsEw : match.impsNs }} IMP</span>
              <span class="vp" :class="{ win: (i ? match.resultEw : match.resultNs) > (i ? match.resultNs : match.resultEw) }">
                {{ vp(i ? match.resultEw : match.resultNs) }} VP
              </span>
            </div>
          </section>

          <tc-team-match v-if="teams" :match="match" :session="session" :round="roundNumber"
                         :load-segment="(...args) => tc!.segment(...args)" :load-board="(n) => tc!.board(n)" :source="source" />

          <section v-else class="card table-card">
            <h3>{{ $t('tc.matchBoards', { boards: round?.boards ?? '' }) }}</h3>
            <tc-match-boards :key="`${roundNumber}-${match.table}`" :match="match" :round="roundNumber" :boards="roundBoards"
                             :load-board="(n) => tc!.board(n)" :load-history="(n) => tc!.history(n)" :source="source"
                             :live="event.rounds.find((r) => r.round === roundNumber)?.live" />
          </section>
        </template>
      </div>
    </template>
  </main-layout>
</template>

<script setup lang="ts">
import MainLayout from '@/layouts/MainLayout.vue';
import TcHero from '@/components/tc/TcHero.vue';
import TcMatchBoards from '@/components/tc/TcMatchBoards.vue';
import TcTeamMatch from '@/components/tc/TcTeamMatch.vue';
import { computed, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { formatNumber, t } from '@/i18n';
import { useTcSource } from '@/tc/useTcSource';
import { useTcFollow } from '@/tc/follow';
import { tcBoardRange } from '@/tc/format';
import { tcInitialsName } from '@/tc/names';
import { TcRound } from '@/tc/types';

const route = useRoute();
const { source, tc, event, state } = useTcSource();
const { followed, isFollowed } = useTcFollow(source);
const round = ref<TcRound>();
const matchState = ref<'loading' | 'loaded' | 'error'>('loading');

const roundNumber = computed(() => Number(route.params.match));
const teams = computed(() => event.value?.kind === 'teams');
const session = computed(() => event.value?.rounds.find((r) => r.round === roundNumber.value)?.session ?? 1);
const match = computed(() => round.value?.matches.find((m) => m.table === String(route.params.table)));
const roundBoards = computed(() => tcBoardRange(round.value?.boards ?? ''));

watch(() => [tc.value, roundNumber.value] as const, async ([loaded, n]) => {
  if (!loaded || !event.value || !n) return;
  matchState.value = 'loading';
  try {
    const info = event.value.rounds.find((r) => r.round === n);
    round.value = await loaded.round(info?.session ?? 1, n);
    matchState.value = 'loaded';
  } catch (e) {
    console.error(e);
    matchState.value = 'error';
  }
}, { immediate: true });

const title = computed(() => match.value
  ? [match.value.ns, match.value.ew].map((p) => p && !p.sitOut ? tcInitialsName(p) : t('tc.bye')).join(' × ')
  : undefined);
const status = computed(() => source.value && match.value
  ? t('tc.matchStatus', { round: roundNumber.value, table: match.value.table, subtitle: source.value.subtitle })
  : undefined);

watch(title, (value) => {
  if (value && source.value) document.title = `${value} – ${source.value.title}`;
});

const vp = (v: number) => formatNumber(v, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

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

.back {
  margin: 0;
}

.empty {
  margin: 0;
  color: var(--ink-muted);
}

.muted {
  color: var(--ink-muted);
}

.match-head {
  display: grid;
  gap: 8px;
}

.side {
  display: grid;
  grid-template-columns: 4.5em 1fr auto auto;
  align-items: baseline;
  gap: 4px 16px;
  padding: 4px 6px;
  border-radius: 6px;
}

.side.followed {
  background: var(--followed);
}

.line {
  color: var(--faint);
  font-size: 0.75rem;
  font-weight: 600;
}

.name {
  font-weight: 600;
}

.imps {
  color: var(--ink-muted);
  font-variant-numeric: tabular-nums;
}

.vp {
  min-width: 5.5em;
  text-align: right;
  font-variant-numeric: tabular-nums;
}

.vp.win {
  font-weight: 700;
}
</style>
