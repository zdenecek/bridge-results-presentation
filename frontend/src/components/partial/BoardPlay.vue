<template>
  <div class="play">
    <div class="playbar">
      <span class="info">
        <b class="contract" :title="$t('play.pick')">{{ play.contract.level ?? '' }}<SuitPartial :suit="strainCode" /> {{ play.contract.declarer }}</b>
        <span class="tricks">NS {{ pos.won.NS }} · EW {{ pos.won.EW }}</span>
        <span class="state">{{ stateText }}</span>
      </span>
      <span class="acts">
        <button type="button" class="pill" :aria-pressed="!!play.auto" :title="$t('play.autoHelp')" @click="toggleAuto">{{ $t('play.auto') }}</button>
        <button v-if="play.auto" type="button" class="pill" :aria-pressed="!!play.hideDefenders" :title="$t('play.hideHelp')"
          @click="play.hideDefenders = !play.hideDefenders">{{ $t('play.hide', { side: defenders }) }}</button>
        <button type="button" class="round" :disabled="!play.played.length" :title="$t('play.undo')" :aria-label="$t('play.undo')" @click="undo">↶</button>
        <button type="button" class="round" :disabled="!play.played.length" :title="$t('play.restart')" :aria-label="$t('play.restart')" @click="restart">⟲</button>
        <button type="button" class="round" :aria-pressed="help" :title="$t('play.helpTitle')" :aria-label="$t('play.helpTitle')" @click="help = !help">?</button>
        <button type="button" class="round" :title="$t('play.stop')" :aria-label="$t('play.stop')" @click="$emit('close')">✕</button>
      </span>
    </div>

    <div v-if="help" class="help">
      <ul>
        <li v-for="i in 6" :key="i">{{ $t('play.help' + i) }}</li>
      </ul>
    </div>

    <div class="board">
      <div v-for="seat in SEATS" :key="seat" class="hand" :class="['hand-' + seat.toLowerCase(), { 'to-play': pos.next === seat }]"
        :style="{ '--n': longest[seat] }" :title="$t('play.seats.' + seat)">
        <template v-for="suit in SUITS" :key="suit">
          <SuitPartial :suit="suit" :class="{ faded: hidden(seat) }" />
          <span class="cards">
            <template v-if="hidden(seat)" />
            <template v-else-if="!pos.hands[seat][suit]">—</template>
            <template v-else>
              <template v-for="rank in pos.hands[seat][suit]" :key="rank">
                <button v-if="clickable(seat)" type="button" class="slot" :class="grade(suit + rank)"
                  :disabled="!pos.legal.has(suit + rank)" @click="playCard(suit + rank)">
                  {{ rank }}<sub v-if="shownValue(suit + rank) !== undefined">{{ shownValue(suit + rank) }}</sub>
                </button>
                <span v-else class="slot">{{ rank }}</span>
              </template>
            </template>
          </span>
        </template>
      </div>

      <div class="board-header">
        <span class="num">{{ number }}</span>
        <span class="sub"> {{ board.vul }} / {{ board.dealer }}</span>
      </div>

      <div class="board-center">
        <div v-if="trick" class="trick" :class="{ done: trick.done }">
          <span v-for="seat in SEATS" :key="seat" class="tc" :class="['tc-' + seat.toLowerCase(), {
            card: trick.cards[seat], won: trick.winner === seat, next: !trick.cards[seat] && pos.next === seat }]">
            <template v-if="trick.cards[seat]"><SuitPartial :suit="trick.cards[seat]!.charAt(0)" />{{ trick.cards[seat]!.charAt(1) }}</template>
            <template v-else>{{ seat }}</template>
          </span>
        </div>
        <BoardCompass v-else :dealer="board.dealer" :vul="board.vul" />
      </div>

      <table class="dd board-up-right" :title="$t('play.pick')">
        <tr>
          <th></th>
          <th v-for="st in DD_STRAINS" :key="st"><SuitPartial :suit="st === 'NT' ? 'N' : st" /></th>
        </tr>
        <tr v-for="seat in DD_SEATS" :key="seat">
          <td class="seat">{{ seat }}</td>
          <td v-for="st in DD_STRAINS" :key="st" class="pick"
            :class="{ picked: play.contract.declarer === seat && play.contract.strain === st }" @click="pick(seat, st)">
            {{ ddTricks(seat, st) ?? '·' }}
          </td>
        </tr>
      </table>

      <div class="board-down-right">
        <span v-if="failed" class="failed">{{ $t('play.failed') }}</span>
        <figure v-if="lastTrick" class="last" :title="$t('play.lastTrickHelp')">
          <figcaption>{{ $t('play.lastTrick') }}</figcaption>
          <div class="last-grid">
            <span v-for="seat in SEATS" :key="seat" :class="['lt-' + seat.toLowerCase(), { won: lastTrick.winner === seat }]">
              <template v-if="lastTrick.cards[seat]"><SuitPartial :suit="lastTrick.cards[seat]!.charAt(0)" />{{ lastTrick.cards[seat]!.charAt(1) }}</template>
            </span>
          </div>
        </figure>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import BoardCompass from './BoardCompass.vue';
