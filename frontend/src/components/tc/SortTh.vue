<template>
  <th :aria-sort="state === 'asc' ? 'ascending' : state === 'desc' ? 'descending' : undefined">
    <button type="button" class="sort" :class="{ on: state }" :title="$t('tc.sortBy')" @click="sort.toggle(col)">
      <slot /><span class="arrow" aria-hidden="true">{{ state === 'asc' ? '▲' : state === 'desc' ? '▼' : '' }}</span>
    </button>
  </th>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { Sort } from '@/tc/useSort';

const props = defineProps<{ sort: Sort; col: string }>();
const state = computed(() => props.sort.state(props.col));
</script>

<style scoped>
.sort {
  padding: 0;
  border: none;
  background: none;
  color: inherit;
  font: inherit;
  text-align: inherit;
  cursor: pointer;
  white-space: nowrap;
}

.sort:hover,
.sort.on {
  color: var(--felt);
}

.arrow {
  display: inline-block;
  width: 1em;
  font-size: 0.65em;
  vertical-align: 1px;
}
</style>
