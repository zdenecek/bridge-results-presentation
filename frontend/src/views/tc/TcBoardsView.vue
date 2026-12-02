<template>
  <main-layout>
    <template #hero>
      <tc-hero :source="source" :state="state" active="boards" :followed="followed" :round-results="event?.hasRoundResults" />
    </template>

    <template #default>
      <div v-if="source && event" class="results-page tc">
        <BoardStepper :boards="event.boards" :current="current" :to="boardLink" />
        <p class="downloads">
          <tc-pbn-button :label="$t('tc.downloadPbn')" :busy="downloading" @download="downloadPbn" />
        </p>
        <p v-if="boardsState === 'error'" class="card empty">{{ $t('tc.error') }}</p>
        <tc-board-result v-for="b in boards" :key="b.number" :board="b" :event="event" :source="source" :is-followed="isFollowed" :jack="jack" />
      </div>
    </template>
  </main-layout>
</template>

<script setup lang="ts">
import MainLayout from '@/layouts/MainLayout.vue';
import TcHero from '@/components/tc/TcHero.vue';
import TcBoardResult from '@/components/tc/TcBoardResult.vue';
import BoardStepper from '@/components/BoardStepper.vue';
import TcPbnButton from '@/components/tc/TcPbnButton.vue';
import { computed, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { t } from '@/i18n';
import { downloadTextFile } from '@/utils/download';
import { JackPbn } from '@/parse/JackPbnParser';
import { tcPbn } from '@/tc/jack';
import { useTcFollow } from '@/tc/follow';
import { useTcSource } from '@/tc/useTcSource';
import { TcBoard } from '@/tc/types';

const route = useRoute();
const { source, tc, event, state } = useTcSource();
const { followed, isFollowed } = useTcFollow(source);
const boards = ref<TcBoard[]>([]);
const boardsState = ref<'loading' | 'loaded' | 'error'>('loading');
const jack = ref<JackPbn | null>(null);
const downloading = ref(false);

watch(tc, async (loaded) => {
  jack.value = loaded ? await loaded.jack() : null;
}, { immediate: true });

async function downloadPbn() {
  if (!tc.value || !event.value) return;
  downloading.value = true;
  try {
    const all = await Promise.all(event.value.boards.map((n) => tc.value!.board(n)));
    const file = tcPbn(event.value, all);
    downloadTextFile(file.name, file.text, 'application/x-pbn;charset=utf-8');
  } finally {
    downloading.value = false;
  }
}

const current = computed<number | 'all' | undefined>(() => {
  const param = route.params.board;
  if (param === 'all') return 'all';
  const n = Number(param);
  return Number.isInteger(n) && n > 0 ? n : event.value?.boards[0];
});

watch(() => [tc.value, current.value] as const, async ([loaded, board]) => {
  if (!loaded || !event.value || board === undefined) return;
  boardsState.value = 'loading';
  try {
    const numbers = board === 'all' ? event.value.boards : [board];
    boards.value = await Promise.all(numbers.map((n) => loaded.board(n)));
    boardsState.value = 'loaded';
    document.title = `${board === 'all' ? t('stepper.allBoards') : t('common.boardN', { n: board })} – ${source.value?.title}`;
  } catch (e) {
    console.error(e);
    boardsState.value = 'error';
  }
}, { immediate: true });

function boardLink(board: number | 'all') {
  return { name: source.value!.routes.boards, params: { ...source.value!.params, board: String(board) } };
}
</script>

<style scoped>
.tc {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.downloads {
  margin: -8px 0 0;
  text-align: right;
  font-size: 0.875rem;
}


.empty {
  margin: 0;
  color: var(--ink-muted);
}
</style>
