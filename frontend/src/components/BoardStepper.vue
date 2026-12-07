<template>
  <div ref="root" class="board-stepper">
    <nav class="pills board-pills" :aria-label="$t('stepper.label')">
      <router-link v-for="b in boards" :key="b" :class="{ active: current === b }" :to="to(b)">{{ name(b) }}</router-link>
      <router-link :class="{ active: current === 'all' }" :to="to('all')">{{ $t('stepper.all') }}</router-link>
    </nav>

    <!-- On a phone it floats at the bottom, under the thumb, and the list of boards becomes a dropdown. -->
    <div class="step" :class="{ all: current === 'all' }">
      <router-link v-if="prev !== undefined" class="step-btn" :to="to(prev)">{{ $t('stepper.prev') }}</router-link>
      <span v-else class="step-btn disabled" aria-hidden="true">{{ $t('stepper.prev') }}</span>

      <span class="step-label">{{ typeof current === 'number' ? name(current) : current }} / {{ name(boards[boards.length - 1]!) }}</span>
      <select class="step-select" :value="current" :aria-label="$t('stepper.label')" @change="pick">
        <option v-for="b in boards" :key="b" :value="b">{{ $t('common.boardN', { n: name(b) }) }}</option>
        <option value="all">{{ $t('stepper.allBoards') }}</option>
      </select>

      <router-link v-if="next !== undefined" class="step-btn" :to="to(next)">{{ $t('stepper.next') }}</router-link>
      <span v-else class="step-btn disabled" aria-hidden="true">{{ $t('stepper.next') }}</span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue';
import { RouteLocationRaw, useRouter } from 'vue-router';

const props = defineProps<{
  boards: number[];
  current: number | 'all' | undefined;
  to: (board: number | 'all') => RouteLocationRaw;
  /** How a board is called, when it was played under another number. */
  label?: (board: number) => string;
}>();

const name = (b: number) => props.label ? props.label(b) : String(b);

const router = useRouter();
const root = ref<HTMLElement>();

const index = computed(() => typeof props.current === 'number' ? props.boards.indexOf(props.current) : -1);
const prev = computed(() => index.value > 0 ? props.boards[index.value - 1] : undefined);
const next = computed(() => index.value >= 0 && index.value < props.boards.length - 1 ? props.boards[index.value + 1] : undefined);

function pick(event: Event) {
  const value = (event.target as HTMLSelectElement).value;
  router.push(props.to(value === 'all' ? 'all' : Number(value)));
}

/** Stepping from the bottom of one board lands on the top of the next, not on its results. */
onMounted(() => nextTick(() => {
  if (root.value && root.value.getBoundingClientRect().top < 0) root.value.scrollIntoView();
}));

/** The arrow keys step through the boards, unless they are moving a cursor or a choice somewhere. */
function onKey(event: KeyboardEvent) {
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || event.defaultPrevented) return;
  const target = event.target as HTMLElement | null;
  if (target?.closest('input, select, textarea, [contenteditable], dialog[open]')) return;
  const board = event.key === 'ArrowLeft' ? prev.value : event.key === 'ArrowRight' ? next.value : undefined;
  if (board === undefined) return;
  event.preventDefault();
  router.push(props.to(board));
}

onMounted(() => window.addEventListener('keydown', onKey));
onBeforeUnmount(() => window.removeEventListener('keydown', onKey));
</script>

<style scoped>
.board-stepper {
  scroll-margin-top: 70px;
}

.step {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 14px;
  margin: 0 0 16px;
}

.step.all {
  display: none;
}

.step-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 7.5em;
  min-height: 44px;
  padding: 0 16px;
  border: 1px solid var(--felt);
  border-radius: 999px;
  background: var(--surface);
  color: var(--felt);
  font-weight: 600;
  text-decoration: none;
  white-space: nowrap;
  user-select: none;
}

a.step-btn:hover {
  background: var(--felt);
  color: white;
  text-decoration: none;
}

.step-btn.disabled {
  border-color: var(--control-border);
  color: var(--faint);
}

.step-label {
  min-width: 4.5em;
  color: var(--ink-muted);
  font-variant-numeric: tabular-nums;
  text-align: center;
}

.step-select {
  display: none;
}

@media (max-width: 640px) {
  .board-pills {
    display: none;
  }

  .step,
  .step.all {
    display: flex;
    justify-content: space-between;
    gap: 8px;
    position: fixed;
    z-index: 50;
    left: 10px;
    right: 10px;
    bottom: max(12px, env(safe-area-inset-bottom));
    max-width: 480px;
    margin: 0 auto;
    padding: 6px;
    border-radius: 999px;
    background: color-mix(in srgb, var(--surface) 97%, transparent);
    box-shadow: 0 4px 18px rgba(0, 0, 0, 0.18);
  }

  .step-btn {
    flex: 1;
    min-width: 0;
    padding: 0 10px;
  }

  .step-label {
    display: none;
  }

  /* At least 16px, or iOS zooms the page in when it opens. */
  .step-select {
    display: block;
    flex: 1.2;
    min-width: 0;
    min-height: 44px;
    padding: 0 10px;
    border: 1px solid var(--control-border);
    border-radius: 999px;
    background: var(--surface);
    color: var(--ink);
    font: inherit;
    font-size: 1rem;
    font-weight: 600;
    text-align: center;
  }
}
</style>

<style>
@media (max-width: 640px) {
  .layout-wrapper:has(.board-stepper) .footer-wrapper {
    padding-bottom: 90px;
  }
}
</style>
