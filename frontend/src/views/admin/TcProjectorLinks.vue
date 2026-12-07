<template>
  <span class="projector-links">
    projektor:
    <router-link :to="{ name: `${prefix}-tv-sitting`, params }" target="_blank">rozpis</router-link>
    <template v-if="results">
      · <router-link :to="{ name: `${prefix}-tv-round`, params }" target="_blank">výsledky kola</router-link>
    </template>
  </span>
</template>

<script setup lang="ts">
/** Links to the projector screens of a TC export: only here, players never see them. */
withDefaults(defineProps<{ prefix: string; params: Record<string, string>; results?: boolean }>(), { results: true });
</script>

<style scoped>
.projector-links {
  white-space: nowrap;
}
</style>
