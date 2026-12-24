<template>
  <div class="table-scroll">
    <table class="table table-results" :class="{ compact: settings.compactPairs }">
      <thead>
        <tr>
          <sort-th :sort="sort" col="ns" class="stacked">{{ $t('common.pairs') }}</sort-th>
          <sort-th :sort="sort" col="ns" class="wide-only">NS</sort-th>
          <sort-th :sort="sort" col="ew" class="wide-only">EW</sort-th>
          <sort-th :sort="sort" col="contract" class="contract">{{ $t('common.contract') }}</sort-th>
          <sort-th :sort="sort" col="lead" class="lead-col">{{ $t('common.lead') }}</sort-th>
          <sort-th :sort="sort" col="nsScore" class="num wide-only">NS</sort-th>
          <sort-th :sort="sort" col="ewScore" class="num wide-only">EW</sort-th>
          <sort-th :sort="sort" col="nsScore" class="num stacked">NS</sort-th>
          <sort-th :sort="sort" col="nsResult" class="num stacked">{{ unit }}</sort-th>
          <sort-th :sort="sort" col="nsResult" class="num wide-only">{{ unit }}<br>NS</sort-th>
          <sort-th :sort="sort" col="ewResult" class="num wide-only">{{ unit }}<br>EW</sort-th>
          <th v-if="jack"><span class="visually-hidden">{{ $t('tc.replay') }}</span></th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="(row, i) in sort.sorted.value" :key="i" :class="{ followed: rowFollowed(row), robot: isRobot?.(row) }">
          <td class="col-name stacked">
            <span v-for="side in (['ns', 'ew'] as const)" :key="side" class="line"
                  :class="{ 'followed-name': sideFollowed(row, side) }">
              <span class="side">{{ side.toUpperCase() }}</span>
              <span v-if="isRobot?.(row)">{{ robotName(row, side) }}</span>
              <router-link v-for="p in row[side]" v-else :key="p.number" :to="pairLink(p.number)"
                           :title="seated(row, side) ? p.name : undefined">
                <template v-for="(n, j) in surnames(row, side, p)" :key="j">{{ j ? ' ' : '' }}<span :class="{ player: surnames(row, side, p).length > 1 }">{{ n }}</span></template>
              </router-link>
            </span>
          </td>
          <td v-for="side in (['ns', 'ew'] as const)" :key="side" class="col-name wide-only"
              :class="{ 'followed-name': sideFollowed(row, side) }">
            <span v-if="isRobot?.(row)">{{ robotName(row, side) }}</span>
            <router-link v-for="p in row[side]" v-else :key="p.number" :to="pairLink(p.number)" :title="p.name">
              <template v-if="initials(row, side, p)">
                <template v-for="(n, j) in initials(row, side, p)" :key="j">{{ j ? ' ' : '' }}<span class="player">{{ n }}</span></template>
              </template>
              <template v-else>{{ (seated(row, side) ?? p).name }}</template>
              <span v-if="seated(row, side)" class="team">{{ p.name }}</span>
            </router-link>
          </td>
          <template v-if="row.score?.weighted">
            <td colspan="2" class="stacked"><tc-weighted-score :score="row.score" points /></td>
            <td colspan="4" class="wide-only"><tc-weighted-score :score="row.score" points /></td>
          </template>
          <template v-else-if="row.score?.artificial || !row.score">
            <td colspan="2" class="muted stacked">{{ row.score?.artificial ?? $t('common.notPlayed') }}</td>
            <td colspan="4" class="muted wide-only">{{ row.score?.artificial ?? $t('common.notPlayed') }}</td>
          </template>
          <template v-else>
            <td class="contract-cell">
              <contract-partial v-if="row.score.contract" :key="contractText(row.score)"
                                :contract="contractText(row.score)" :declarer="row.score.declarer ?? ''" />
              <span v-if="row.score.overtricks !== undefined" class="tricks">{{ formatResult(row.score.overtricks) }}</span>
            </td>
            <td class="lead-col">
              <template v-if="row.score.lead"><suit-partial :suit="row.score.lead[0]!" />{{ row.score.lead.slice(1) }}</template>
            </td>
            <td class="num wide-only">{{ (row.score.nsScore ?? 0) > 0 ? row.score.nsScore : '' }}</td>
            <td class="num wide-only">{{ (row.score.nsScore ?? 0) < 0 ? -row.score.nsScore! : '' }}</td>
            <td class="num stacked">{{ signed(row.score.nsScore) }}</td>
          </template>
          <td class="num stacked result-pair">
            <span class="strong">{{ formatTcBoardResult(event, row.nsResult) }}</span>
            <span v-if="event.scoring === 'mp' || row.ewResult !== -row.nsResult">{{ formatTcBoardResult(event, row.ewResult) }}</span>
          </td>
          <td class="num strong wide-only score">{{ formatTcBoardResult(event, row.nsResult) }}<tc-bar v-if="event.scoring === 'mp'" :value="row.nsResult" :max="100" /></td>
          <td class="num wide-only score">{{ formatTcBoardResult(event, row.ewResult) }}<tc-bar v-if="event.scoring === 'mp'" :value="row.ewResult" :max="100" /></td>
          <td v-if="jack" class="replay">
            <a v-if="replayUrl(row)" :href="replayUrl(row)" target="_blank" rel="noopener" :title="$t('tc.replayBbo')">▶</a>
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>

