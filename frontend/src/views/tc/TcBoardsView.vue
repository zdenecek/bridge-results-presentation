<template>
  <main-layout>
    <template #hero>
      <tc-hero :source="source" :state="state" active="boards" :followed="followed" :event="event" />
    </template>

    <template #default>
      <div v-if="source && event" class="results-page tc">
        <nav v-if="groups.length > 1" class="pills round-pills" :aria-label="$t('tc.boardsOfRound')">
          <router-link v-for="g in groups" :key="g.round" :to="roundLink(g)"
                       :class="{ active: g === group, upcoming: !isRoundPlayed(event, g.round) }"
                       :title="isRoundPlayed(event, g.round) ? undefined : $t('tc.roundNotPlayed')">
            {{ $t('common.round', { n: g.round }) }}
          </router-link>
        </nav>
        <p v-if="!event.boards.length" class="card empty">{{ $t('tc.boardsAfterFirstRound') }}</p>
        <template v-else>
          <BoardStepper :key="group?.round" :boards="group?.boards ?? event.boards" :current="current" :to="boardLink"
                        :label="(b) => String(tcAsPlayed(event!, b))" />
          <p class="downloads">
            <tc-pbn-button :label="$t('tc.downloadPbn')" :busy="downloading" @download="downloadPbn" />
          </p>
        </template>
        <p v-if="boardsState === 'error'" class="card empty">{{ $t('tc.error') }}</p>
        <tc-board-result v-for="b in boards" :key="b.number" :board="b" :event="event" :source="source" :is-followed="isFollowed" :follow-row="(r) => seats.sat(r, followed)" :room="seats.room" :jack="jack" />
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
import { tcAsPlayed, tcBoardGroups } from '@/tc/format';
import { isRoundPlayed } from '@/tc/progress';
import { downloadTextFile } from '@/utils/download';
import { JackPbn } from '@/parse/JackPbnParser';
import { tcPbn } from '@/tc/jack';
import { useTcFollow, useTcPlayerSeats } from '@/tc/follow';
import { useTcSource } from '@/tc/useTcSource';
import { TcBoard } from '@/tc/types';

const route = useRoute();
const { source, tc, event, state } = useTcSource();
const { followed, isFollowed } = useTcFollow(source);
const seats = useTcPlayerSeats(tc, event);
const boards = ref<TcBoard[]>([]);
const boardsState = ref<'loading' | 'loaded' | 'error'>('loading');
const jack = ref<JackPbn | null>(null);
const downloading = ref(false);

watch(boards, (b) => seats.load(b.flatMap((x) => x.rows)));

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

/** The league plays 28 boards a round, numbered 1–28 each time: the boards go by round. */
const groups = computed(() => event.value ? tcBoardGroups(event.value) : []);
const group = computed(() => {
  const n = current.value;
  if (n === 'all') return groups.value.find((g) => g.round === Number(route.query.kolo)) ?? groups.value[0];
  return groups.value.find((g) => n !== undefined && g.boards.includes(n)) ?? groups.value[0];
});

watch(() => [tc.value, current.value, group.value?.round] as const, async ([loaded, board]) => {
  if (!loaded || !event.value || board === undefined) return;
  boardsState.value = 'loading';
  try {
    const numbers = board === 'all' ? (group.value?.boards ?? event.value.boards) : [board];
    boards.value = await Promise.all(numbers.map((n) => loaded.board(n)));
    boardsState.value = 'loaded';
    const roundText = groups.value.length > 1 && group.value ? `, ${t('common.round', { n: group.value.round })}` : '';
    document.title = `${board === 'all' ? t('stepper.allBoards') : t('common.boardN', { n: tcAsPlayed(event.value, board) })}${roundText} – ${source.value?.title}`;
  } catch (e) {
    console.error(e);
    boardsState.value = 'error';
  }
}, { immediate: true });

function boardLink(board: number | 'all') {
  const query = board === 'all' && groups.value.length > 1 ? { kolo: String(group.value?.round ?? 1) } : undefined;
  return { name: source.value!.routes.boards, params: { ...source.value!.params, board: String(board) }, query };
}

function roundLink(g: { round: number; boards: number[] }) {
  return { name: source.value!.routes.boards, params: { ...source.value!.params, board: String(g.boards[0]) } };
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
