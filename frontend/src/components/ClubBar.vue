<template>
  <div class="club-bar" :class="{ hidden }">
    <a href="https://www.bkpraha.cz/" class="club-home" tabindex="-1" aria-hidden="true">
      <img src="@/assets/logo.png" alt="" class="club-logo">
      <span class="club-name">{{ $t('club.name') }}</span>
    </a>
    <div class="club-actions">
      <settings-dialog />
      <a href="https://www.bkpraha.cz/" class="club-back">
        <svg viewBox="0 0 16 16" aria-hidden="true">
          <path d="M10 3 5 8l5 5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
        </svg>
        {{ $t('club.back') }}
      </a>
    </div>
  </div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue';
import SettingsDialog from './SettingsDialog.vue';

/** Like the header of bkpraha.cz, but out of the way while reading down and back as soon as you scroll up. */
const hidden = ref(false);
let lastY = 0;
let ticking = false;

function onScroll() {
  if (ticking) return;
  ticking = true;
  requestAnimationFrame(() => {
    const y = window.scrollY;
    if (Math.abs(y - lastY) > 4) {
      hidden.value = y > lastY && y > 80;
      lastY = y;
    }
    ticking = false;
  });
}

onMounted(() => window.addEventListener('scroll', onScroll, { passive: true }));
onBeforeUnmount(() => window.removeEventListener('scroll', onScroll));
</script>

<style scoped>
.club-bar {
  position: sticky;
  top: 0;
  z-index: 100;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  height: 64px;
  padding: 0 24px;
  background: var(--club-bar);
  border-bottom: 1px solid var(--club-bar-line);
  transition: transform 0.25s ease;
}

.club-bar.hidden {
  transform: translateY(-100%);
}

.club-home {
  display: inline-flex;
  align-items: center;
  gap: 14px;
  min-width: 0;
  color: var(--ink);
  text-decoration: none;
}

.club-logo {
  height: 46px;
  width: auto;
}

.club-name {
  font-family: 'Roboto Flex', Roboto, Arial, sans-serif;
  font-size: 1.625rem;
  font-weight: 400;
  letter-spacing: -0.03em;
  text-transform: uppercase;
  white-space: nowrap;
}

.club-actions {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-shrink: 0;
}

/* Spelled out for everyone: where the button goes and that it goes back. */
.club-back {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
  padding: 7px 14px 7px 10px;
  border: 1px solid var(--control-border);
  border-radius: 999px;
  background: var(--surface);
  color: var(--felt);
  font-family: 'Lexend', Verdana, sans-serif;
  font-size: 0.9375rem;
  font-weight: 600;
  text-decoration: none;
}

.club-back:hover {
  background: var(--surface-tint);
  border-color: var(--felt);
  color: var(--felt-deep);
}

.club-back:focus-visible {
  outline: 3px solid var(--felt-deep);
  outline-offset: 3px;
}

.club-back svg {
  width: 18px;
  height: 18px;
}

@media (max-width: 720px) {
  .club-bar {
    height: 58px;
    padding: 0 12px;
  }

  .club-logo {
    height: 40px;
  }

  /* On a phone the logo names the club and the buttons get the room. */
  .club-name {
    display: none;
  }

  .club-actions {
    gap: 8px;
  }

  .club-back {
    padding: 6px 12px 6px 8px;
    font-size: 0.875rem;
  }
}

@media (prefers-reduced-motion: reduce) {
  .club-bar {
    transition: none;
  }
}

@media print {
  .club-bar {
    display: none;
  }
}
</style>
