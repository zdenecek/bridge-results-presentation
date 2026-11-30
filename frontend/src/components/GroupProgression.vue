<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { Tournament } from '@/model/Tournament';
import { PairNumber } from '@/model/modelTypes';
import { computeProgression, formatPlaces, MoveKind, PairMove } from '@/utils/progression';
import { t } from '@/i18n';

const props = defineProps<{ prev: Tournament; next: Tournament; prevName?: string; nextName?: string; nextSlug?: string }>();

const progression = computed(() => computeProgression(props.prev, props.next));

const W = 520;
const BOX_W = 132;
const BOX_H = 54;
const ROW = 150;
const TOP = 34;
const GAP = 7;
const OFFSET = 8;

const boxes = computed(() => {
  const result = new Map<string, { x: number; y: number }>();
  progression.value.levels.forEach((row, level) => row.forEach((group, i) => {
    result.set(group.name, { x: (W * (2 * i + 1)) / (2 * row.length), y: TOP + BOX_H / 2 + level * ROW });
  }));
  return result;
});

const height = computed(() => TOP * 2 + BOX_H + (progression.value.levels.length - 1) * ROW);

const stays = computed(() => new Map(progression.value.levels.flat().map((g) => {
  const places = g.moves.filter((m) => m.kind === 'stay').map((m) => m.place);
  return [g.name, places.length ? t(places.length === 1 ? 'tournament.stayOne' : 'tournament.stayMany', { places: formatPlaces(places) }) : ''];
})));

const COLORS: Record<MoveKind, string> = { up: 'var(--felt)', down: 'var(--danger)', side: 'var(--info)', stay: 'var(--ink-muted)', left: 'var(--ink-muted)' };

function clip(dx: number, dy: number): number {
  const hw = BOX_W / 2 + GAP;
  const hh = BOX_H / 2 + GAP;
  return Math.min(dx ? hw / Math.abs(dx) : Infinity, dy ? hh / Math.abs(dy) : Infinity);
}

const arrows = computed(() => progression.value.flows.flatMap((flow) => {
  const a = boxes.value.get(flow.from);
  const b = boxes.value.get(flow.to);
  if (!a || !b) return [];
  const len = Math.hypot(b.x - a.x, b.y - a.y);
  const ux = (b.x - a.x) / len;
  const uy = (b.y - a.y) / len;
  const ox = -uy * OFFSET;
  const oy = ux * OFFSET;
  const t = clip(ux, uy);
  const x1 = a.x + ux * t + ox;
  const y1 = a.y + uy * t + oy;
  const x2 = b.x - ux * t + ox;
  const y2 = b.y - uy * t + oy;
  const label = formatPlaces(flow.places);
  const lw = 12 + label.length * 7.2;
  // Between parallel groups the arrows are short: labels go mid-way, pushed apart so the pair does not overlap.
  const along = flow.kind === 'side' ? 0.5 : 0.3;
  const push = flow.kind === 'side' ? 1.8 : 1;
  return [{
    key: `${flow.from}-${flow.to}`,
    kind: flow.kind,
    color: COLORS[flow.kind],
    x1, y1, x2, y2,
    label,
    lw,
    lx: x1 + (x2 - x1) * along + ox * (push - 1),
    ly: y1 + (y2 - y1) * along + oy * (push - 1),
  }];
}));

const summary = computed(() => progression.value.flows
  .map((f) => `${f.from} ${formatPlaces(f.places)} → ${f.to}`).join(', '));

/* Wide screens: both cycles' groups side by side, a line from each pair to where it plays next. */
const wide = ref(false);
let media: MediaQueryList | undefined;
const onMedia = (e: MediaQueryListEvent) => wide.value = e.matches;

const moves = computed(() => progression.value.levels.flat().flatMap((g) => g.moves));
const moveByNext = computed(() => new Map(moves.value
  .filter((m) => m.nextPair !== undefined).map((m) => [m.nextPair!, m])));

const nextGroups = computed(() => props.next.groups.map((group) => ({
  name: group.name,
  pairs: group.players.map((id) => ({ id, title: props.next.getPair(id)?.title ?? '', from: moveByNext.value.get(id) })),
})));

const leftRows = new Map<PairNumber, HTMLElement>();
const rightRows = new Map<PairNumber, HTMLElement>();
function rowRef(rows: Map<PairNumber, HTMLElement>, id: PairNumber) {
  return (el: unknown) => {
    if (el instanceof HTMLElement) rows.set(id, el);
    else rows.delete(id);
  };
}

