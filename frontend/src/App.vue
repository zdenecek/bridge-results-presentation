<template>
  <router-view />
</template>

<script setup lang="ts">
import { watchEffect } from 'vue';
import { useRoute } from 'vue-router';
import { applyTheme } from '@/theme';

const route = useRoute();
watchEffect(() => applyTheme(String(route.name ?? '')));
</script>

<style>
@import url('@/styles/theme.scss');
@import url('@/styles/base.scss');
@import url('@/styles/hacks.scss');
@import url('@/styles/flex.scss');
@import url('@/styles/results.scss');

#app {
  font-family: Avenir, Helvetica, Arial, sans-serif;
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
  text-align: center;
  color: var(--text);
}
</style>
