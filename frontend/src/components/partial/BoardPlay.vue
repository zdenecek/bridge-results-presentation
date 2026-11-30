<template>
  <bridge-play ref="el" class="play" :lang="language" @close="$emit('close')" />
</template>

<script setup lang="ts">
import { onMounted, ref, watch } from 'vue';
import { type DdTable, type Seat, type Vul, SEATS, STRAINS, contractFromMinimax, handsFromPbn } from 'bridge-play';
import { type BridgePlayElement, defineBridgePlay } from 'bridge-play/element';
import { Board } from '@/model/Board';
import { ddsWorker } from '@/utils/ddAnalysis';
import { language } from '@/i18n';

defineBridgePlay();

const props = defineProps<{ board: Board; number: number }>();
defineEmits<{ (e: 'close'): void }>();
const el = ref<BridgePlayElement>();

/** `Board.ability` holds the tricks of N, E, S and W, each in NT, S, H, D and C. */
function ddTable(ability: number[] | undefined): DdTable | null {
  if (ability?.length !== 20) return null;
  return Object.fromEntries(SEATS.map((seat, i) =>
    [seat, Object.fromEntries(STRAINS.map((strain, j) => [strain, ability[i * 5 + j]]))])) as DdTable;
}

function load() {
  const player = el.value;
  if (!player) return;
  const { board } = props;
  player.solver = ddsWorker();
  player.table = ddTable(board.ability);
  player.deal = { hands: handsFromPbn(`N:${board.deal.join(' ')}`), dealer: board.dealer as Seat, vul: board.vul as Vul, board: props.number };
  player.play = { contract: contractFromMinimax(board.minimax) ?? { strain: 'NT', declarer: 'S' }, played: [] };
}

onMounted(load);
watch(() => [props.board, props.number], load);
</script>

<style scoped>
.play {
  font-size: 1.15em;
  --bp-accent: var(--felt);
  --bp-ink: var(--ink);
  --bp-muted: var(--ink-muted);
  --bp-rule: var(--rule);
  --bp-field: var(--surface);
  --bp-spade: var(--suit-spade);
  --bp-heart: var(--suit-heart);
  --bp-diamond: var(--suit-diamond);
  --bp-club: var(--suit-club);
  --bp-error: var(--danger);
}
</style>
