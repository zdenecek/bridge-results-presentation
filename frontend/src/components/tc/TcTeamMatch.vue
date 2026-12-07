<template>
  <section v-for="part in parts" :key="part.info.segment" class="card table-card team-part">
    <h3 class="part-head">
      <span>{{ $t('tc.matchPart', { n: part.info.segment + 1 }) }}</span>
      <span v-if="part.info.live" class="live-note"><span class="live-dot" aria-hidden="true"></span>{{ $t('tc.liveBoards', { n: part.info.boardsCounted }) }}</span>
      <span class="part-imps">{{ part.info.impsNs }} : {{ part.info.impsEw }} IMP</span>
    </h3>

    <p v-if="part.state === 'loading'" class="muted">{{ $t('tc.loading') }}</p>
    <p v-else-if="!part.data" class="muted">{{ $t(part.info.started ? 'tc.boardsAfterRound' : 'tc.matchNotPlayed') }}</p>

    <template v-else>
      <dl class="rooms">
        <div>
          <dt>{{ $t('tc.openRoom') }}</dt>
          <dd><span class="line">NS</span> {{ names(part.data.open.ns) }} <span class="muted">({{ part.data.host.name }})</span></dd>
          <dd><span class="line">EW</span> {{ names(part.data.open.ew) }} <span class="muted">({{ part.data.guest.name }})</span></dd>
        </div>
        <div>
          <dt>{{ $t('tc.closedRoom') }}</dt>
          <dd><span class="line">NS</span> {{ names(part.data.closed.ns) }} <span class="muted">({{ part.data.guest.name }})</span></dd>
          <dd><span class="line">EW</span> {{ names(part.data.closed.ew) }} <span class="muted">({{ part.data.host.name }})</span></dd>
        </div>
      </dl>

      <div class="table-scroll">
        <table class="table">
          <thead>
            <tr>
              <th rowspan="2" class="num"><span class="wide-text">{{ $t('common.board') }}</span><span class="narrow-text" :title="$t('common.board')">#</span></th>
              <th colspan="2" class="room wide-only">{{ $t('tc.openShort') }}</th>
              <th class="room narrow-only">{{ $t('tc.openShort') }}</th>
              <th colspan="2" class="room wide-only">{{ $t('tc.closedShort') }}</th>
              <th class="room narrow-only">{{ $t('tc.closedShort') }}</th>
              <th colspan="2" class="room wide-only">IMP</th>
              <th rowspan="2" class="num narrow-only" :title="part.data.host.name">IMP<br>{{ short(part.data.host) }}</th>
            </tr>
            <tr>
              <th>{{ $t('common.contract') }}</th>
              <th class="num wide-only">NS</th>
              <th>{{ $t('common.contract') }}</th>
              <th class="num wide-only">NS</th>
              <th class="num team-col wide-only" :title="part.data.host.name">{{ short(part.data.host) }}</th>
              <th class="num team-col wide-only" :title="part.data.guest.name">{{ short(part.data.guest) }}</th>
            </tr>
          </thead>
          <tbody>
            <template v-for="b in part.data.boards" :key="b.board">
              <tr class="board-row" :class="{ opened: opened.has(b.board) }" @click="toggle(b.board)">
                <td class="num">
                  <button type="button" class="deal-toggle" :aria-expanded="opened.has(b.board)"
                          :aria-label="$t('tc.showDeal', { n: b.asPlayed })" @click.stop="toggle(b.board)">
                    <span class="chevron" aria-hidden="true">›</span>{{ b.asPlayed }}
                  </button>
                </td>
                <td class="contract-cell"><tc-score-cell :score="b.open" /><span v-if="!b.open?.weighted" class="narrow-score">{{ signed(b.open?.nsScore) }}</span></td>
                <td class="num wide-only">{{ b.open?.weighted ? '' : signed(b.open?.nsScore) }}</td>
                <td class="contract-cell"><tc-score-cell :score="b.closed" /><span v-if="!b.closed?.weighted" class="narrow-score">{{ signed(b.closed?.nsScore) }}</span></td>
                <td class="num wide-only">{{ b.closed?.weighted ? '' : signed(b.closed?.nsScore) }}</td>
                <td class="num wide-only" :class="{ strong: b.impsHost > 0 }">{{ b.impsHost > 0 ? b.impsHost : '' }}</td>
                <td class="num wide-only" :class="{ strong: b.impsGuest > 0 }">{{ b.impsGuest > 0 ? b.impsGuest : '' }}</td>
                <td class="num narrow-only strong">{{ signed(b.impsHost - b.impsGuest || undefined) }}</td>
              </tr>
              <tr v-if="opened.has(b.board)" class="deal-row">
                <td colspan="7" class="wide-only"><tc-inline-deal :board="b.board" :as-played="b.asPlayed" :load-board="loadBoard" :live="part.info.live" :link="boardLink(b.board)" /></td>
                <td colspan="4" class="narrow-only"><tc-inline-deal :board="b.board" :as-played="b.asPlayed" :load-board="loadBoard" :live="part.info.live" :link="boardLink(b.board)" /></td>
              </tr>
            </template>
          </tbody>
          <tfoot>
            <tr>
              <td colspan="5" class="muted wide-only">{{ $t('tc.partTotal') }}</td>
              <td colspan="3" class="muted narrow-only">{{ $t('tc.partTotal') }}</td>
              <td class="num strong wide-only">{{ part.data.impsHost }}</td>
              <td class="num strong wide-only">{{ part.data.impsGuest }}</td>
              <td class="num strong narrow-only">{{ part.data.impsHost }}:{{ part.data.impsGuest }}</td>
            </tr>
            <tr v-if="part.info.segment > 0">
              <td colspan="5" class="muted wide-only">{{ $t('tc.afterPart') }}</td>
              <td colspan="3" class="muted narrow-only">{{ $t('tc.afterPart') }}</td>
              <td class="num wide-only">{{ part.data.afterHost }}</td>
              <td class="num wide-only">{{ part.data.afterGuest }}</td>
              <td class="num narrow-only">{{ part.data.afterHost }}:{{ part.data.afterGuest }}</td>
            </tr>
          </tfoot>
        </table>
      </div>
    </template>
  </section>