import SuitPartial from './SuitPartial.vue';
import { Board } from '@/model/Board';
import { ddsWorker } from '@/utils/ddAnalysis';
import {
  type Play, type PlayContract, type Seat, type Strain, SEATS, SUITS,
  cardValues, contractFromMinimax, handsFromDeal, position, sideOf, trickSeats,
} from '@/utils/play';

const props = defineProps<{ board: Board; number: number }>();
defineEmits<{ (e: 'close'): void }>();
const { t } = useI18n();

const DD_SEATS: Seat[] = ['N', 'S', 'E', 'W'];
const DD_STRAINS: Strain[] = ['NT', 'S', 'H', 'D', 'C'];
const ABILITY_STRAINS: Strain[] = ['NT', 'S', 'H', 'D', 'C'];

const hands = computed(() => handsFromDeal(props.board.deal));

function ddTricks(seat: Seat, strain: Strain): number | undefined {
  return props.board.ability?.[SEATS.indexOf(seat) * 5 + ABILITY_STRAINS.indexOf(strain)];
}

function startContract(): PlayContract {
  return contractFromMinimax(props.board.minimax) ?? { strain: 'NT', declarer: 'S' };
}

const play = reactive<Play>({ contract: startContract(), played: [] });
const pos = computed(() => position(hands.value, play));

/** Each hand keeps the width of its longest suit at the start, so nothing moves during the play. */
const longest = computed(() => Object.fromEntries(SEATS.map((seat) =>
  [seat, Math.max(1, ...SUITS.map((suit) => hands.value[seat][suit].length))])) as Record<Seat, number>);

const strainCode = computed(() => (play.contract.strain === 'NT' ? 'N' : play.contract.strain));
const defenders = computed(() => (sideOf(play.contract.declarer) === 'NS' ? 'EW' : 'NS'));
const defendersTurn = computed(() => !!pos.value.next && sideOf(pos.value.next) !== sideOf(play.contract.declarer));

const stateText = computed(() => {
  const p = pos.value;
  if (p.next) return `${t('play.toPlay')}: ${t('play.seats.' + p.next)}`;
  const level = play.contract.level;
  const tricks = p.won[sideOf(play.contract.declarer)];
  let text = t('play.done');
  if (level) {
    const diff = tricks - level - 6;
    text += `: ${diff === 0 ? '=' : diff > 0 ? `+${diff}` : `−${-diff}`}`;
  }
  const dd = ddTricks(play.contract.declarer, play.contract.strain);
  if (play.auto && dd !== undefined) text += ` · ${t('play.dd')} ${dd}`;
  return text;
});

/** The last finished trick by seat, shown small in the corner while the next one is played. */
const lastTrick = computed(() => {
  const last = pos.value.lastTrick;
  return last ? { cards: trickSeats(last.cards, last.leader), winner: last.winner } : null;
});

const trick = computed(() => {
  const p = pos.value;
  if (p.trick.length) return { cards: trickSeats(p.trick, p.leader), winner: null as Seat | null, done: false };
  if (p.lastTrick) return { cards: trickSeats(p.lastTrick.cards, p.lastTrick.leader), winner: p.lastTrick.winner, done: true };
  return null;
});

const hidden = (seat: Seat) => !!play.auto && !!play.hideDefenders && !!pos.value.next && sideOf(seat) !== sideOf(play.contract.declarer);
const clickable = (seat: Seat) => pos.value.next === seat && !(play.auto && defendersTurn.value);

const help = ref(false);
const values = ref<Map<string, number> | null>(null);
const failed = ref(false);
const best = computed(() => {
  const v = values.value;
  return v ? Math.max(...[...pos.value.legal].map((c) => v.get(c) ?? 0)) : 0;
});
const shownValue = (card: string) => (play.auto || !pos.value.legal.has(card) ? undefined : values.value?.get(card));
function grade(card: string) {
  const v = shownValue(card);
  return v === undefined ? '' : `v${Math.min(2, best.value - v)}`;
}

const positionKey = computed(() => `${play.auto ? 'auto' : ''}|${play.contract.strain}${play.contract.declarer}|${play.played.join('')}`);
let autoTimer: ReturnType<typeof setTimeout> | undefined;

