<template>
  <button type="button" class="pbn" :disabled="busy" :title="label" :aria-label="label" @click="$emit('download')">
    <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 2v8m0 0L4.5 6.5M8 10l3.5-3.5M3 13h10" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" /></svg>
    PBN
  </button>
</template>

<script setup lang="ts">
defineProps<{ label: string; busy?: boolean }>();
defineEmits<{ download: [] }>();
</script>

<style scoped>
.pbn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 9px 2px 7px;
  border: 1px solid var(--control-border);
  border-radius: 999px;
  background: none;
  color: var(--ink-muted);
  font: inherit;
  font-size: 0.75rem;
  font-weight: 600;
  cursor: pointer;
}

.pbn:hover {
  border-color: var(--felt);
  color: var(--felt);
}

.pbn:disabled {
  cursor: wait;
  opacity: 0.6;
}

.pbn svg {
  width: 12px;
  height: 12px;
}
</style>
