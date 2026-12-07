<template>
  <span v-if="!score" class="muted"></span>
  <span v-else-if="score.artificial" class="muted">{{ score.artificial }}</span>
  <tc-weighted-score v-else-if="score.weighted" :score="score" points />
  <span v-else-if="score.contract" class="score">
    <contract-partial :key="text" :contract="text" :declarer="score.declarer ?? ''" />
    <span v-if="score.contract !== 'pass' && score.overtricks !== undefined" class="tricks">{{ formatResult(score.overtricks) }}</span>
  </span>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import ContractPartial from '@/components/partial/ContractPartial.vue';
import TcWeightedScore from '@/components/tc/TcWeightedScore.vue';
import { formatContract, formatResult } from '@/model/Scoring';
import { TcScore } from '@/tc/types';

/** Contract, declarer and the result in tricks. */
const props = defineProps<{ score: TcScore | null }>();
const text = computed(() => props.score?.contract ? formatContract(props.score.contract) : '');
</script>

<style scoped>
.score {
  white-space: nowrap;
}

.tricks {
  margin-left: 5px;
  color: var(--ink-muted);
}

.muted {
  color: var(--ink-muted);
}
</style>
