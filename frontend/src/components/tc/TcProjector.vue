<template>
  <div ref="root" class="projector" :class="{ idle }" :style="{ '--s': scale }" @dblclick="fullscreen" @mousemove="wake">
    <header>
      <h1>{{ title }}</h1>
      <p class="sub">
        <span v-if="live" class="dot" aria-hidden="true"></span>{{ subtitle }}
      </p>
    </header>
    <p v-if="message" class="message">{{ message }}</p>
    <div v-else ref="body" class="body" :class="{ 'with-aside': !!$slots.aside }">
      <div class="main" :style="{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }">
        <div v-for="(chunk, i) in chunks" :key="i" class="column">
          <slot :rows="chunk" />
        </div>
      </div>
      <aside v-if="$slots.aside" class="aside"><slot name="aside" /></aside>
    </div>
    <footer>
      <span>{{ footer }}</span>
      <span v-if="pages > 1">{{ $t('tc.tvPages', { page: page + 1, pages }) }}</span>
    </footer>
  </div>
</template>

<script setup lang="ts" generic="T">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useSlots, watch } from 'vue';

/**
 * A full-screen table for the club's projector: big type, no menu or links. The rows are split
 * into up to three columns and the type shrinks until they fit the screen; when even that is too
 * small, the rows go on pages that turn by themselves.
 */
const props = defineProps<{
  title: string;
  subtitle: string;
  rows: T[];
  live?: boolean;
  footer?: string;
  /** Shown instead of the table. */
  message?: string;
  /** Anything else the slots show, such as the aside's rows, that should refit the screen. */
  extra?: unknown;
}>();
/** A second table beside the first one (the `aside` slot) keeps the first in one column. */
const slots = useSlots();

const root = ref<HTMLElement | null>(null);
const body = ref<HTMLElement | null>(null);
const columns = ref(1);
const scale = ref(1);
const page = ref(0);
const perPage = ref(Infinity);

const MIN_SCALE = 0.62;
const MAX_SCALE = 2.2;
const PAGE_MS = 12_000;

const pages = computed(() => Number.isFinite(perPage.value) ? Math.max(1, Math.ceil(props.rows.length / perPage.value)) : 1);
const shown = computed(() => Number.isFinite(perPage.value)
  ? props.rows.slice(page.value * perPage.value, (page.value + 1) * perPage.value)
  : props.rows);
const chunks = computed(() => {
  const size = Math.ceil(shown.value.length / columns.value) || 1;
  return Array.from({ length: columns.value }, (_, i) => shown.value.slice(i * size, (i + 1) * size)).filter((c) => c.length);
});

const fits = () => !body.value || (body.value.scrollHeight <= body.value.clientHeight + 1 && body.value.scrollWidth <= body.value.clientWidth + 1);

let fitting = 0;
async function fit() {
  const run = ++fitting;
  perPage.value = Infinity;
  page.value = 0;
  for (const cols of [1, 2, 3]) {
    if (cols > 1 && (props.rows.length < cols * 4 || slots.aside)) break;
    columns.value = cols;
    for (let s = MAX_SCALE; s >= MIN_SCALE - 1e-9; s -= 0.04) {
      scale.value = s;
      await nextTick();
      if (run !== fitting) return;
      if (fits()) return;
    }
  }
  // Too many rows even small: keep the smallest type and turn pages.
  scale.value = MIN_SCALE;
  let count = props.rows.length;
  while (count > columns.value) {
    count = Math.ceil(count * 0.85);
    perPage.value = count;
    await nextTick();
    if (run !== fitting) return;
    if (fits()) return;
  }
}

watch(() => [props.rows, props.message, props.extra], () => { void fit(); }, { flush: 'post' });

let pager: number | undefined;
let resize: number | undefined;
const onResize = () => { window.clearTimeout(resize); resize = window.setTimeout(() => void fit(), 150); };
onMounted(() => {
  void fit();
  window.addEventListener('resize', onResize);
  pager = window.setInterval(() => { if (pages.value > 1) page.value = (page.value + 1) % pages.value; }, PAGE_MS);
});
onBeforeUnmount(() => {
  window.removeEventListener('resize', onResize);
  window.clearInterval(pager);
  window.clearTimeout(resize);
  window.clearTimeout(idleTimer);
});

/** The pointer hides when nobody moves it. */
const idle = ref(false);
let idleTimer: number | undefined;
function wake() {
  idle.value = false;
  window.clearTimeout(idleTimer);
  idleTimer = window.setTimeout(() => { idle.value = true; }, 3000);
}

function fullscreen() {
  if (document.fullscreenElement) void document.exitFullscreen();
  else void root.value?.requestFullscreen?.();
}
</script>

<style scoped>
.projector {
  --green: #1a881a;
  display: flex;
  flex-direction: column;
  height: 100vh;
  box-sizing: border-box;
  padding: 2.4vh 2.6vw 1.6vh;
  overflow: hidden;
  background: white;
  color: #111;
  font-family: 'Lexend', Verdana, sans-serif;
  font-size: calc(var(--s) * 3.1vh);
}

.projector.idle {
  cursor: none;
}

header {
  flex: none;
  margin-bottom: 1.8vh;
  text-align: center;
}

h1 {
  margin: 0;
  font-size: 5.2vh;
  line-height: 1.15;
  font-weight: 700;
}

.sub {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.6em;
  margin: 0.5vh 0 0;
  color: var(--green);
  font-size: 3.8vh;
  font-weight: 600;
}

.dot {
  width: 2vh;
  height: 2vh;
  border-radius: 50%;
  background: #d93025;
  animation: pulse 1.6s ease-in-out infinite;
}

@keyframes pulse {
  50% { opacity: 0.3; }
}

.body {
  flex: 1;
  min-height: 0;
  display: flex;
  align-items: flex-start;
  gap: 3vw;
  overflow: hidden;
}

.main {
  flex: 1 1 auto;
  min-width: 0;
  display: grid;
  align-content: start;
  gap: 0 2.4vw;
}

.aside {
  flex: 0 1 auto;
  min-width: 0;
}

.column {
  min-width: 0;
}

.message {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  margin: 0;
  color: #555;
  font-size: 3.6vh;
}

footer {
  flex: none;
  display: flex;
  justify-content: space-between;
  margin-top: 1vh;
  color: #777;
  font-size: 1.8vh;
}

/* The tables the slots draw. */
.projector :deep(table) {
  width: 100%;
  border-collapse: collapse;
  font-variant-numeric: tabular-nums;
}

.projector :deep(th) {
  padding: 0.25em 0.45em;
  border-bottom: 0.12em solid #222;
  color: #444;
  font-size: 0.72em;
  font-weight: 600;
  text-align: left;
  text-transform: uppercase;
  letter-spacing: 0.03em;
  white-space: nowrap;
}

.projector :deep(td) {
  padding: 0.28em 0.45em;
  border-bottom: 1px solid #ddd;
  line-height: 1.2;
  text-align: left;
  vertical-align: middle;
  white-space: nowrap;
}

.projector :deep(tbody tr:nth-child(even) td) {
  background: #f4f7f4;
}

.projector :deep(.num) {
  text-align: right;
  white-space: nowrap;
}

.projector :deep(.center) {
  text-align: center;
}

.projector :deep(.muted) {
  color: #777;
}

.projector :deep(.strong) {
  font-weight: 700;
}

.projector :deep(.win) {
  color: var(--green);
}
</style>