const flowEl = ref<HTMLElement>();
const linesEl = ref<SVGSVGElement>();
const lines = ref<{ key: PairNumber; d: string; kind: MoveKind; color: string }[]>([]);
const hovered = ref<PairNumber>();

function measure() {
  const svg = linesEl.value;
  if (!svg) return;
  const box = svg.getBoundingClientRect();
  const bend = box.width * 0.5;
  const drawn = moves.value.flatMap((m: PairMove) => {
    const left = leftRows.get(m.pair)?.getBoundingClientRect();
    const right = m.nextPair === undefined ? undefined : rightRows.get(m.nextPair)?.getBoundingClientRect();
    if (!left || !right) return [];
    const y0 = left.top + left.height / 2 - box.top;
    const y1 = right.top + right.height / 2 - box.top;
    const x1 = box.width - 4;
    return [{ key: m.pair, kind: m.kind, color: COLORS[m.kind], d: `M0 ${y0} C${bend} ${y0}, ${x1 - bend} ${y1}, ${x1} ${y1}` }];
  });
  // Pairs that stay go underneath, so the moves stand out.
  lines.value = [...drawn.filter((l) => l.kind === 'stay'), ...drawn.filter((l) => l.kind !== 'stay')];
}

let observer: ResizeObserver | undefined;
onMounted(() => {
  media = window.matchMedia('(min-width: 900px)');
  wide.value = media.matches;
  media.addEventListener('change', onMedia);
  observer = new ResizeObserver(() => measure());
  document.fonts?.ready.then(() => measure());
});
onBeforeUnmount(() => {
  media?.removeEventListener('change', onMedia);
  observer?.disconnect();
});
watch([wide, progression, flowEl], () => nextTick(() => {
  observer?.disconnect();
  if (flowEl.value) observer?.observe(flowEl.value);
  measure();
}));

const ICONS: Record<MoveKind, string> = {
  up: 'M8 13V3M4 7l4-4 4 4',
  down: 'M8 3v10M4 9l4 4 4-4',
  side: 'M3 8h10M9 4l4 4-4 4',
  stay: 'M4 6h8M4 10h8',
  left: 'M4.5 4.5l7 7M11.5 4.5l-7 7',
};

function chip(kind: MoveKind, to?: string): string {
  if (kind === 'stay') return t('tournament.moveStay');
  if (kind === 'left' || !to) return t('tournament.moveLeft');
  return to;
}
</script>

