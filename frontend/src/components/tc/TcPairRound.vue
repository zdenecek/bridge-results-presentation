<template>
  <section class="card table-card">
    <h3 class="round-head">
      <span>{{ $t('common.round', { n: round.round }) }}</span>
      <span class="muted">{{ $t('common.table') }} {{ round.table }}</span>
      <span v-if="bye" class="opponents muted">{{ $t('tc.bye') }}</span>
      <span v-else class="opponents">
        <template v-for="(o, i) in opponents" :key="o.number">
          <template v-if="i">, </template>
          <router-link :to="pairLink(o.number)" :class="{ 'followed-link': isFollowed(o) }">{{ o.name }}</router-link>
        </template>
      </span>
      <span class="round-result">
        <span class="score">{{ summary }}<tc-bar v-if="!bye" :value="barValue" :max="event.scoring === 'mp' ? 100 : 20" /></span>
        <span v-if="round.adjustment" class="adjustment" :class="{ explained: round.adjustments.length }"
              :title="tcAdjustmentsTitle(event, round.adjustments, false)">{{ $t('tc.adjustment') }} {{ signed(round.adjustment) }}</span>
        <span v-if="after" class="after">{{ $t('tc.afterRound', { place: placeText, total: formatTcScore(event, after.total) }) }}</span>
      </span>
    </h3>
    <div class="table-scroll">
      <table class="table tc-deal-rows">
        <thead>
          <tr>
            <sort-th :sort="sort" col="board" class="num">{{ $t('common.board') }}</sort-th>
            <sort-th :sort="sort" col="side" class="optional">{{ $t('tc.side') }}</sort-th>
            <sort-th :sort="sort" col="contract">{{ $t('common.contract') }}</sort-th>
            <sort-th :sort="sort" col="tricks" class="num">{{ $t('tc.tricks') }}</sort-th>
            <sort-th :sort="sort" col="lead" class="optional">{{ $t('common.lead') }}</sort-th>
            <sort-th :sort="sort" col="points" class="num">{{ $t('tc.points') }}</sort-th>
            <sort-th v-if="hasDatum" :sort="sort" col="datum" class="num optional">{{ $t('tc.datumShort') }}</sort-th>
            <sort-th :sort="sort" col="result" class="num">{{ event.scoring === 'mp' ? '%' : 'IMP' }}</sort-th>
          </tr>
        </thead>
        <tbody>
          <template v-for="b in sort.sorted.value" :key="b.board">
          <tr class="board-row" :class="{ opened: opened.has(b.board) }" @click="toggle(b.board)">
            <td class="num">
              <button type="button" class="deal-toggle" :aria-expanded="opened.has(b.board)"
                      :aria-label="$t('tc.showDeal', { n: b.board })" @click.stop="toggle(b.board)">
                <span class="chevron" aria-hidden="true">›</span>{{ b.board }}
              </button>
            </td>
            <td class="muted optional">{{ b.side }}</td>
            <td>
              <span v-if="b.score.artificial" class="muted">{{ b.score.artificial }}</span>
              <tc-weighted-score v-else-if="b.score.weighted" :score="b.score" points />
              <contract-partial v-else-if="b.score.contract" :key="contractText(b)"
                                :contract="contractText(b)" :declarer="b.score.declarer ?? ''" />
            </td>
            <td class="num">{{ b.score.overtricks !== undefined ? formatResult(b.score.overtricks) : '' }}</td>
            <td class="optional">
              <template v-if="b.score.lead"><suit-partial :suit="b.score.lead[0]!" />{{ b.score.lead.slice(1) }}</template>
            </td>
            <td class="num">{{ points(b) ?? '' }}</td>
            <td v-if="hasDatum" class="num muted optional">{{ b.datum ?? '' }}</td>
            <td class="num strong score">{{ formatTcBoardResult(event, b.result) }}<tc-bar v-if="event.scoring === 'mp'" :value="b.result" :max="100" /></td>
          </tr>
          <tr v-if="opened.has(b.board)" class="deal-row">
            <td :colspan="hasDatum ? 8 : 7">
              <tc-inline-deal :board="b.board" :as-played="tcAsPlayed(event, b.board)" :load-board="loadBoard" :live="live" :link="boardLink(b.board)" />
            </td>
          </tr>
          </template>
        </tbody>
      </table>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, reactive } from 'vue';
