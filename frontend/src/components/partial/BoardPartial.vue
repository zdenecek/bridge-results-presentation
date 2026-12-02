<template>
  <div class="wrapper flex no-break">

    <BoardPlay v-if="playing" :key="number" :board="board" :number="number" @close="playing = false" />
    <div v-else class="board">
      <BoardCardsPartial class="hand hand-n" :cards="board.deal[0]!" />
      <BoardCardsPartial class="hand hand-e" :cards="board.deal[1]!" />
      <BoardCardsPartial class="hand hand-s" :cards="board.deal[2]!" />
      <BoardCardsPartial class="hand hand-w" :cards="board.deal[3]!" />
      <div class="board-header">
        <span class="num">{{ number }}</span>
        <span class="sub"> {{ board.vul }} / {{ board.dealer }}</span>
      </div>
      <div class="board-center">
        <BoardCompass :dealer="board.dealer" :vul="board.vul" />
      </div>
      <div v-if="settings.showHcp" class="hcp" :aria-label="$t('settings.hcp')">
        <span class="hcp-n">{{ hcp[0] }}</span>
        <span class="hcp-e">{{ hcp[1] }}</span>
        <span class="hcp-s">{{ hcp[2] }}</span>
        <span class="hcp-w">{{ hcp[3] }}</span>
      </div>
      <DoubleDummyPartial v-if="board.ability && settings.showDd" class="board-up-right" :dd="board.ability" />
      <div class="board-down-right">
        <MinimaxPartial v-if="board.minimax && settings.showDd" :minimax="board.minimax" />
        <div ref="menuEl" class="more">
          <button type="button" class="more-btn" :aria-expanded="menuOpen" :aria-label="$t('play.more')" :title="$t('play.more')"
            @click="menuOpen = !menuOpen">{{ $t('play.more') }}</button>
          <div v-if="menuOpen" class="more-menu" role="menu">
            <button v-if="board.deal?.length === 4" type="button" role="menuitem" @click="menuOpen = false; playing = true">{{ $t('play.start') }}</button>
            <a :href="bridgesolverLink" target="_blank" role="menuitem" @click="menuOpen = false">{{ $t('tournament.openSolver') }}</a>
            <a :href="handviewerLink" target="_blank" role="menuitem" @click="menuOpen = false">{{ $t('tournament.openHandviewer') }}</a>
            <hr>
            <label class="check" role="menuitemcheckbox" :aria-checked="settings.showHcp">
              <input v-model="settings.showHcp" type="checkbox"> {{ $t('settings.showHcp') }}
            </label>
            <label class="check" role="menuitemcheckbox" :aria-checked="settings.showDd">
              <input v-model="settings.showDd" type="checkbox"> {{ $t('settings.showDd') }}
            </label>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import BoardCardsPartial from './BoardCardsPartial.vue';
import { Board } from '@/model/Board';
import DoubleDummyPartial from './DoubleDummyPartial.vue';
import MinimaxPartial from './MinimaxPartial.vue';
import { getBSHandviewerUrl, getZtHandviewerUrl } from '@/utils/handviewers';
import { language } from '@/i18n';
import BoardCompass from './BoardCompass.vue';
import BoardPlay from './BoardPlay.vue';
import { settings } from '@/settings';
// eslint-disable-next-line
const props = defineProps({
  number: {
    type: Number,
    required: true,
  },
  board: {
    type: Object as () => Board,
    required: true,
  },
})


const POINTS: Record<string, number> = { A: 4, K: 3, Q: 2, J: 1 };
const hcp = computed(() => props.board.deal.map((hand) => [...hand].reduce((sum, card) => sum + (POINTS[card] ?? 0), 0)));

const playing = ref(false);

/** Play and the Bridge Solver link sit under one small button, so the corner stays quiet. */
const menuOpen = ref(false);
const menuEl = ref<HTMLElement | null>(null);
const closeMenu = (e: Event) => {
  if (e instanceof KeyboardEvent ? e.key === 'Escape' : !menuEl.value?.contains(e.target as Node)) menuOpen.value = false;
};
onMounted(() => {
  document.addEventListener('click', closeMenu);
  document.addEventListener('keydown', closeMenu);
});
onBeforeUnmount(() => {
  document.removeEventListener('click', closeMenu);
  document.removeEventListener('keydown', closeMenu);
});