<template>
  <div class="progression">
    <svg :viewBox="`0 0 ${W} ${height}`" class="progression-diagram" role="img" :aria-label="summary">
      <defs>
        <marker v-for="kind in ['up', 'down', 'side']" :id="`progression-arrow-${kind}`" :key="kind"
                viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
          <path d="M0 0 L10 5 L0 10 z" :style="{ fill: COLORS[kind as MoveKind] }" />
        </marker>
      </defs>
      <g v-for="arrow in arrows" :key="arrow.key">
        <line :x1="arrow.x1" :y1="arrow.y1" :x2="arrow.x2" :y2="arrow.y2" :style="{ stroke: arrow.color }"
              stroke-width="2" :marker-end="`url(#progression-arrow-${arrow.kind})`" />
      </g>
      <g v-for="arrow in arrows" :key="arrow.key + '-label'">
        <rect :x="arrow.lx - arrow.lw / 2" :y="arrow.ly - 11" :width="arrow.lw" height="22" rx="11"
              :style="{ fill: 'var(--surface)', stroke: arrow.color }" stroke-width="1.5" />
        <text :x="arrow.lx" :y="arrow.ly + 4.5" text-anchor="middle" class="label" :style="{ fill: arrow.color }">{{ arrow.label }}</text>
      </g>
      <g v-for="[name, box] in boxes" :key="name">
        <rect :x="box.x - BOX_W / 2" :y="box.y - BOX_H / 2" :width="BOX_W" :height="BOX_H" rx="10"
              class="box" />
        <text :x="box.x" :y="stays.get(name) ? box.y - 2 : box.y + 6" text-anchor="middle" class="name">{{ name }}</text>
        <text v-if="stays.get(name)" :x="box.x" :y="box.y + 17" text-anchor="middle" class="stay">{{ stays.get(name) }}</text>
      </g>
    </svg>

    <p class="legend">
      <span class="up"><svg class="move-icon" viewBox="0 0 16 16" aria-hidden="true"><path :d="ICONS['up']" /></svg> {{ $t('tournament.legendUp') }}</span>
      <span class="down"><svg class="move-icon" viewBox="0 0 16 16" aria-hidden="true"><path :d="ICONS['down']" /></svg> {{ $t('tournament.legendDown') }}</span>
      <span class="side"><svg class="move-icon" viewBox="0 0 16 16" aria-hidden="true"><path :d="ICONS['side']" /></svg> {{ $t('tournament.legendSide') }}</span>
      <span class="stay"><svg class="move-icon" viewBox="0 0 16 16" aria-hidden="true"><path :d="ICONS['stay']" /></svg> {{ $t('tournament.moveStay') }}</span>
      <span>{{ $t('tournament.legendPlace') }}</span>
    </p>

    <div v-if="wide" ref="flowEl" class="flow" @mouseleave="hovered = undefined">
      <div class="flow-col">
        <h3 v-if="prevName" class="flow-head">{{ prevName }}</h3>
        <section v-for="group in progression.levels.flat()" :key="group.name" class="card table-card">
          <h3>{{ $t('tournament.group', { name: group.name }) }}</h3>
          <ol class="moves">
            <li v-for="move in group.moves" :key="move.pair" :ref="rowRef(leftRows, move.pair)"
                :class="{ lit: hovered === move.pair }" @mouseenter="hovered = move.pair">
              <span class="place">{{ move.rank }}</span>
              <span class="pair">{{ move.title }}</span>
              <span class="mark" :class="move.kind" :title="chip(move.kind, move.to)"><svg class="move-icon" viewBox="0 0 16 16" aria-hidden="true"><path :d="ICONS[move.kind]" /></svg></span>
            </li>
          </ol>
        </section>
      </div>
      <svg ref="linesEl" class="flow-lines" aria-hidden="true">
        <defs>
          <marker v-for="kind in ['up', 'down', 'side', 'stay']" :id="`flow-arrow-${kind}`" :key="kind"
                  viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto">
            <path d="M0 0 L10 5 L0 10 z" :style="{ fill: COLORS[kind as MoveKind] }" />
          </marker>
        </defs>
        <path v-for="line in lines" :key="line.key" :d="line.d" fill="none" :style="{ stroke: line.color }"
              :class="['flow-line', line.kind, { dim: hovered !== undefined && hovered !== line.key, lit: hovered === line.key }]"
              :marker-end="`url(#flow-arrow-${line.kind})`" />
      </svg>
      <div class="flow-col">
        <h3 v-if="nextName" class="flow-head">
          <router-link v-if="nextSlug" :to="{ name: 'tournament-results', params: { tournament: nextSlug } }">{{ nextName }}</router-link>
          <template v-else>{{ nextName }}</template>
        </h3>
        <section v-for="group in nextGroups" :key="group.name" class="card table-card">
          <h3>{{ $t('tournament.group', { name: group.name }) }}</h3>
          <ol class="moves">
            <li v-for="pair in group.pairs" :key="pair.id" :ref="rowRef(rightRows, pair.id)"
                :class="{ lit: pair.from && hovered === pair.from.pair }" @mouseenter="hovered = pair.from?.pair">
              <span class="pair">{{ pair.title }}</span>
              <span class="origin" :class="pair.from?.kind">
                <svg v-if="pair.from" class="move-icon" viewBox="0 0 16 16" aria-hidden="true"><path :d="ICONS[pair.from.kind]" /></svg>
                {{ pair.from ? $t('tournament.fromPlace', { group: pair.from.from, place: pair.from.rank }) : $t('tournament.newPair') }}
              </span>
            </li>
          </ol>
        </section>
      </div>
    </div>

    <div v-else class="group-rows">
      <div v-for="(row, r) in progression.levels" :key="r" class="group-row">
        <section v-for="group in row" :key="group.name" class="card table-card">
          <h3>{{ $t('tournament.group', { name: group.name }) }}</h3>
          <ol class="moves">
            <li v-for="move in group.moves" :key="move.pair">
              <span class="place">{{ move.rank }}</span>
              <span class="pair">{{ move.title }}</span>
              <span class="chip" :class="move.kind"><svg class="move-icon" viewBox="0 0 16 16" aria-hidden="true"><path :d="ICONS[move.kind]" /></svg>{{ chip(move.kind, move.to) }}</span>
            </li>
          </ol>
        </section>
      </div>
    </div>

    <p v-if="!wide && progression.newcomers.length" class="newcomers">
      {{ $t('tournament.newcomers') }}:
      <span v-for="(pair, i) in progression.newcomers" :key="pair.title">{{ i ? ', ' : '' }}{{ pair.title }} ({{ pair.group }})</span>
    </p>
  </div>