import ContractPartial from '@/components/partial/ContractPartial.vue';
import SuitPartial from '@/components/partial/SuitPartial.vue';
import SortTh from '@/components/tc/SortTh.vue';
import TcBar from '@/components/tc/TcBar.vue';
import TcWeightedScore from '@/components/tc/TcWeightedScore.vue';
import TcInlineDeal from '@/components/tc/TcInlineDeal.vue';
import { formatNumber, t } from '@/i18n';
import { formatContract, formatResult } from '@/model/Scoring';
import { formatTcBoardResult, formatTcScore, tcAdjustmentsTitle, tcAsPlayed } from '@/tc/format';
import { contractRank } from '@/tc/follow';
import { useSort } from '@/tc/useSort';
import { TcBoard, TcEvent, TcHistoryBoard, TcHistoryRound, TcParticipant } from '@/tc/types';
import { TcSource } from '@/tc/useTcSource';
import { TcStandingAfter } from '@/tc/progress';

const props = defineProps<{
  round: TcHistoryRound;
  event: TcEvent;
  source: TcSource;
  isFollowed: (p: TcParticipant) => boolean;
  /** Where the pair stood after this round. */
  after?: TcStandingAfter;
  loadBoard: (board: number) => Promise<TcBoard>;
}>();

const opened = reactive(new Set<number>());
const toggle = (board: number) => { if (!opened.delete(board)) opened.add(board); };
const live = computed(() => !!props.event.rounds.find((r) => r.round === props.round.round)?.live);

const placeText = computed(() => !props.after ? '' : props.after.place === props.after.placeTo
  ? String(props.after.place) : `${props.after.place}.–${props.after.placeTo}`);

const signed = (v: number) => (v > 0 ? '+' : '') + formatNumber(v, { maximumFractionDigits: 2 });

const bye = computed(() => props.round.opponents.length > 0 && props.round.opponents.every((o) => o.sitOut));
const opponents = computed(() => props.round.opponents.filter((o) => !o.sitOut));

/** The round's % in pairs, its VP in the swiss. */
const barValue = computed(() => props.event.scoring === 'mp'
  ? (props.round.boards.length ? props.round.result / props.round.boards.length : 0)
  : props.round.result);

const summary = computed(() => {
  const e = props.event;
  const r = props.round;
  if (bye.value) return '';
  if (e.scoring === 'mp') return formatTcScore(e, r.boards.length ? r.result / r.boards.length : 0);
  const imps = r.boards.reduce((sum, b) => sum + b.result, 0);
  return t('tc.roundImpVp', { imps: formatTcBoardResult(e, imps), vp: formatNumber(r.result, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) });
});

/** From the pair's side of the table. */
function points(b: TcHistoryBoard): number | undefined {
  if (b.score.contract === 'pass') return 0;
  const ns = b.score.nsScore;
  if (ns === undefined) return undefined;
  return b.side === 'NS' ? ns : -ns;
}

const sort = useSort(() => props.round.boards, {
  board: (b) => -b.board,
  side: (b) => b.side,
  contract: (b) => contractRank(b.score.contract),
  tricks: (b) => b.score.overtricks,
  lead: (b) => b.score.lead,
  points,
  result: (b) => b.result,
  datum: (b) => b.datum,
});

/** Only newer TC versions put the datum into private scores. */
const hasDatum = computed(() => props.round.boards.some((b) => b.datum !== undefined));

function contractText(b: TcHistoryBoard): string {
  return b.score.contract ? formatContract(b.score.contract) : '';
}

function boardLink(board: number) {
  return { name: props.source.routes.boards, params: { ...props.source.params, board: String(board) } };
}

function pairLink(pair: number) {
  return { name: props.source.routes.pair, params: { ...props.source.params, pair: String(pair) } };
}
</script>

<style scoped>
.muted {
  color: var(--ink-muted);
}

.round-head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 4px 14px;
}

.round-head .opponents {
  font-weight: 500;
}

.round-head .round-result {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  align-items: baseline;
  gap: 2px 12px;
  margin-left: auto;
  font-variant-numeric: tabular-nums;
}

.score {
  white-space: nowrap;
}

.round-head .after,
.round-head .adjustment {
  color: var(--ink-muted);
  font-size: 0.8125rem;
  font-weight: 500;
}

.followed-link {
  background: var(--followed);
  box-shadow: 0 0 0 3px var(--followed);
  border-radius: 2px;
}

@media (max-width: 520px) {
  .optional {
    display: none;
  }
}
</style>
