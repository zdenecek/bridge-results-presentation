<template>
  <section class="card table-card">
    <h3>{{ $t('tc.teamMatches') }}</h3>
    <div class="table-scroll">
      <table class="table">
        <thead>
          <tr>
            <th class="num">{{ $t('common.roundCol') }}</th>
            <th class="optional">{{ $t('common.table') }}</th>
            <th>{{ $t('common.opponents') }}</th>
            <th class="num">IMP</th>
            <th class="num">VP</th>
            <th class="num optional">{{ $t('tc.standingAfter') }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="r in history.rounds" :key="r.round" :class="{ upcoming: !played(r.round) }">
            <td class="num">{{ r.round }}</td>
            <td class="muted optional">{{ r.table }}</td>
            <td class="col-name">
              <template v-if="opponent(r)">
                <router-link :to="teamLink(opponent(r)!.number)">{{ opponent(r)!.name }}</router-link>
              </template>
              <span v-else class="muted">{{ $t('tc.bye') }}</span>
            </td>
            <td class="num">
              <router-link v-if="opponent(r) && played(r.round)" :to="matchLink(r.round, r.table)" :title="$t('tc.showMatch')">
                {{ r.imps.we }} : {{ r.imps.opponents }}
              </router-link>
            </td>
            <td class="num strong score">
              <template v-if="played(r.round)">
                <span v-if="r.adjustment" class="adjusted explained" :title="tcAdjustmentsTitle(event, r.adjustments, false)" tabindex="0">{{ signed(r.adjustment) }}</span>
                {{ vp(r.result) }}<tc-bar :value="r.result" :max="20" />
              </template>
            </td>
            <td class="num muted optional">{{ played(r.round) ? after(r.round) : '' }}</td>
          </tr>
        </tbody>
      </table>
    </div>
  </section>
</template>

<script setup lang="ts">
import TcBar from '@/components/tc/TcBar.vue';
import { formatNumber } from '@/i18n';
import { tcAdjustmentsTitle } from '@/tc/format';
import { isRoundPlayed, TcStandingAfter } from '@/tc/progress';
import { TcEvent, TcHistory, TcHistoryRound } from '@/tc/types';
import { TcSource } from '@/tc/useTcSource';

/** A team's matches, one line a round, each opening its match board by board. */
const props = defineProps<{
  history: TcHistory;
  source: TcSource;
  progress: Map<number, TcStandingAfter>;
  event: TcEvent;
}>();

const played = (round: number) => isRoundPlayed(props.event, round);

const vp = (v: number) => formatNumber(v, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const signed = (v: number) => (v > 0 ? '+' : '−') + vp(Math.abs(v));
const opponent = (r: TcHistoryRound) => r.opponents.find((o) => !o.sitOut);

function after(round: number): string {
  const a = props.progress.get(round);
  if (!a) return '';
  return `${a.place === a.placeTo ? a.place : `${a.place}–${a.placeTo}`}. · ${vp(a.total)}`;
}

function teamLink(team: number) {
  return { name: props.source.routes.pair, params: { ...props.source.params, pair: String(team) } };
}

function matchLink(round: number, table: string) {
  return { name: props.source.routes.match, params: { ...props.source.params, match: String(round), table } };
}
</script>

<style scoped>
.adjusted {
  margin-right: 6px;
  color: var(--ink-muted);
  font-weight: normal;
  font-size: 0.85em;
}

.muted {
  color: var(--ink-muted);
}

tr.upcoming td {
  color: var(--ink-muted);
}

td.score {
  white-space: nowrap;
}

@media (max-width: 520px) {
  .optional {
    display: none;
  }
}
</style>
