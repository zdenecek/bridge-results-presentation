<template>
  <tc-projector :title="title" :subtitle="subtitle" :rows="rows" :live="live" :message="message" :footer="projectorFooter" :extra="standings">
    <template #default="{ rows: chunk }">
      <table>
        <thead>
          <tr>
            <th class="num">{{ $t('common.table') }}</th>
            <th>{{ teams ? $t('tc.host') : 'NS' }}</th>
            <th>{{ teams ? $t('tc.guest') : 'EW' }}</th>
            <th v-for="n in parts" :key="n" class="num part">{{ $t('tc.matchPart', { n }) }}</th>
            <th class="num">IMP</th>
            <th class="center" colspan="3">{{ resultLabel }}</th>
            <th v-if="hasAdjustments" class="num">{{ $t('tc.adjustment') }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="r in chunk" :key="r.match.table">
            <td class="num strong">{{ r.bye ? '' : r.match.table }}</td>
            <td>
              <span v-if="r.match.ns.sitOut" class="muted">{{ $t('tc.bye') }}</span><template v-else>{{ r.match.ns.name }}</template>
            </td>
            <td>
              <span v-if="!r.match.ew || r.match.ew.sitOut" class="muted">{{ $t('tc.bye') }}</span><template v-else>{{ r.match.ew.name }}</template>
            </td>
            <td v-for="n in parts" :key="n" class="num part" :class="{ playing: segment(r.match, n)?.live, muted: !segment(r.match, n)?.started }">
              <template v-if="!r.bye">{{ partText(r.match, n) }}</template>
            </td>
            <td class="num strong">{{ r.bye ? '' : `${r.match.impsNs} : ${r.match.impsEw}` }}</td>
            <td class="num" :class="{ 'strong win': r.winner === 0 }">{{ r.match.ns.sitOut ? '' : vp(r.match.resultNs) }}</td>
            <td class="center muted">{{ r.bye ? '' : ':' }}</td>
            <td class="num vp-ew" :class="{ 'strong win': r.winner === 1 }">{{ !r.match.ew || r.match.ew.sitOut ? '' : vp(r.match.resultEw) }}</td>
            <td v-if="hasAdjustments" class="num muted">{{ adjustment(r.match) }}</td>
          </tr>
        </tbody>
      </table>
    </template>

    <template v-if="standings.length" #aside>
      <div class="standings">
        <table v-for="(part, i) in standingColumns" :key="i">
          <thead>
            <tr>
              <th class="num">{{ $t('common.rank') }}</th>
              <th>{{ teams ? $t('tc.team') : $t('common.pair') }}</th>
              <th class="num">{{ $t('common.total') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="s in part" :key="s.participant.number">
              <td class="num">{{ formatTcRank(s) }}</td>
              <td>{{ s.participant.name }}</td>
              <td class="num strong">{{ formatTcScore(event!, s.score) }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </template>
  </tc-projector>
</template>

<script setup lang="ts">
import { computed, shallowRef, watch } from 'vue';
import TcProjector from '@/components/tc/TcProjector.vue';
import { formatNumber, t } from '@/i18n';
import { useTcSource } from '@/tc/useTcSource';
import { tcCurrentRound } from '@/tc/progress';
import { projectorFooter, useProjectorRound } from '@/tc/projector';
import { formatTcRank, formatTcScore } from '@/tc/format';
import { TcMatch, TcRound, TcStanding } from '@/tc/types';

const { source, tc, event, state } = useTcSource({ poll: true });

const fallback = computed(() => event.value ? tcCurrentRound(event.value) ?? event.value.rounds[0]?.round : undefined);
const round = useProjectorRound(fallback, computed(() => event.value?.rounds.map((r) => r.round) ?? []));
const info = computed(() => event.value?.rounds.find((r) => r.round === round.value));

const data = shallowRef<TcRound | null>(null);
const dataState = shallowRef<'loading' | 'loaded' | 'error'>('loading');
const allStandings = shallowRef<TcStanding[]>([]);
watch(() => [tc.value, info.value] as const, async ([loaded, r]) => {
  if (!loaded || !r) return;
  try {
    [data.value, allStandings.value] = await Promise.all([loaded.round(r.session, r.round), loaded.standings().catch(() => [])]);
    dataState.value = 'loaded';
  } catch (e) {
    console.error(e);
    dataState.value = 'error';
  }
}, { immediate: true });

const teams = computed(() => event.value?.kind === 'teams');
const live = computed(() => !!info.value?.live);
const resultLabel = computed(() => event.value?.scoring === 'mp' ? '%' : 'VP');
const title = computed(() => source.value?.title ?? '');
const subtitle = computed(() => round.value ? t(live.value ? 'tc.roundRunning' : 'tc.roundResultsOf', { n: round.value }) : '');

const message = computed(() => {
  if (state.value === 'error' || dataState.value === 'error') return t('tc.error');
  if (state.value === 'loading' || dataState.value === 'loading') return t('tc.loading');
  if (!event.value?.hasRoundResults || !info.value) return t('tc.notPlayedYet');
  return rows.value.length ? undefined : t('tc.notPlayedYet');
});

/** Players' matches by table, the bye last; Jack's stand-in tables stay off the screen. */
const rows = computed(() => {
  const known = new Set(event.value?.participants ?? []);
  return (data.value?.matches ?? [])
    .filter((m) => [m.ns, m.ew].some((p) => p && known.has(p.number)))
    .map((m) => {
      const bye = m.ns.sitOut || !m.ew || !!m.ew.sitOut;
      return { match: m, bye, winner: winner(m, bye) };
    })
    .sort((a, b) => Number(a.bye) - Number(b.bye) || tableOrder(a.match) - tableOrder(b.match));
});

/** The parts of the round's matches, numbered from 1: a column each when there are more. */
const parts = computed(() => {
  const most = Math.max(0, ...(data.value?.matches ?? []).map((m) => m.segments.length));
  return most > 1 ? Array.from({ length: most }, (_, i) => i + 1) : [];
});
const segment = (m: TcMatch, n: number) => m.segments[n - 1];
function partText(m: TcMatch, n: number): string {
  const g = segment(m, n);
  return g?.started ? `${g.impsNs} : ${g.impsEw}` : '–';
}

const hasAdjustments = computed(() => rows.value.some((r) => r.match.adjustmentNs || r.match.adjustmentEw));
const adjustment = (m: TcMatch) => m.adjustmentNs || m.adjustmentEw ? `${vp(m.adjustmentNs)} : ${vp(m.adjustmentEw)}` : '';

const standings = computed(() => allStandings.value.filter((s) => !s.participant.sitOut));
/** The standings in two columns side by side, under the matches. */
const standingColumns = computed(() => {
  const half = Math.ceil(standings.value.length / 2);
  return [standings.value.slice(0, half), standings.value.slice(half)].filter((c) => c.length);
});

const tableOrder = (m: TcMatch) => Number(/(\d+)$/.exec(m.table)?.[1] ?? 0);
const winner = (m: TcMatch, bye: boolean) => bye || m.resultNs === m.resultEw ? -1 : m.resultNs > m.resultEw ? 0 : 1;
const vp = (v: number) => formatNumber(v, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

watch([source, subtitle], () => {
  if (source.value) document.title = `${subtitle.value || t('tc.tabMatches')} – ${source.value.title}`;
}, { immediate: true });
</script>

<style scoped>
.standings {
  display: grid;
  align-items: start;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0 3vw;
}

/* The part being played: a faint warm tint. */
td.part.playing {
  background: #fdf6ee;
}

th.part,
td.part {
  font-weight: 500;
}

.vp-ew {
  text-align: left;
}
</style>