<script setup lang="ts">
import { settings } from '@/settings';
import { computed } from 'vue';
import ContractPartial from '@/components/partial/ContractPartial.vue';
import TcWeightedScore from '@/components/tc/TcWeightedScore.vue';
import SuitPartial from '@/components/partial/SuitPartial.vue';
import SortTh from '@/components/tc/SortTh.vue';
import TcBar from '@/components/tc/TcBar.vue';
import { tcInitials, tcSurnames } from '@/tc/names';
import { formatContract, formatResult } from '@/model/Scoring';
import { formatTcBoardResult } from '@/tc/format';
import { contractRank } from '@/tc/follow';
import { useSort } from '@/tc/useSort';
import { TcBoard, TcBoardRow, TcEvent, TcParticipant, TcRoom, TcScore } from '@/tc/types';
import { JackPbn } from '@/parse/JackPbnParser';
import { jackGame, jackName, jackSystems } from '@/tc/jack';
import { getBBOPlayUrl } from '@/utils/handviewers';
import { TcSource } from '@/tc/useTcSource';

const props = defineProps<{
  rows: TcBoardRow[];
  event: TcEvent;
  source: TcSource;
  isFollowed: (p: TcParticipant) => boolean;
  /** Overrides `isFollowed` for a row, when it knows who sat there. */
  followRow?: (row: TcBoardRow) => boolean | undefined;
  /** Teams: the pairs that sat at the row's table; the teams are named beside them. */
  room?: (row: TcBoardRow) => TcRoom | undefined;
  /** Rows of TC's robot pairs: shown as Jack, greyed and without links. */
  isRobot?: (row: TcBoardRow) => boolean;
  /** Jack's games for the robot tables, to replay them in the BBO handviewer. */
  jack?: JackPbn | null;
  board?: TcBoard;
}>();

const unit = computed(() => props.event.scoring === 'mp' ? '%' : 'IMP');

const names = (r: TcBoardRow, side: 'ns' | 'ew') => props.isRobot?.(r) ? robotName(r, side) : r[side].map((p) => p.name).join(', ');
const sort = useSort(() => props.rows, {
  ns: (r) => names(r, 'ns'),
  ew: (r) => names(r, 'ew'),
  contract: (r) => contractRank(r.score?.contract),
  lead: (r) => r.score?.lead,
  nsScore: (r) => r.score?.nsScore,
  ewScore: (r) => r.score?.nsScore === undefined ? undefined : -r.score.nsScore,
  nsResult: (r) => r.nsResult,
  ewResult: (r) => r.ewResult,
});