watch(positionKey, async (key) => {
  values.value = null;
  clearTimeout(autoTimer);
  const p = pos.value;
  if (!p.next) return;
  try {
    const result = await cardValues(await ddsWorker(), play, p);
    if (positionKey.value !== key) return;
    values.value = result;
    failed.value = false;
    if (play.auto && defendersTurn.value) autoDefend(result, key);
  } catch (e) {
    failed.value = true;
    console.error('Double dummy play failed', e);
  }
}, { immediate: true });

/** Plays a defender's best card, the lowest of equal ones, after a short pause. */
function autoDefend(v: Map<string, number>, key: string) {
  const legal = [...pos.value.legal];
  const top = Math.max(...legal.map((c) => v.get(c) ?? 0));
  const order = 'AKQJT98765432';
  const card = legal.filter((c) => v.get(c) === top).sort((a, b) => order.indexOf(b.charAt(1)) - order.indexOf(a.charAt(1)))[0];
  const leading = !pos.value.trick.length && pos.value.lastTrick;
  const go = () => {
    if (positionKey.value !== key || !card) return;
    play.played.push(card);
  };
  autoTimer = setTimeout(go, leading ? 1600 : 450);
}

function playCard(card: string) {
  if (pos.value.legal.has(card)) play.played.push(card);
}

function undo() {
  const declarers = sideOf(play.contract.declarer);
  do play.played.pop();
  while (play.auto && play.played.length && sideOf(position(hands.value, play).next as Seat) !== declarers);
}

function restart() {
  play.played = [];
}

/** Keeps the cards played so far, so a lead already made stays and the defenders go on from there. */
function toggleAuto() {
  play.auto = !play.auto;
  play.hideDefenders = play.auto;
}

function pick(declarer: Seat, strain: Strain) {
  const tricks = ddTricks(declarer, strain);
  play.contract = { declarer, strain, level: tricks !== undefined && tricks >= 7 ? tricks - 6 : undefined };
  play.played = [];
}

</script>

<style scoped>
.play {
  display: flex;
  flex-direction: column;
  gap: 8px;
  --slot: 1.15em;
}

