<template>
  <div class="admin-page">
    <section class="admin-card">
      <h3>Televize a projektor</h3>
      <p class="muted">
        Obrazovky na promítání v klubu. Odkazy jsou jen tady, hráči je na webu nevidí. Otevřou se v nové kartě:
        dvojklik zapne celou obrazovku, šipky ← → přepínají kola a obrazovka se sama obnovuje.
      </p>
      <label class="check"><input v-model="all" type="checkbox"> ukázat i dohrané soutěže</label>
    </section>

    <p v-if="state === 'loading'" class="muted">Načítám…</p>
    <p v-else-if="state === 'error'" class="error">Výsledky sezóny se nepodařilo načíst.</p>
    <p v-else-if="!groups.length" class="muted">Žádná probíhající soutěž s exportem z Tournament Calculatoru.</p>

    <section v-for="g in groups" :key="g.key" class="admin-card">
      <h3>{{ g.title }} <span v-if="g.running" class="badge">probíhá</span></h3>
      <table class="table">
        <tbody>
          <tr v-for="item in g.items" :key="item.key">
            <td class="nowrap">{{ item.label }}</td>
            <td>
              <tc-projector-links v-if="item.kind === 'tc'" :prefix="item.prefix" :params="item.params" :results="item.results" />
              <router-link v-else :to="item.to" target="_blank">nasazení na televizi</router-link>
            </td>
          </tr>
        </tbody>
      </table>
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { RouteLocationRaw } from 'vue-router';
import ResultsApi, { currentSeason, ResultsPage, ResultsSection } from '@/api/ResultsApi';
import { formatDate } from '@/i18n';
import { isTcExportUrl } from '@/tc/useTcSource';
import TcProjectorLinks from '@/views/admin/TcProjectorLinks.vue';

type Item =
  | { kind: 'tc'; key: string; label: string; prefix: string; params: Record<string, string>; results: boolean }
  | { kind: 'seatings'; key: string; label: string; to: RouteLocationRaw };

const season = currentSeason();
const page = ref<ResultsPage>();
const state = ref<'loading' | 'loaded' | 'error'>('loading');
const all = ref(false);

ResultsApi.getPage(season)
  .then((p) => { page.value = p; state.value = 'loaded'; })
  .catch((e) => { console.error(e); state.value = 'error'; });

/** Every competition of this season with a screen to show: the newest events first. */
const groups = computed(() => {
  const out: { key: string; title: string; running: boolean; items: Item[] }[] = [];
  const walk = (sections: ResultsSection[], path: string[]) => {
    for (const s of sections) {
      const title = [...path, s.title].join(' › ');
      const items = itemsOf(s);
      if (items.length && (all.value || s.state === 'running')) out.push({ key: String(s.id), title, running: s.state === 'running', items });
      walk(s.children, [...path, s.title]);
    }
  };
  walk(page.value?.sections ?? [], []);
  return out;
});

function itemsOf(s: ResultsSection): Item[] {
  const items: Item[] = [];
  if (s.tournament) {
    items.push({ kind: 'seatings', key: `t${s.tournament.id}`, label: s.tournament.name, to: { name: 'tv-seatings', params: { tournament: s.tournament.slug } } });
  }
  const p = s.prebor;
  for (const r of [p?.liveRound, p?.lastRound]) {
    if (!p || !r?.url || items.some((i) => i.key === `p${r.number}`)) continue;
    items.push({
      kind: 'tc', key: `p${r.number}`, prefix: 'tc-prebor', results: true,
      label: `${r.number}. kolo${r.date ? `, ${formatDate(r.date)}` : ''}${r === p.liveRound ? ' (probíhá)' : ''}`,
      params: { slug: p.slug, round: String(r.number) },
    });
  }
  const events = [...(s.events ?? [])]
    .filter((e) => isTcExportUrl(e.url))
    .sort((a, b) => Number(!!b.ongoing) - Number(!!a.ongoing) || (b.date ?? '').localeCompare(a.date ?? ''));
  for (const e of events) {
    items.push({
      kind: 'tc', key: `e${e.id}`, prefix: 'tc-event', results: s.kind !== 'bavlnka',
      label: [e.date ? formatDate(e.date) : '', e.title ?? ''].filter(Boolean).join(' · ') || s.title,
      params: { season, event: String(e.id) },
    });
  }
  return items;
}
</script>

<style scoped>
.admin-page {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.muted {
  color: var(--ink-muted);
}

.nowrap {
  white-space: nowrap;
}

.badge {
  margin-left: 6px;
  padding: 1px 8px;
  border-radius: 999px;
  background: color-mix(in srgb, var(--felt) 18%, transparent);
  font-size: 0.75rem;
  font-weight: 600;
}

.check {
  display: inline-flex;
  gap: 8px;
  align-items: center;
}
</style>
