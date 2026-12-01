<script setup lang="ts">

import { Tournament } from '@/model/Tournament';
import { computed } from 'vue';
import Contract from './partial/ContractPartial.vue';
import BoardPartial from './partial/BoardPartial.vue';
import SuitPartial from './partial/SuitPartial.vue';
import { PostponedSession, ScoredLine } from '@/model/PostponedSession';
import { getBBOPlayUrl } from '@/utils/handviewers';
import { useFollowed } from '@/settings';

const props = defineProps({
  tournament: {
    type: Object as () => Tournament,
    required: true,
  },
  session: {
    type: Object as () => PostponedSession,
    required: true,
  },
  board: {
    type: Number,
    required: true,
  },
})

const lines = computed(() => props.session.getBoardLines(props.board).map((line) => {
  const match = line.match === undefined ? undefined : props.session.data.matches[line.match];
  return { ...line, seating: match ? props.tournament.getPostponedSeating(match) : undefined };
}));

const average = computed(() => props.session.averages.get(props.board));
// Only Jack's lines carry the play; slips have no lead.
const hasLeads = computed(() => lines.value.some((line) => line.play));
const boardData = computed(() => props.session.boards.get(props.board));

function playUrl(line: ScoredLine): string | undefined {
  if (!boardData.value || !line.auction || !line.play) return undefined;
  return getBBOPlayUrl(boardData.value, props.board, line.auction, line.play);
}

const followed = useFollowed(() => props.tournament);
</script>

<template>
  <div class="flex flex-column justify-center board-results">
    <h3>{{ $t('common.boardNumber', { n: props.board }) }}</h3>

    <div class="flex flex-column justify-center board-with-results">
      <BoardPartial v-if="boardData" :board="boardData" :number="board" />

      <div class="table-scroll">
        <table class="table table-results aligned">
          <tr>
            <th>NS</th>
            <th>EW</th>
            <th class="contract">{{ $t('common.contract') }}</th>
            <th v-if="hasLeads" class="lead">{{ $t('common.lead') }}</th>
            <th class="result" colspan="2">{{ $t('common.result') }}</th>
            <th class="imp">IMP</th>
          </tr>
          <tr v-for="(line, index) in lines" :key="index" :class="{ jack: !line.seating, followed: followed(line.seating?.ns) || followed(line.seating?.ew) }">
            <template v-if="line.seating">
              <td class="col-name" v-for="seat in (['ns', 'ew'] as const)" :key="seat" :class="{ 'followed-name': followed(line.seating[seat]) }">
                <router-link v-if="line.seating[seat]"
                  :to="{ name: 'pair-results', params: { pair: line.seating[seat] } }">
                  {{ tournament.getPair(line.seating[seat]!)?.title }}
                </router-link>
              </td>
            </template>
            <template v-else-if="line.systemNS || line.systemEW">
              <td v-for="(system, seat) in [line.systemNS, line.systemEW]" :key="seat" :title="$t('tournament.jackSystem')">
                Jack <span v-if="system" class="system">{{ system }}</span>
              </td>
            </template>
            <td v-else colspan="2">Jack</td>
            <td>
              <Contract :contract="line.contract" :declarer="line.declarer" />
            </td>
            <td v-if="hasLeads" class="lead">
              <template v-if="line.play"><SuitPartial :suit="line.play[0]!" />{{ line.play[1] }}</template>
            </td>
            <td>
              <a v-if="playUrl(line)" class="play-link" :href="playUrl(line)" target="_blank" rel="noopener"
                :title="$t('tournament.replay')">{{ line.result }}<sup>▷</sup></a>
              <template v-else>{{ line.result }}</template>
            </td>
            <td>{{ line.points }}</td>
            <td>{{ line.imp }}</td>
          </tr>
          <tr v-if="average !== undefined">
            <td colspan="2"></td>
            <td :colspan="hasLeads ? 5 : 4">{{ $t('common.averageValue', { value: average }) }}</td>
          </tr>
        </table>
      </div>
    </div>
  </div>
</template>

<style scoped>
.jack {
  color: var(--ink-muted);
}

.lead {
  white-space: nowrap;
}

.system {
  font-size: 0.85em;
  margin-left: 0.25em;
}

.play-link {
  color: inherit;
  text-decoration: none;
  white-space: nowrap;
}

.play-link sup {
  font-size: 0.6em;
  margin-left: 1px;
  opacity: 0.7;
}

.play-link:hover sup {
  opacity: 1;
}
</style>
