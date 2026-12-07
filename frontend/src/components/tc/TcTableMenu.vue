<template>
  <div v-if="!empty" ref="root" class="more">
    <button type="button" class="more-btn" :aria-expanded="open" :aria-label="$t('tc.tableOptions')" :title="$t('tc.tableOptions')"
            @click="open = !open">⋯</button>
    <div v-if="open" class="more-menu" role="menu">
      <label v-if="phone" class="check" role="menuitemcheckbox" :aria-checked="settings.compactPairs">
        <input v-model="settings.compactPairs" type="checkbox"> {{ $t('tc.compactPairs') }}
      </label>
      <label v-if="frequency" class="check" role="menuitemcheckbox" :aria-checked="settings.showFrequency">
        <input v-model="settings.showFrequency" type="checkbox"> {{ $t('tc.showFrequency') }}
      </label>
      <template v-if="robots">
      <label class="check" role="menuitemcheckbox" :aria-checked="settings[show]">
        <input v-model="settings[show]" type="checkbox"> {{ $t('tc.showRobots') }}
      </label>
      <label class="check" :class="{ disabled: !settings[show] }" role="menuitemcheckbox" :aria-checked="settings.robotsTogether">
        <input v-model="settings.robotsTogether" type="checkbox" :disabled="!settings[show]"> {{ $t('tc.robotsTogether') }}
      </label>
      </template>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { settings } from '@/settings';

/** Which setting shows Jack's tables here: boards and round results have their own. */
const props = withDefaults(defineProps<{ show?: 'showRobots' | 'showRobotMatches'; robots?: boolean; frequency?: boolean }>(),
  { show: 'showRobots', robots: true, frequency: false });

const open = ref(false);
/** Pairs stack only on a phone, so the choice is offered only there. */
const phone = ref(false);
const phoneQuery = window.matchMedia('(max-width: 640px)');
const onPhone = () => { phone.value = phoneQuery.matches; };
onPhone();
const empty = computed(() => !phone.value && !props.frequency && !props.robots);
const root = ref<HTMLElement | null>(null);

const close = (e: Event) => {
  if (e instanceof KeyboardEvent ? e.key === 'Escape' : !root.value?.contains(e.target as Node)) open.value = false;
};
onMounted(() => {
  phoneQuery.addEventListener('change', onPhone);
  document.addEventListener('click', close);
  document.addEventListener('keydown', close);
});
onBeforeUnmount(() => {
  phoneQuery.removeEventListener('change', onPhone);
  document.removeEventListener('click', close);
  document.removeEventListener('keydown', close);
});
</script>

<style scoped>
.more {
  position: relative;
  display: flex;
  justify-content: flex-end;
}

.more-btn {
  min-width: 32px;
  min-height: 28px;
  padding: 0 8px;
  border: 1px solid transparent;
  border-radius: 8px;
  background: none;
  color: var(--ink-muted);
  font: inherit;
  font-size: 1.1rem;
  line-height: 1;
  cursor: pointer;
}

.more-btn:hover,
.more-btn[aria-expanded="true"] {
  border-color: var(--rule);
  color: var(--ink);
}

.more-menu {
  position: absolute;
  right: 0;
  top: calc(100% + 4px);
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

.more-menu > .check {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 10px;
  border-radius: 6px;
  font-size: 0.8rem;
  white-space: nowrap;
  cursor: pointer;
}

.more-menu > .check.disabled {
  color: var(--faint);
  cursor: default;
}

.more-menu > .check:hover {
  background: color-mix(in srgb, var(--felt) 10%, transparent);
}
</style>
