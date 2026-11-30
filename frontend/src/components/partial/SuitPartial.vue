<template>
  <span>
    <span class="suit" :class="['suit-' + suit.toLowerCase()]">{{ suitStr }}</span>
  </span>
</template>

<script setup lang="ts">
import { computed } from 'vue';

const props = defineProps({
  suit: {
    type: String,
    required: true,
  },
})


const suitStr = computed(() => {
  switch (props.suit) {
    case 'S': return '♠';
    case 'H': return '♥';
    case 'D': return '♦';
    case 'C': return '♣';
    case 'N': return 'NT';
    default: return props.suit;
  }
});

</script>

<style scoped>
.suit-c {
  color: var(--suit-club)
}

.suit-d {
  color: var(--suit-diamond)
}

.suit-h {
  color: var(--suit-heart)
}

.suit-s {
  color: var(--suit-spade)
}

.suit-n {
  font-weight: bold;
  font-size: 0.9em;
}
</style>