const bridgesolverLink = computed(() => getBSHandviewerUrl(props.board, props.number ));
const handviewerLink = computed(() => getZtHandviewerUrl(props.board, props.number, language.value, { hcp: settings.showHcp, dd: settings.showDd }));
  

</script>

<style scoped>
.no-break {
  page-break-inside: avoid;
}

.wrapper {
  flex-wrap: wrap;
  justify-content: center;
}

/* Sized by the cards, so every hand sits right by the compass. */
/*
 * Fixed columns, wide enough for an 8-card suit and the double dummy table, so going from board
 * to board the number, the compass and the hands stay where they were. On a phone the deal is
 * drawn a little smaller to fit.
 */
.board {
  display: grid;
  grid-template-columns: 7em 7.25em 9.4em;
  justify-content: center;
  align-items: center;
  gap: 2px 6px;
  font-size: clamp(13px, 3.9vw, 16px);
}

.board-header {
  grid-row: 1;
  grid-column: 1;
  align-self: center;
  display: flex;
  flex-direction: column;
  align-items: center;
}

.board-center {
  grid-row: 2;
  grid-column: 2;
  display: flex;
  align-items: center;
  justify-content: center;
}

.board-center .compass {
  width: 76px;
}

/* Points of each hand, laid out like the seats, in the empty corner by West and South. */
.hcp {
  grid-row: 3;
  grid-column: 1;
  align-self: end;
  justify-self: center;
  display: grid;
  grid-template-columns: repeat(3, 1.5em);
  grid-template-rows: repeat(3, 1.25em);
  place-items: center;
  font-size: 0.8125rem;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  color: var(--ink-muted);
}

.hcp-n { grid-row: 1; grid-column: 2; }
.hcp-e { grid-row: 2; grid-column: 3; }
.hcp-s { grid-row: 3; grid-column: 2; }
.hcp-w { grid-row: 2; grid-column: 1; }

/* The double dummy table and the minimax are notes beside the deal, kept small in the free corners. */
.board-up-right {
  grid-column: 3;
  grid-row: 1;
  align-self: start;
  justify-self: end;
  margin-left: 10px;
}

.board-down-right {
  grid-column: 3;
  grid-row: 3;
  align-self: end;
  justify-self: end;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 4px;
  margin-left: 10px;
  font-size: 0.75rem;
  color: var(--ink-muted);
}


.more {
  position: relative;
}

.more-btn {
  font: inherit;
  font-size: 0.7rem;
  line-height: 1.2;
  padding: 0;
  border: 0;
  background: none;
  color: var(--ink-muted);
  cursor: pointer;
}

.more-btn:hover,
.more-btn[aria-expanded="true"] {
  color: var(--ink);
  text-decoration: underline;
  text-underline-offset: 2px;
}

.more-menu {
  position: absolute;
  right: 0;
  bottom: calc(100% + 4px);
  z-index: 5;
  display: flex;
  flex-direction: column;
  min-width: 12em;
  padding: 4px;
  background: var(--surface);
  border: 1px solid var(--rule);
  border-radius: 8px;
  box-shadow: 0 6px 18px rgb(0 0 0 / 10%);
}

.more-menu > * {
  font: inherit;
  font-size: 0.8rem;
  text-align: left;
  white-space: nowrap;
  padding: 6px 10px;
  border: 0;
  border-radius: 6px;
  background: none;
  color: var(--ink);
  text-decoration: none;
  cursor: pointer;
}

.more-menu > hr {
  margin: 4px 6px;
  padding: 0;
  border: 0;
  border-top: 1px solid var(--rule);
  cursor: default;
}

.more-menu > .check {
  display: flex;
  align-items: center;
  gap: 6px;
}

.more-menu > .check input {
  margin: 0;
  accent-color: var(--felt);
}

.more-menu > *:hover {
  background: color-mix(in srgb, var(--felt) 10%, transparent);
}




.num {
  font-size: 1.5rem;
  font-weight: bold;
  line-height: 1.1;
}

.sub {
  font-size: 0.75rem;
}

.hand {
  padding: 2px;
}

.hand-n {
  grid-column: 2;
  grid-row: 1;
  align-self: end;
  justify-self: center;
}

.hand-e {
  grid-column: 3;
  grid-row: 2;
  justify-self: start;
}

.hand-s {
  grid-column: 2;
  grid-row: 3;
  align-self: start;
  justify-self: center;
}

.hand-w {
  grid-column: 1;
  grid-row: 2;
  justify-self: end;
}
</style>
