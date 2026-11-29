<script setup lang="ts">

import { PairTableRoundResult } from '@/model/MatchResult';
import { Group, PairNumber } from '@/model/modelTypes';
import { Tournament } from '@/model/Tournament';
import { computed, reactive } from 'vue';
import { useFollowed } from '@/settings';

const props = defineProps({
  tournament: {
    type: Object as () => Tournament,
    required: true,
  },
  groupIndex: {
    type: Number,
    required: true,
  },
})

type matrix = (PairTableRoundResult | undefined)[][];

const group = reactive(props.tournament.groups[props.groupIndex] as Group);
const groupSize = group.players.length;

const additionalColumns = computed(() => Math.max(0,props.tournament.totalRounds - group.players.length + 1));
const additionalColumnsTitles = computed(() => Array.from({ length: additionalColumns.value }, (_, i) => i + group.players.length + ". kolo"));

const additionalColumnResults = computed(() => {

  if (additionalColumns.value === 0) return [];

  let res: matrix = Array.from({ length: groupSize }, () => Array(additionalColumns).map(() => undefined));

  for (let i = 0; i < groupSize; i++) {
    for (let j = 0; j < additionalColumns.value; j++) {
      res[i]![j] = props.tournament.getPairRoundResult(group.players[i]!, j + groupSize)?.[0];
    }
  }

  return res;
});

const results = computed(() => {
  let res: matrix = Array.from({ length: groupSize }, () => Array(groupSize).map(() => undefined));

  group.players.forEach((player: PairNumber) => {

    var pairResults = props.tournament.getPairRoundResults(player).filter(result => result.round < groupSize);
    const index = group.players.indexOf(player);
    pairResults.forEach((result: PairTableRoundResult) => {
      res[index]![group.players.indexOf(result.ops)] = result;
    })
  })
  return res;
});

// Pairs that never meet in the movement; null when rotations are not filled in for every round.
const unscheduled = computed(() => {
  const rounds = Array.from({ length: props.tournament.totalRounds }, (_, i) => props.tournament.rotations.get(i + 1));
  if (rounds.some(rotation => !rotation)) return null;
  const meets = new Set<string>();
  rounds.forEach(rotation => Object.values(rotation!).forEach(({ ns, ew }) => {
    meets.add(`${ns}-${ew}`);
    meets.add(`${ew}-${ns}`);
  }));
  return group.players.map(p => group.players.map(p2 => p !== p2 && !meets.has(`${p}-${p2}`)));
});

/** The round two pairs of the group meet in, from the movement, so a match not yet played still has it. */
const meetRound = computed(() => {
  const rounds = new Map<string, number>();
  props.tournament.rotations.forEach((rotation, round) => Object.values(rotation).forEach(({ ns, ew }) => {
    rounds.set(`${ns}-${ew}`, round);
    rounds.set(`${ew}-${ns}`, round);
  }));
  return group.players.map(p => group.players.map(p2 => results.value[group.players.indexOf(p)]?.[group.players.indexOf(p2)]?.round
    ?? rounds.get(`${p}-${p2}`)));
});

const isPlayed = (i: number, i2: number) => {
  const result = results.value[i]?.[i2];
  return !!result && result.tableResult.status !== 'not-played';
};

const pairResults = computed(() => props.tournament.getPairResults());

const hasAdjusts = computed(() => {
  return group.players.map(p => pairResults.value.get(p)).some(r =>  r?.hasAdjusts);
});

const followed = useFollowed(() => props.tournament);
</script>

<template>
 <div class="table-scroll">
   <table class="table table-totals">
          <tr>
            <th colspan="2"></th>
            <th v-for="player in group.players" :key="player" :title="tournament.getPair(player)?.title">{{ player }}</th>
            <th v-for="i in additionalColumnsTitles" :key="i">{{ i }}</th>
            <th v-if="hasAdjusts">+/-</th>
            <th>{{ $t('common.average') }}</th>
            <th>Celkem</th>
            <th>{{ $t('common.rank') }}</th>
          </tr>
          <tr v-for="player, i in group.players" :key="player" :class="{ followed: followed(player) }">
            <td>
              <router-link :to="{ name: 'pair-results', params: { pair: player } }">{{ player }}</router-link>
            </td>
            <td class="col-name" :class="{ 'followed-name': followed(player) }"> {{ tournament.getPair(player)?.title }} </td>
            <td v-for="player2, i2 in group.players" :key="player2"
                class="col-vp"
                :class="{ empty: player === player2, unscheduled: unscheduled?.[i]?.[i2], missing: (results[i]?.[i2]?.round ?? 100) <= tournament.standing && results[i]?.[i2]?.tableResult.status === 'not-played' && !tournament.isFinished }"
                :title="player === player2 ? '' : unscheduled?.[i]?.[i2] ? $t('tournament.crossUnscheduled', { n: tournament.totalRounds })
                  : $t('tournament.crossMatch', { n: meetRound[i]?.[i2] ?? '?', pair: tournament.getPair(player2)?.title ?? '' })">
              <template v-if="player !== player2 && isPlayed(i, i2)">
                <router-link v-if="results[i]?.[i2]?.status === 'played'"
                             :to="{ name: 'round-pair-results', params: { round: results[i]?.[i2]?.round, pair: player } }">
                  {{ results[i]?.[i2]?.vps }}
                </router-link>
                <span v-else>
                  {{ results[i]?.[i2]?.vps }}
                </span>
              </template>
            </td>

            <template v-if="additionalColumns">
              <td
                  class="col-vp"
                  v-for="result, i2 in additionalColumnResults[i]" :key="i2"
                  :title="result ? (result.round + '. kolo proti ' + tournament.getPair(result.ops)?.title) : ''">

                <template v-if="result">

                  <router-link v-if="result.status === 'played'"

                               :to="{ name: 'round-pair-results', params: { round: result.round, pair: player } }">
                    {{ result.vps }}
                  </router-link>
                  <span v-else>
                    {{ result.vps }}
                  </span>
              </template>
              </td>
            </template>

            <td v-if="hasAdjusts"
            :title="pairResults.get(player)?.adjustmentExplanation ?? ''"
            >{{  pairResults.get(player)?.hasAdjusts ? pairResults.get(player)?.vpAdjustment.toFixed(2) : "" }}

            </td>
            <td>{{ pairResults.get(player)?.average?.toFixed(2) ?? '–' }}</td>
            <td>{{ pairResults.get(player)?.vp.toFixed(2) }}</td>
            <td class="rank">{{ pairResults.get(player)?.matchCount ? pairResults.get(player)?.rank : '–' }}</td>
          </tr>

        </table>
 </div>
</template>

<style scoped lang="scss">

.totals {
  padding-bottom: 20px;
}

.empty {
  background-color: lighten(black, 90%);
}

.missing {
  background-color: lightyellow;
}

.unscheduled::after {
  content: "×";
  color: lighten(black, 65%);
  font-size: 1.8em;
  line-height: 1;
}

.col-vp {
  min-width: 55px;
}

@media (max-width: 640px) {
  .col-vp {
    min-width: 0;
  }
}
</style>