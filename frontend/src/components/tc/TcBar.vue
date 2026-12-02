<template>
  <span class="tc-bar" aria-hidden="true">
    <span class="fill" :style="{ width: `${share}%` }"></span>
    <span class="mid"></span>
  </span>
</template>

<script setup lang="ts">
import { computed } from 'vue';

/** A result as a bar from 0 to `max`, with a tick at the even result in the middle. */
const props = defineProps<{ value: number; max: number }>();
const share = computed(() => Math.max(0, Math.min(100, (props.value / props.max) * 100)));
</script>

<style scoped>
.tc-bar {
  position: relative;
  display: inline-block;
  width: 56px;
  height: 6px;
  margin-left: 8px;
  border-radius: 3px;
  background: var(--rule);
  vertical-align: middle;
}

.fill {
  position: absolute;
  inset: 0 auto 0 0;
  border-radius: 3px;
  background: var(--felt);
}

.mid {
  position: absolute;
  left: 50%;
  top: -2px;
  bottom: -2px;
  width: 1px;
  background: var(--ink-muted);
}
</style>