</template>

<style scoped>
.progression-diagram {
  display: block;
  width: 100%;
  max-width: 560px;
  margin: 0 auto;
  font-family: 'Lexend', Verdana, sans-serif;
}

.box {
  fill: var(--surface);
  stroke: var(--control-border);
  stroke-width: 1.5;
}

.name {
  font-size: 19px;
  font-weight: 700;
  fill: var(--ink);
}

.stay {
  font-size: 12.5px;
  fill: var(--ink-muted);
}

.label {
  font-size: 13px;
  font-weight: 600;
}

.legend {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 4px 16px;
  margin: 4px 0 16px;
  color: var(--ink-muted);
  font-size: 0.875rem;
}

.legend .up { color: var(--felt); font-weight: 600; }
.legend .down { color: var(--danger); font-weight: 600; }
.legend .side { color: var(--info); font-weight: 600; }

.moves {
  list-style: none;
  margin: 0;
  padding: 0 8px 6px;
}

.moves li {
  display: flex;
  align-items: baseline;
  gap: 8px;
  padding: 5px 0;
  border-top: 1px solid var(--rule);
  font-size: 0.9375rem;
}

.moves li:first-child {
  border-top: none;
}

.place {
  flex: 0 0 2.2em;
  color: var(--ink-muted);
  font-variant-numeric: tabular-nums;
}

.pair {
  flex: 1 1 auto;
  min-width: 0;
}

.move-icon {
  width: 1em;
  height: 1em;
  flex: 0 0 auto;
  vertical-align: -0.15em;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.8;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.chip .move-icon {
  margin-right: 4px;
}

.mark {
  flex: 0 0 auto;
  display: inline-flex;
  color: var(--ink-muted);
}

.mark.up { color: var(--felt); }
.mark.down { color: var(--danger); }
.mark.side { color: var(--info); }

.origin .move-icon {
  margin-right: 3px;
}

.legend .stay { color: var(--ink-muted); font-weight: 600; }

.chip {
  flex: 0 0 auto;
  padding: 1px 9px;
  border-radius: 999px;
  font-size: 0.8125rem;
  font-weight: 600;
  white-space: nowrap;
  color: var(--ink-muted);
  background: var(--surface-muted);
}

.chip.up,
.chip.down,
.chip.side { background: color-mix(in srgb, currentColor 12%, transparent); }
.chip.up { color: var(--felt); }
.chip.down { color: var(--danger); }
.chip.side { color: var(--info); }

.flow {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 150px minmax(0, 1fr);
  margin-top: 8px;
}

.flow-col {
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-width: 0;
}

.flow-head {
  margin: 0;
  text-align: center;
  font-size: 1.0625rem;
  font-weight: 600;
}

.flow-lines {
  width: 100%;
  height: 100%;
  overflow: visible;
}

.flow-line {
  stroke-width: 2;
  opacity: 0.85;
  transition: opacity 0.15s;
}

.flow-line.stay {
  stroke-width: 1.25;
  opacity: 0.35;
}

.flow-line.dim {
  opacity: 0.08;
}

.flow-line.lit {
  stroke-width: 3;
  opacity: 1;
}

.flow .moves li {
  cursor: default;
}

.flow .moves li.lit {
  background: var(--row-hover);
}

.origin {
  flex: 0 0 auto;
  color: var(--ink-muted);
  font-size: 0.8125rem;
  white-space: nowrap;
}

.origin.up { color: var(--felt); font-weight: 600; }
.origin.down { color: var(--danger); font-weight: 600; }
.origin.side { color: var(--info); font-weight: 600; }

.newcomers {
  margin: 12px 0 0;
  text-align: center;
  color: var(--ink-muted);
  font-size: 0.9375rem;
}
</style>
