<template>
  <div class="flex flex-column justify-center board-results">
    <h3>{{ $t('common.boardNumber', { n: asPlayed }) }}<span v-if="round" class="round-of"> · {{ $t('common.round', { n: round }) }}</span></h3>

    <div class="flex flex-column justify-center board-with-results">
      <div class="deal-side">
        <BoardPartial v-if="board.board" :board="board.board" :number="asPlayed" />
        <div v-else class="no-deal">{{ $t(event.live ? 'tc.dealAfterRound' : 'tournament.boardUnavailable') }}</div>
        <p v-if="datum !== undefined" class="datum">{{ $t('tc.datum', { value: datum }) }}</p>
        <p v-else-if="board.nsAverage !== undefined" class="datum">{{ $t('common.averageValue', { value: board.nsAverage }) }}</p>
      </div>

      <div class="tables">
        <tc-table-menu class="menu" :robots="split.robots.length > 0" :frequency="shown.length >= FREQUENCY_FROM" />
        <tc-board-table v-if="together" :rows="merged" :event="event" :source="source"
                        :is-followed="isFollowed" :follow-row="followRow" :room="room" :is-robot="isRobot" :jack="jack" :board="board" />
        <tc-board-table v-else :rows="split.field" :event="event" :source="source" :is-followed="isFollowed" :follow-row="followRow" :room="room" />
        <template v-if="!together && settings.showRobots && split.robots.length">
          <h4 class="robots-head">{{ $t('tc.robots') }}</h4>
          <tc-board-table :rows="split.robots" :event="event" :source="source" :is-followed="isFollowed" :follow-row="followRow" :room="room"
                          :is-robot="() => true" :jack="jack" :board="board" />
        </template>
        <tc-board-frequency v-if="settings.showFrequency && shown.length >= FREQUENCY_FROM" :rows="shown" :event="event" />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import BoardPartial from '@/components/partial/BoardPartial.vue';
import TcBoardTable from '@/components/tc/TcBoardTable.vue';
import TcTableMenu from '@/components/tc/TcTableMenu.vue';
import TcBoardFrequency from '@/components/tc/TcBoardFrequency.vue';
import { settings } from '@/settings';
import { JackPbn } from '@/parse/JackPbnParser';
import { splitRobots } from '@/tc/robots';
import { tcDatum } from '@/tc/progress';
import { tcAsPlayed, tcBoardGroups } from '@/tc/format';
import { TcBoard, TcBoardRow, TcEvent, TcParticipant, TcRoom } from '@/tc/types';
import { TcSource } from '@/tc/useTcSource';

const props = defineProps<{
  board: TcBoard;
  event: TcEvent;
  source: TcSource;
  isFollowed: (p: TcParticipant) => boolean;
  followRow?: (row: TcBoardRow) => boolean | undefined;
  room?: (row: TcBoardRow) => TcRoom | undefined;
  jack?: JackPbn | null;
}>();

const split = computed(() => splitRobots(props.board, props.event));
const asPlayed = computed(() => tcAsPlayed(props.event, props.board.number));
/** The round, when boards are numbered again every round. */
const round = computed(() => {
  const groups = tcBoardGroups(props.event);
  return groups.length > 1 ? groups.find((g) => g.boards.includes(props.board.number))?.round : undefined;
});
/** Players' and Jack's tables in one list, by the NS score. */
const merged = computed(() => [...split.value.field, ...split.value.robots]
  .sort((a, b) => (b.score?.nsScore ?? -Infinity) - (a.score?.nsScore ?? -Infinity)));
const together = computed(() => settings.showRobots && settings.robotsTogether && split.value.robots.length > 0);
const robotRows = computed(() => new Set(split.value.robots));
const isRobot = (row: TcBoardRow) => robotRows.value.has(row);
/** Below this many tables the results table itself is easy enough to read. */
const FREQUENCY_FROM = 10;
const shown = computed(() => settings.showRobots ? [...split.value.field, ...split.value.robots] : split.value.field);

const datum = computed(() => props.event.scoring === 'imp' ? tcDatum(props.board) : undefined);
</script>

<style scoped>
.tables {
  position: relative;
  min-width: 0;
}

/* The table goes under the deal when the two do not fit side by side. */
@media (min-width: 641px) {
  .board-with-results {
    flex-wrap: wrap;
    justify-content: center;
    row-gap: 16px;
  }


  .tables {
    flex: 1 1 820px;
  }
}

/* Beside the deal, as in skupinovky, the deal staying in view while the results scroll. */
@media (min-width: 900px) {
  .board-results .board-with-results {
    flex-wrap: nowrap;
    column-gap: 24px;
  }

  .deal-side {
    position: sticky;
    top: 16px;
  }

  .tables {
    flex: 1 1 0;
    min-width: 0;
  }
}

.menu {
  margin-bottom: -4px;
}

.round-of {
  color: var(--ink-muted);
  font-weight: 500;
}

.no-deal {
  color: var(--ink-muted);
}

.deal-side {
  flex: none;
  max-width: 100%;
}

.datum {
  margin: 8px 0 0;
  text-align: center;
  color: var(--ink-muted);
  font-size: 0.875rem;
  font-variant-numeric: tabular-nums;
}

.robots-head {
  margin: 18px 8px 4px;
  color: var(--ink-muted);
  font-size: 0.875rem;
  font-weight: 600;
}
</style>
