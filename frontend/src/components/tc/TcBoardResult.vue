<template>
  <div class="flex flex-column justify-center board-results">
    <h3>{{ $t('common.boardNumber', { n: board.number }) }}</h3>

    <div class="flex flex-column justify-center board-with-results">
      <BoardPartial v-if="board.board" :board="board.board" :number="board.number" />
      <div v-else class="no-deal">{{ $t(event.live ? 'tc.dealAfterRound' : 'tournament.boardUnavailable') }}</div>

      <div class="tables">
        <tc-table-menu v-if="split.robots.length" class="menu" />
        <tc-board-table v-if="together" :rows="merged" :event="event" :source="source"
                        :is-followed="isFollowed" :is-robot="isRobot" :jack="jack" :board="board" />
        <tc-board-table v-else :rows="split.field" :event="event" :source="source" :is-followed="isFollowed" />
        <p v-if="datum !== undefined" class="datum">{{ $t('tc.datum', { value: datum }) }}</p>
        <p v-else-if="board.nsAverage !== undefined" class="datum">{{ $t('common.averageValue', { value: board.nsAverage }) }}</p>
        <template v-if="!together && settings.showRobots && split.robots.length">
          <h4 class="robots-head">{{ $t('tc.robots') }}</h4>
          <tc-board-table :rows="split.robots" :event="event" :source="source" :is-followed="isFollowed"
                          :is-robot="() => true" :jack="jack" :board="board" />
        </template>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import BoardPartial from '@/components/partial/BoardPartial.vue';
import TcBoardTable from '@/components/tc/TcBoardTable.vue';
import TcTableMenu from '@/components/tc/TcTableMenu.vue';
import { settings } from '@/settings';
import { JackPbn } from '@/parse/JackPbnParser';
import { splitRobots } from '@/tc/robots';
import { tcDatum } from '@/tc/progress';
import { TcBoard, TcBoardRow, TcEvent, TcParticipant } from '@/tc/types';
import { TcSource } from '@/tc/useTcSource';

const props = defineProps<{
  board: TcBoard;
  event: TcEvent;
  source: TcSource;
  isFollowed: (p: TcParticipant) => boolean;
  jack?: JackPbn | null;
}>();

const split = computed(() => splitRobots(props.board, props.event));
/** Players' and Jack's tables in one list, by the NS score. */
const merged = computed(() => [...split.value.field, ...split.value.robots]
  .sort((a, b) => (b.score?.nsScore ?? -Infinity) - (a.score?.nsScore ?? -Infinity)));
const together = computed(() => settings.showRobots && settings.robotsTogether && split.value.robots.length > 0);
const robotRows = computed(() => new Set(split.value.robots));
const isRobot = (row: TcBoardRow) => robotRows.value.has(row);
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

  /* The skupinovka pins the deal beside its narrower table; here it would cover the rows. */
  .board-with-results > .wrapper {
    position: static;
  }

  .tables {
    flex: 1 1 820px;
  }
}

.menu {
  margin-bottom: -4px;
}

.no-deal {
  color: var(--ink-muted);
}

.datum {
  margin: 6px 8px 0;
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