.playbar {
  display: flex;
  align-items: center;
  gap: 4px 12px;
  padding: 4px 6px 4px 10px;
  border-radius: 10px;
  background: color-mix(in srgb, var(--felt, #1a881a) 8%, transparent);
  flex-wrap: wrap;
  font-size: 0.8rem;
  color: var(--ink-muted, #5f6661);
  white-space: nowrap;
  width: 0;
  min-width: 100%;
  box-sizing: border-box;
}

.contract { color: var(--ink, #222); font-size: 1.05em; cursor: help; }
.tricks { font-weight: 600; font-variant-numeric: tabular-nums; min-width: 6.5em; }
.state { flex: 1 1 auto; }
.info { display: flex; flex-wrap: wrap; align-items: baseline; gap: 2px 10px; flex: 1 1 100%; }
.acts { margin-left: auto; display: flex; gap: 4px; }
.last {
  margin: 0;
  color: var(--ink-muted, #5f6661);
  font-size: 0.7rem;
  text-align: center;
}

.last figcaption { margin-bottom: 1px; }

.last-grid {
  display: grid;
  grid-template-columns: repeat(3, 1.9em);
  grid-template-rows: repeat(3, 1.25em);
  place-items: center;
  font-weight: 500;
  font-variant-numeric: tabular-nums;
}

.last-grid :deep(span.suit) { color: inherit; }
.last-grid .won { color: var(--ink, #222); font-weight: 700; }
.lt-n { grid-row: 1; grid-column: 2; }
.lt-e { grid-row: 2; grid-column: 3; }
.lt-s { grid-row: 3; grid-column: 2; }
.lt-w { grid-row: 2; grid-column: 1; }

.pill, .round {
  font: inherit;
  border: 1px solid var(--rule, #e3e6e3);
  background: white;
  color: var(--ink, #222);
  cursor: pointer;
}

.pill { border-radius: 999px; padding: 2px 10px; font-weight: 600; color: var(--ink-muted, #5f6661); }
.pill:disabled { opacity: 0.4; cursor: default; }
.pill[aria-pressed="true"] { background: var(--felt, #1a881a); border-color: var(--felt, #1a881a); color: white; }
.round { width: 26px; height: 26px; border-radius: 50%; padding: 0; }
.round:disabled { opacity: 0.35; cursor: default; }
.round[aria-pressed="true"] { background: var(--felt, #1a881a); border-color: var(--felt, #1a881a); color: white; }

.help {
  font-size: 0.75rem;
  line-height: 1.45;
  color: var(--ink, #222);
  background: white;
  border: 1px solid var(--rule, #e3e6e3);
  border-radius: 10px;
  padding: 8px 12px;
  width: 0;
  min-width: 100%;
  box-sizing: border-box;
}

.help ul { margin: 0; padding-left: 1.1em; }
.help li + li { margin-top: 3px; }
.pill:hover, .round:hover:not(:disabled) { border-color: var(--felt, #1a881a); }

.board {
  display: grid;
  grid-template-columns: auto auto auto;
  justify-content: center;
  align-items: center;
  gap: 2px 6px;
}

.hand {
  display: grid;
  grid-template-columns: 15px auto;
  column-gap: 4px;
  font-size: 1.05em;
  padding: 2px 4px;
  border-radius: 6px;
  box-sizing: content-box;
  width: calc(19px + var(--n) * var(--slot));
}

.hand.to-play {
  background: color-mix(in srgb, var(--felt, #1a881a) 10%, transparent);
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--felt, #1a881a) 35%, transparent);
}

.cards { display: flex; }

.slot {
  position: relative;
  flex: none;
  width: var(--slot);
  box-sizing: border-box;
  padding: 0 0 0 0.06em;
  margin: 0;
  border: 0;
  border-radius: 4px;
  background: none;
  font: inherit;
  line-height: inherit;
  text-align: left;
  color: inherit;
}

.slot sub {
  position: absolute;
  right: 0.05em;
  bottom: 0.1em;
  font-size: 0.56em;
  font-weight: 600;
  line-height: 1;
}

button.slot { cursor: pointer; }
button.slot:hover:not(:disabled) { outline: 2px solid var(--felt, #1a881a); outline-offset: -1px; }
button.slot:disabled { opacity: 0.6; cursor: default; }
.v0 { background: color-mix(in srgb, #32ad01 22%, transparent); }
.v1 { background: color-mix(in srgb, #ff9b00 28%, transparent); }
.v2 { background: color-mix(in srgb, #ff3b30 22%, transparent); }
.faded { opacity: 0.3; }

.hand-n { grid-column: 2; grid-row: 1; align-self: end; justify-self: center; }
.hand-e { grid-column: 3; grid-row: 2; justify-self: start; }
.hand-s { grid-column: 2; grid-row: 3; align-self: start; justify-self: center; }
.hand-w { grid-column: 1; grid-row: 2; justify-self: end; }

.board-header {
  grid-row: 1;
  grid-column: 1;
  align-self: center;
  display: flex;
  flex-direction: column;
  align-items: center;
}

.num { font-size: 1.5rem; font-weight: bold; line-height: 1.1; }
.sub { font-size: 0.75rem; }

.board-center {
  grid-row: 2;
  grid-column: 2;
  display: flex;
  align-items: center;
  justify-content: center;
}

.board-center .compass { width: 76px; }

.trick {
  display: grid;
  grid-template-columns: repeat(3, 26px);
  grid-template-rows: repeat(3, 26px);
  place-items: center;
  width: 78px;
  height: 78px;
}

.tc { font-size: 0.8rem; font-weight: 600; color: var(--ink-muted, #5f6661); opacity: 0.5; white-space: nowrap; }
.tc.card { opacity: 1; color: var(--ink, #222); background: white; border: 1px solid var(--rule, #e3e6e3); border-radius: 5px; padding: 0 3px; }
.tc.next { opacity: 1; color: var(--felt, #1a881a); }
.trick.done .tc.card { opacity: 0.45; }
.trick.done .tc.won { opacity: 1; border-color: var(--felt, #1a881a); }
.tc-n { grid-row: 1; grid-column: 2; }
.tc-e { grid-row: 2; grid-column: 3; }
.tc-s { grid-row: 3; grid-column: 2; }
.tc-w { grid-row: 2; grid-column: 1; }

.dd {
  border-collapse: collapse;
  font-size: 0.75rem;
  line-height: 1.2;
  color: var(--ink-muted, #5f6661);
}

.dd th { padding: 2px 3px; border-bottom: 1px solid var(--rule, #e3e6e3); }
.dd th :deep(.suit) { color: var(--ink-muted, #5f6661); }
.dd td { padding: 1px 4px; text-align: center; font-variant-numeric: tabular-nums; }
.dd td.seat { padding-left: 0; font-weight: 600; }
.dd td.pick { cursor: pointer; border-radius: 4px; color: #4a504c; }
.dd td.pick:hover { background: color-mix(in srgb, var(--felt, #1a881a) 15%, transparent); }
.dd td.picked { background: var(--felt, #1a881a); color: white; }

.board-up-right { grid-column: 3; grid-row: 1; align-self: start; justify-self: end; margin-left: 10px; }

.board-down-right {
  grid-column: 3;
  grid-row: 3;
  align-self: end;
  justify-self: end;
  font-size: 0.7rem;
  color: var(--ink-muted, #5f6661);
}

.failed { color: #c62828; }
</style>
