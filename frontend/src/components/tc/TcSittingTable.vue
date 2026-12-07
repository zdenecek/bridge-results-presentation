<template>
  <div class="table-scroll">
    <table class="table sitting">
      <thead>
        <tr>
          <th class="num">{{ $t('common.table') }}</th>
          <th>{{ teams ? $t('tc.host') : 'NS' }}</th>
          <th>{{ teams ? $t('tc.guest') : 'EW' }}</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="row in rows" :key="row.table" :class="{ followed: row.sides.some((s) => s.some(isFollowed)) }">
          <td class="num strong">{{ row.bye ? '' : row.table }}</td>
          <td v-for="(side, i) in row.sides" :key="i" class="col-name">
            <template v-for="p in side" :key="p.number">
              <span v-if="p.sitOut" class="muted">{{ $t('tc.bye') }}</span>
              <span v-else :class="{ 'followed-name': isFollowed(p) }"><span class="no">{{ p.number }}</span> {{ p.name }}</span>
            </template>
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { TcParticipant, TcSittingRound } from '@/tc/types';

/** One round's tables, the byes last. */
const props = defineProps<{
  round: TcSittingRound;
  teams: boolean;
  isFollowed: (p: TcParticipant) => boolean;
}>();

const rows = computed(() => props.round.tables
  .map((t) => ({ table: t.table, sides: [t.ns, t.ew], bye: [...t.ns, ...t.ew].some((p) => p.sitOut) }))
  .sort((a, b) => Number(a.bye) - Number(b.bye)));
</script>

<style scoped>
.no {
  color: var(--ink-muted);
  font-size: 0.85em;
  font-variant-numeric: tabular-nums;
}

.muted {
  color: var(--ink-muted);
}
</style>
