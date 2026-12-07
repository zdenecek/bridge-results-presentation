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
              <template v-if="!r.bye">{{ partText(r.match, n) }}<sup v-if="partScored(r.match, n) !== undefined" class="boards">{{ partScored(r.match, n) }}/{{ boardsPerPart }}</sup><span v-if="partScored(r.match, n) !== undefined" class="progress" aria-hidden="true"><span :style="{ width: `${(100 * partScored(r.match, n)!) / boardsPerPart}%` }"></span></span></template>
            </td>
            <td class="num strong">{{ r.bye ? '' : `${r.match.impsNs} : ${r.match.impsEw}` }}</td>
            <td class="num">{{ r.match.ns.sitOut ? '' : vp(r.match.resultNs) }}</td>
            <td class="center muted">{{ r.bye ? '' : ':' }}</td>
            <td class="num vp-ew">{{ !r.match.ew || r.match.ew.sitOut ? '' : vp(r.match.resultEw) }}</td>
            <td v-if="hasAdjustments" class="num muted">{{ adjustment(r.match) }}</td>
          </tr>
        </tbody>
      </table>
    </template>

    <template v-if="showStandings && standings.length" #aside>
      <table class="standings">
        <thead>
          <tr>
            <th class="num"></th>
            <th>{{ $t('tc.tvStandings') }}</th>
            <th class="num">{{ resultLabel }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="s in standings" :key="s.participant.number">
            <td class="num muted">{{ formatTcRank(s) }}</td>
            <td>{{ s.participant.name }}</td>
            <td class="num strong">{{ formatNumber(s.score, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) }}</td>
          </tr>
        </tbody>
      </table>
    </template>
  </tc-projector>
</template>

<script setup lang="ts">
import { computed, shallowRef, watch } from 'vue';
import { useRoute } from 'vue-router';
import TcProjector from '@/components/tc/TcProjector.vue';
import { formatNumber, t } from '@/i18n';
import { useTcSource } from '@/tc/useTcSource';
import { tcCurrentRound } from '@/tc/progress';
import { projectorFooter, useProjectorRound } from '@/tc/projector';
import { formatTcRank } from '@/tc/format';
import { tcBoardCount } from '@/tc/mapTc';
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
      return { match: m, bye };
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

/** Boards scored in a part still being played. */
const boardsPerPart = computed(() => {
  const total = tcBoardCount(data.value?.boards ?? '');
  return total ? total / Math.max(1, parts.value.length) : 0;
});
function partScored(m: TcMatch, n: number): number | undefined {
  const g = segment(m, n);
  if (!live.value || !g?.started || !boardsPerPart.value || g.boardsCounted >= boardsPerPart.value) return undefined;
  return g.boardsCounted;
}

const hasAdjustments = computed(() => rows.value.some((r) => r.match.adjustmentNs || r.match.adjustmentEw));
const adjustment = (m: TcMatch) => m.adjustmentNs || m.adjustmentEw ? `${vp(m.adjustmentNs)} : ${vp(m.adjustmentEw)}` : '';

/** `?poradi=0` leaves the standings off the screen. */
const route = useRoute();
const showStandings = computed(() => route.query.poradi !== '0');
const standings = computed(() => allStandings.value.filter((s) => !s.participant.sitOut));

const tableOrder = (m: TcMatch) => Number(/(\d+)$/.exec(m.table)?.[1] ?? 0);
const vp = (v: number) => formatNumber(v, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

watch([source, subtitle], () => {
  if (source.value) document.title = `${subtitle.value || t('tc.tabMatches')} – ${source.value.title}`;
}, { immediate: true });
</script>

<style scoped>

/* The part being played: a faint warm tint. */
td.part.playing {
  background: #fdf6ee;
}

/* A thin bar along the bottom of a part in play: the share of its boards scored. */
td.part {
  position: relative;
}

.progress {
  position: absolute;
  left: 0.45em;
  right: 0.45em;
  bottom: 0.2em;
  height: 0.12em;
  border-radius: 0.06em;
  background: #e6e0d8;
}

.progress > span {
  display: block;
  height: 100%;
  border-radius: inherit;
  background: #a07444;
}

sup.boards {
  margin-left: 0.3em;
  color: #8a6a44;
  font-size: 0.55em;
  font-weight: 400;
  line-height: 0;
}

th.part,
td.part {
  font-weight: 500;
}

.vp-ew {
  text-align: left;
}
</style>
