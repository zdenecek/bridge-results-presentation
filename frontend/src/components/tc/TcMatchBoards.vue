<template>
  <div class="match-boards">
    <p v-if="state === 'loading'" class="muted">{{ $t('tc.loading') }}</p>
    <p v-else-if="!rows.length" class="muted">{{ $t(!played ? 'tc.matchNotPlayed' : live ? 'tc.boardsAfterRound' : 'tc.noBoardsYet') }}</p>
    <div v-else class="table-scroll">
      <table class="table tc-deal-rows">
        <thead>
          <tr>
            <th class="num">{{ $t('common.board') }}</th>
            <th>{{ $t('common.contract') }}</th>
            <th class="optional">{{ $t('common.lead') }}</th>
            <th class="num">NS</th>
            <th class="num optional">{{ $t('tc.datumShort') }}</th>
            <th class="num">IMP NS</th>
            <th class="num optional">IMP EW</th>
          </tr>
        </thead>
        <tbody>
          <template v-for="r in rows" :key="r.number">
          <tr class="board-row" :class="{ opened: opened.has(r.number) }" @click="toggle(r.number)">
            <td class="num">
              <button type="button" class="deal-toggle" :aria-expanded="opened.has(r.number)"
                      :aria-label="$t('tc.showDeal', { n: r.number })" @click.stop="toggle(r.number)">
                <span class="chevron" aria-hidden="true">›</span>{{ r.number }}
              </button>
            </td>
            <td class="contract-cell">
              <span v-if="r.row.score?.artificial" class="muted">{{ r.row.score.artificial }}</span>
              <tc-weighted-score v-else-if="r.row.score?.weighted" :score="r.row.score" points />
              <template v-else-if="r.row.score?.contract">
                <contract-partial :key="contractText(r.row.score)" :contract="contractText(r.row.score)" :declarer="r.row.score.declarer ?? ''" />
                <span v-if="r.row.score.overtricks !== undefined" class="tricks">{{ formatResult(r.row.score.overtricks) }}</span>
              </template>
            </td>
            <td class="optional">
              <template v-if="r.row.score?.lead"><suit-partial :suit="r.row.score.lead[0]!" />{{ r.row.score.lead.slice(1) }}</template>
            </td>
            <td class="num">{{ r.row.score?.weighted ? '' : signed(r.row.score?.nsScore) }}</td>
            <td class="num muted optional">{{ r.datum ?? '' }}</td>
            <td class="num" :class="{ strong: r.row.nsResult > 0 }">{{ imp(r.row.nsResult) }}</td>
            <td class="num optional" :class="{ strong: r.row.ewResult > 0 }">{{ imp(r.row.ewResult) }}</td>
          </tr>
          <tr v-if="opened.has(r.number)" class="deal-row">
            <td colspan="7">
              <tc-inline-deal :board="r.number" :as-played="r.number" :load-board="loadBoard" :live="live" :link="boardLink(r.number)" />
            </td>
          </tr>
          </template>
        </tbody>
        <tfoot>
          <tr>
            <td colspan="5" class="muted">{{ $t('common.total') }}</td>
            <td class="num strong">{{ match.impsNs }}</td>
            <td class="num strong optional">{{ match.impsEw }}</td>
          </tr>
        </tfoot>
      </table>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref, shallowRef } from 'vue';
import ContractPartial from '@/components/partial/ContractPartial.vue';
import TcWeightedScore from '@/components/tc/TcWeightedScore.vue';
import TcInlineDeal from '@/components/tc/TcInlineDeal.vue';
import SuitPartial from '@/components/partial/SuitPartial.vue';
import { formatNumber } from '@/i18n';
import { formatContract, formatResult } from '@/model/Scoring';
import { tcDatum } from '@/tc/progress';
import { TcBoard, TcBoardRow, TcHistory, TcMatch, TcScore } from '@/tc/types';
import { TcSource } from '@/tc/useTcSource';

/**
 * One match of a round, board by board, as TC shows it when its result is opened. The scores
 * come from the board files, which TC updates during play before the pairs' own files.
 */
const props = defineProps<{
  match: TcMatch;
  round: number;
  boards: number[];
  loadBoard: (board: number) => Promise<TcBoard>;
  /** TC publishes the boards of a round only once it is over. */
  live?: boolean;
  /** The NS pair's scorecard, for boards whose file TC has not published yet. */
  loadHistory?: (pair: number) => Promise<TcHistory>;
  source: TcSource;
}>();

const state = ref<'loading' | 'loaded'>('loading');
const opened = reactive(new Set<number>());
const toggle = (board: number) => { if (!opened.delete(board)) opened.add(board); };
const played = computed(() => props.match.resultNs + props.match.resultEw > 0);
type Line = { number: number; row: Pick<TcBoardRow, 'score' | 'nsResult' | 'ewResult'>; datum?: number };
const rows = shallowRef<Line[]>([]);

onMounted(async () => {
  const [boards, history] = await Promise.all([
    Promise.all(props.boards.map((n) => props.loadBoard(n).catch(() => null))),
    props.loadHistory ? props.loadHistory(props.match.ns.number).catch(() => null) : Promise.resolve(null),
  ]);
  const scorecard = history?.rounds.find((r) => r.round === props.round);
  rows.value = props.boards.flatMap((number, i): Line[] => {
    const board = boards[i];
    const row = board?.rows.find((r) => r.round === props.round && r.ns.some((p) => p.number === props.match.ns.number));
    if (board && row) return [{ number, row, datum: tcDatum(board) }];
    const own = scorecard?.boards.find((b) => b.board === number);
    if (!own) return [];
    const ns = own.side === 'NS' ? own.result : -own.result;
    return [{ number, row: { score: own.score, nsResult: ns, ewResult: -ns }, datum: own.datum }];
  });
  state.value = 'loaded';
});

const imp = (v: number) => (v > 0 ? '+' : '') + formatNumber(v, { maximumFractionDigits: 2 });
const signed = (v: number | undefined) => (v === undefined ? '' : v > 0 ? `+${v}` : String(v));

function contractText(score: TcScore): string {
  return score.contract ? formatContract(score.contract) : '';
}

function boardLink(board: number) {
  return { name: props.source.routes.boards, params: { ...props.source.params, board: String(board) } };
}
</script>

<style scoped>
.match-boards {
  padding: 0;
}

.muted {
  color: var(--ink-muted);
}

.contract-cell {
  white-space: nowrap;
}

.tricks {
  margin-left: 6px;
  color: var(--ink-muted);
}

tfoot td {
  border-bottom: none;
}

/* On a phone one IMP column for NS is enough: EW has the same with the other sign. */
@media (max-width: 640px) {
  .optional {
    display: none;
  }
}
</style>
