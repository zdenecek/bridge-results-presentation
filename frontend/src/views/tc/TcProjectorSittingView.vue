<template>
  <tc-projector :title="title" :subtitle="subtitle" :rows="rows" :live="live" :message="message">
    <template #default="{ rows: chunk }">
      <table>
        <thead>
          <tr>
            <th class="num">{{ $t('common.table') }}</th>
            <th>{{ teams ? $t('tc.host') : 'NS' }}</th>
            <th>{{ teams ? $t('tc.guest') : 'EW' }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="r in chunk" :key="r.key">
            <td class="num strong">{{ r.table }}</td>
            <td v-for="(side, i) in r.sides" :key="i">
              <span v-if="side.sitOut" class="muted">{{ $t('tc.bye') }}</span>
              <template v-else><span class="muted no">{{ side.number }}</span> {{ side.name }}</template>
            </td>
          </tr>
        </tbody>
      </table>
    </template>
  </tc-projector>
</template>

<script setup lang="ts">
import { computed, watch } from 'vue';
import TcProjector from '@/components/tc/TcProjector.vue';
import { t } from '@/i18n';
import { useTcSource } from '@/tc/useTcSource';
import { useTcSitting } from '@/tc/useTcSitting';
import { tcRoundToSit, useProjectorRound } from '@/tc/projector';
import { tcStartToday, tcTime } from '@/tc/format';
import { TcParticipant } from '@/tc/types';

const { source, tc, event, state } = useTcSource({ poll: true });
const { sitting, state: sittingState } = useTcSitting(tc, event);

const fallback = computed(() => event.value ? tcRoundToSit(event.value, sitting.value) : undefined);
const round = useProjectorRound(fallback, computed(() => sitting.value?.rounds.map((r) => r.round) ?? []));
const current = computed(() => sitting.value?.rounds.find((r) => r.round === round.value));

const teams = computed(() => event.value?.kind === 'teams');
const live = computed(() => !!event.value?.rounds.some((r) => r.round === round.value && r.live));
const title = computed(() => source.value?.title ?? '');
const subtitle = computed(() => {
  if (!current.value) return '';
  const head = t('tc.sittingOf', { n: current.value.round });
  const start = event.value?.startTimes.projector ? tcStartToday(current.value.start) : null;
  return start ? `${head} · ${t('tc.roundStart', { time: tcTime(start) })}` : head;
});

const message = computed(() => {
  if (state.value === 'error') return t('tc.error');
  if (state.value === 'loading' || sittingState.value === 'loading') return t('tc.loading');
  if (!sitting.value) return t('tc.noSitting');
  return current.value ? undefined : t('tc.noSitting');
});

const unknown = (n: number): TcParticipant => ({ number: n, name: '', people: [] });
/** Tables in order, then the byes, each bye under the team or pair that sits out. */
const rows = computed(() => (current.value?.tables ?? [])
  .map((tb) => {
    const ns = tb.ns[0] ?? unknown(0);
    const ew = tb.ew[0] ?? unknown(0);
    const bye = ns.sitOut || ew.sitOut;
    return { key: tb.table, table: bye ? '' : tb.table, sides: [ns, ew], bye };
  })
  .sort((a, b) => Number(a.bye) - Number(b.bye)));

watch([source, current], () => {
  if (source.value) document.title = `${subtitle.value || t('tc.sitting')} – ${source.value.title}`;
}, { immediate: true });
</script>

<style scoped>
.no {
  font-size: 0.8em;
}
</style>
