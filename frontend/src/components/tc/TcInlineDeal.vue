<template>
  <div class="inline-deal">
    <p v-if="state === 'loading'" class="muted">{{ $t('tc.loading') }}</p>
    <BoardPartial v-else-if="deal?.board" :board="deal.board" :number="asPlayed" />
    <p v-else class="muted">{{ $t(live ? 'tc.dealAfterRound' : 'tournament.boardUnavailable') }}</p>
    <router-link :to="link" class="more">{{ $t('tc.boardAllTables') }}</router-link>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref, shallowRef } from 'vue';
import { RouteLocationRaw } from 'vue-router';
import BoardPartial from '@/components/partial/BoardPartial.vue';
import { TcBoard } from '@/tc/types';

/** A board's deal opened under its row in a match. */
const props = defineProps<{
  board: number;
  asPlayed: number;
  loadBoard: (board: number) => Promise<TcBoard>;
  live?: boolean;
  link: RouteLocationRaw;
}>();

const deal = shallowRef<TcBoard | null>(null);
const state = ref<'loading' | 'loaded'>('loading');

onMounted(() => {
  props.loadBoard(props.board)
    .then((b) => { deal.value = b; })
    .catch(() => { deal.value = null; })
    .finally(() => { state.value = 'loaded'; });
});
</script>

<style scoped>
.inline-deal {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
}

.muted {
  margin: 0;
  color: var(--ink-muted);
}

.more {
  font-size: 0.875rem;
}
</style>
