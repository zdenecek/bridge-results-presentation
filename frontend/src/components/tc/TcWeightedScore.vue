<template>
  <span class="weighted" :title="$t('tc.adjustedScore')">
    <span v-for="(c, i) in score.weighted" :key="i" class="part">
      <span class="share">{{ share(c.weight) }}</span>
      <span v-if="c.score.artificial" class="muted">{{ c.score.artificial }}</span>
      <contract-partial v-else-if="c.score.contract" :key="text(c.score)" :contract="text(c.score)" :declarer="c.score.declarer ?? ''" />
      <span v-if="c.score.contract && c.score.contract !== 'pass' && c.score.overtricks !== undefined" class="tricks">{{ formatResult(c.score.overtricks) }}</span>
      <span v-if="points && c.score.nsScore !== undefined" class="points">{{ signed(c.score.nsScore) }}</span>
    </span>
  </span>
</template>

<script setup lang="ts">
import ContractPartial from '@/components/partial/ContractPartial.vue';
import { formatNumber } from '@/i18n';
import { formatContract, formatResult } from '@/model/Scoring';
import { TcScore } from '@/tc/types';

/** The director's weighted score: each result with its share, one a line. */
defineProps<{ score: TcScore; points?: boolean }>();

const text = (s: TcScore) => s.contract ? formatContract(s.contract) : '';
const share = (w: number) => `${formatNumber(w * 100, { maximumFractionDigits: 1 })} %`;
const signed = (n: number) => n > 0 ? `+${n}` : String(n);
</script>

<style scoped>
.weighted {
  display: inline-flex;
  flex-direction: column;
  gap: 2px;
  cursor: help;
}

.part {
  white-space: nowrap;
}

.share {
  display: inline-block;
  min-width: 3.2em;
  color: var(--ink-muted);
  font-size: 0.85em;
}

.tricks,
.points {
  margin-left: 5px;
  color: var(--ink-muted);
}

.muted {
  color: var(--ink-muted);
}
</style>
