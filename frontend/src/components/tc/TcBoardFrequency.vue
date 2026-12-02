<template>
  <div class="frequency">
    <h4>{{ $t('tc.frequency') }}</h4>
    <table class="table">
      <thead>
        <tr>
          <th class="num">NS</th>
          <th>{{ $t('common.contract') }}</th>
          <th class="num">×</th>
          <th class="num">{{ event.scoring === 'mp' ? '% NS' : 'IMP NS' }}</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="g in groups" :key="g.score">
          <td class="num">{{ g.score > 0 ? `+${g.score}` : g.score }}</td>
          <td class="contracts">
            <span v-for="c in g.contracts" :key="c.text" class="contract">
              <contract-partial :key="c.text" :contract="c.contract" :declarer="c.declarer" />
              <span class="tricks">{{ c.result }}</span><span v-if="c.count > 1" class="muted"> ×{{ c.count }}</span>
            </span>
          </td>
          <td class="num strong">{{ g.count }}</td>
          <td class="num">{{ formatTcBoardResult(event, g.result) }}</td>
        </tr>
      </tbody>
    </table>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import ContractPartial from '@/components/partial/ContractPartial.vue';
import { formatContract, formatResult } from '@/model/Scoring';
import { formatTcBoardResult } from '@/tc/format';
import { TcBoardRow, TcEvent } from '@/tc/types';

/** How often each score came up on a board, as TC's frequency table; for boards with many tables. */
const props = defineProps<{ rows: TcBoardRow[]; event: TcEvent }>();

const groups = computed(() => {
  const byScore = new Map<number, { score: number; count: number; result: number; contracts: Map<string, { text: string; contract: string; declarer: string; result: string; count: number }> }>();
  for (const row of props.rows) {
    const s = row.score;
    if (!s || s.artificial || s.nsScore === undefined) continue;
    const group = byScore.get(s.nsScore) ?? { score: s.nsScore, count: 0, result: row.nsResult, contracts: new Map() };
    group.count++;
    const contract = s.contract ? formatContract(s.contract) : '';
    const result = s.contract && s.contract !== 'pass' && s.overtricks !== undefined ? formatResult(s.overtricks) : '';
    const text = `${contract} ${s.declarer ?? ''} ${result}`;
    const c = group.contracts.get(text) ?? { text, contract, declarer: s.declarer ?? '', result, count: 0 };
    c.count++;
    group.contracts.set(text, c);
    byScore.set(s.nsScore, group);
  }
  return [...byScore.values()]
    .sort((a, b) => b.score - a.score)
    .map((g) => ({ ...g, contracts: [...g.contracts.values()].sort((a, b) => b.count - a.count) }));
});
</script>

<style scoped>
.frequency h4 {
  margin: 16px 0 4px;
  color: var(--ink-muted);
  font-size: 0.875rem;
  font-weight: 600;
}

.frequency .table {
  font-size: 0.8125rem;
}

.contracts {
  display: flex;
  flex-wrap: wrap;
  gap: 0 10px;
}

.contract {
  white-space: nowrap;
}

.tricks {
  margin-left: 4px;
  color: var(--ink-muted);
}

.muted {
  color: var(--ink-muted);
}
</style>
