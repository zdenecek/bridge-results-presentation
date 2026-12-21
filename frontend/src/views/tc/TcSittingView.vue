<template>
  <main-layout>
    <template #hero>
      <tc-hero :source="source" :state="state" :followed="followed" :event="event" />
    </template>

    <template #default>
      <div v-if="source && event" class="results-page tc">
        <p v-if="sittingState === 'loaded' && !sitting" class="card empty">{{ $t('tc.noSitting') }}</p>
        <template v-else-if="sitting">
          <nav class="pills" :aria-label="$t('tc.sitting')">
            <router-link v-for="r in sitting.rounds" :key="r.round" :to="sittingLink(r.round)"
                         :class="{ active: r.round === current?.round, upcoming: !isRoundPlayed(event, r.round) }">
              {{ r.round }}
            </router-link>
          </nav>

          <section v-if="current" class="card table-card">
            <h3>{{ $t('tc.sittingOf', { n: current.round }) }}<span v-if="start" class="muted"> · {{ $t('tc.roundStart', { time: tcTime(start) }) }}</span></h3>
            <tc-sitting-table :round="current" :teams="event.kind === 'teams'" :is-followed="isFollowed" />
          </section>
        </template>
      </div>
    </template>
  </main-layout>
</template>

<script setup lang="ts">
import MainLayout from '@/layouts/MainLayout.vue';
import TcHero from '@/components/tc/TcHero.vue';
import TcSittingTable from '@/components/tc/TcSittingTable.vue';
import { computed, watch } from 'vue';
import { useRoute } from 'vue-router';
import { t } from '@/i18n';
import { useTcSource } from '@/tc/useTcSource';
import { useTcSitting } from '@/tc/useTcSitting';
import { useTcFollow } from '@/tc/follow';
import { isRoundPlayed, tcNextSitting } from '@/tc/progress';
import { tcStartToday, tcTime } from '@/tc/format';

const route = useRoute();
const { source, tc, event, state } = useTcSource();
const { sitting, state: sittingState } = useTcSitting(tc, event);
const { followed, isFollowed } = useTcFollow(source);

/** The asked round, else the one to come next, else the last. */
const current = computed(() => {
  const rounds = sitting.value?.rounds ?? [];
  const asked = Number(route.params.kolo);
  return rounds.find((r) => r.round === asked)
    ?? (event.value ? tcNextSitting(event.value, sitting.value) : undefined)
    ?? rounds[rounds.length - 1];
});

watch(current, (r) => {
  if (r && source.value) document.title = `${t('tc.sittingOf', { n: r.round })} – ${source.value.title}`;
}, { immediate: true });

const start = computed(() => event.value?.startTimes.sitting ? tcStartToday(current.value?.start ?? null) : null);

function sittingLink(round: number) {
  return { name: source.value!.routes.sitting, params: { ...source.value!.params, kolo: String(round) } };
}
</script>

<style scoped>
.tc {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.muted {
  color: var(--ink-muted);
  font-weight: 500;
}

.empty {
  color: var(--ink-muted);
}
</style>