/** Teams: the pair that sat on the side, when the segment file names its players. */
function seated(r: TcBoardRow, side: 'ns' | 'ew'): TcParticipant | undefined {
  const pair = props.room?.(r)?.[side];
  return pair && tcInitials(pair) ? pair : undefined;
}

/** "Russell –", "Táborský": a pair breaks only between its players. */
const dashed = (names: string[]) => names.map((n, i) => i < names.length - 1 ? `${n} –` : n);

/** Players' surnames, each kept whole; a team's name may break between its words. */
const surnames = (r: TcBoardRow, side: 'ns' | 'ew', p: TcParticipant) => dashed(tcSurnames(seated(r, side) ?? p));

function initials(r: TcBoardRow, side: 'ns' | 'ew', p: TcParticipant): string[] | undefined {
  const names = tcInitials(seated(r, side) ?? p);
  return names && dashed(names);
}

const signed = (v: number | undefined) => (v === undefined ? '' : v > 0 ? `+${v}` : String(v));

const rowFollowed = (r: TcBoardRow) => props.followRow?.(r) ?? [...r.ns, ...r.ew].some((p) => props.isFollowed(p));
const sideFollowed = (r: TcBoardRow, side: 'ns' | 'ew') => rowFollowed(r) && r[side].some((p) => props.isFollowed(p));

function contractText(score: TcScore): string {
  return score.contract ? formatContract(score.contract) : '';
}

function robotName(row: TcBoardRow, side: 'ns' | 'ew'): string {
  const game = props.jack && props.board ? jackGame(props.jack, props.board.number, row) : undefined;
  const systems = game ? { ns: game.systemNS, ew: game.systemEW }
    : jackSystems(props.jack, props.board?.number, row.table);
  return jackName(systems[side]);
}

function replayUrl(row: TcBoardRow): string | undefined {
  if (!props.jack || !props.board?.board) return undefined;
  const game = jackGame(props.jack, props.board.number, row);
  return game ? getBBOPlayUrl(props.board.board, props.board.number, game.auction!, game.play!) : undefined;
}

function pairLink(pair: number) {
  return { name: props.source.routes.pair, params: { ...props.source.params, pair: String(pair) } };
}
</script>

<style scoped>
/* Tighter than other tables, so that both pairs' names fit on one line beside the deal. */
.table.table-results {
  font-size: 0.875rem;
}

.table.table-results th,
.table.table-results td {
  padding-left: 5px;
  padding-right: 5px;
}

.muted {
  color: var(--ink-muted);
}

.col-name a,
.col-name span {
  display: block;
}

.robot td {
  color: var(--ink-muted);
}

.replay a {
  color: var(--felt);
  text-decoration: none;
}

.visually-hidden {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
}

.stacked {
  display: none;
}

.contract-cell {
  white-space: nowrap;
}

/* A pair breaks between its two players, never inside a name, and only when the table would not fit otherwise. */
.wide-only.col-name {
  min-width: 0;
}

.col-name .player {
  display: inline;
  white-space: nowrap;
}

.result-pair span {
  display: block;
}

.col-name .team {
  color: var(--ink-muted);
  font-size: 0.75rem;
}

.tricks {
  margin-left: 6px;
  color: var(--ink-muted);
}

.stacked .line {
  display: flex;
  gap: 6px;
  align-items: baseline;
}

.stacked .side {
  flex: none;
  min-width: 1.6em;
  color: var(--faint);
  font-size: 0.6875rem;
  font-weight: 600;
}

/* On a phone NS and EW share one column, one line each, unless turned off in the table menu. */
@media (max-width: 640px) {
  .compact .stacked {
    display: table-cell;
  }

  .compact .wide-only {
    display: none;
  }
}

td.score {
  white-space: nowrap;
}
</style>