</template>

<script setup lang="ts">
import { reactive, watch } from 'vue';
import TcScoreCell from '@/components/tc/TcScoreCell.vue';
import TcInlineDeal from '@/components/tc/TcInlineDeal.vue';
import { TcBoard, TcMatch, TcMatchSegment, TcParticipant, TcSegment } from '@/tc/types';
import { TcSource } from '@/tc/useTcSource';

/** A teams match part by part, both rooms board by board, from TC's `s` files. */
const props = defineProps<{
  match: TcMatch;
  session: number;
  round: number;
  loadSegment: (table: string, session: number, round: number, segment: number) => Promise<TcSegment>;
  loadBoard: (board: number) => Promise<TcBoard>;
  source: TcSource;
}>();

type Part = { info: TcMatchSegment; state: 'loading' | 'loaded'; data: TcSegment | null };
const parts = reactive<Part[]>([]);

watch(() => props.match, (match) => {
  parts.splice(0, parts.length, ...match.segments.map((info): Part => ({ info, state: 'loading', data: null })));
  parts.forEach((part) => {
    props.loadSegment(match.table, props.session, props.round, part.info.segment)
      .then((data) => { part.data = data; })
      .catch(() => { part.data = null; })
      .finally(() => { part.state = 'loaded'; });
  });
}, { immediate: true });

/** Boards whose deal is open under their row. */
const opened = reactive(new Set<number>());
const toggle = (board: number) => { if (!opened.delete(board)) opened.add(board); };

const names = (p: TcParticipant) => p.people.map((x) => x.name).join(' – ') || p.name;
const short = (team: TcParticipant) => team.name.length > 10 ? `${team.name.slice(0, 9)}…` : team.name;
const signed = (v: number | undefined) => (v === undefined ? '' : v > 0 ? `+${v}` : String(v));

function boardLink(board: number) {
  return { name: props.source.routes.boards, params: { ...props.source.params, board: String(board) } };
}
</script>

<style scoped>
.part-head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 4px 14px;
}

.part-imps {
  margin-left: auto;
  font-variant-numeric: tabular-nums;
}

.live-note {
  color: var(--ink-muted);
  font-size: 0.8125rem;
  font-weight: 500;
}

.live-dot {
  display: inline-block;
  width: 7px;
  height: 7px;
  margin-right: 5px;
  border-radius: 50%;
  background: #d93025;
}

.muted {
  color: var(--ink-muted);
}

.rooms {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
  gap: 6px 24px;
  margin: 0 0 10px;
  font-size: 0.875rem;
}

.rooms dt {
  font-weight: 600;
}

.rooms dd {
  margin: 0;
}

.line {
  display: inline-block;
  min-width: 2em;
  color: var(--faint);
  font-size: 0.75rem;
  font-weight: 600;
}

.contract-cell {
  white-space: nowrap;
}

.team-col {
  white-space: nowrap;
}

tfoot td {
  border-bottom: none;
}

thead th {
  white-space: nowrap;
}

thead th.room {
  text-align: center;
  border-bottom: 1px solid var(--rule);
}

.board-row {
  cursor: pointer;
}

.board-row:hover td,
.board-row.opened td {
  background: color-mix(in srgb, var(--felt) 6%, transparent);
}

.deal-toggle {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 0;
  border: 0;
  background: none;
  color: var(--felt);
  font: inherit;
  font-weight: 600;
  cursor: pointer;
}

.chevron {
  display: inline-block;
  width: 0.7em;
  color: var(--ink-muted);
  transition: transform 0.15s;
}

.deal-toggle[aria-expanded="true"] .chevron {
  transform: rotate(90deg);
}

.deal-row > td {
  padding: 10px 4px 16px;
}

.narrow-only,
.narrow-score {
  display: none;
}

.narrow-text {
  display: none;
}

/* On a phone each room's score goes under its contract, and one IMP column counts for the home team. */
@media (max-width: 640px) {
  .wide-text {
    display: none;
  }

  .narrow-text {
    display: inline;
  }

  /* The deal keeps to the screen's width instead of widening the table. */
  .deal-row .inline-deal {
    position: sticky;
    left: 0;
    width: calc(100vw - 56px);
    overflow-x: auto;
  }

  .wide-only {
    display: none;
  }

  .narrow-only {
    display: table-cell;
  }

  .narrow-score {
    display: block;
    color: var(--ink-muted);
    font-size: 0.8125rem;
    font-variant-numeric: tabular-nums;
  }
}
</style>
