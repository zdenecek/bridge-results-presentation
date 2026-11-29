<template>
  <main-layout>
    <template v-if="!isPrint" #hero>
      <div class="results-hero">
        <router-link :to="{ name: 'home' }" class="crumb">{{ $t('common.allResults') }}</router-link>
        <h1>{{ shownTitle }}</h1>
        <p v-if="status || cycle.previous || cycle.next" class="status">
          <span v-if="status">{{ status }}</span>
          <span v-if="cycle.previous" class="cycle">{{ $t('tournament.continuesFrom') }}
            <router-link :to="{ name: 'progression', params: { tournament: cycle.previous.slug } }">{{ cycleName(cycle.previous) }}</router-link></span>
          <span v-if="cycle.next" class="cycle">{{ $t('tournament.continuedIn') }}
            <router-link :to="{ name: 'tournament-results', params: { tournament: cycle.next.slug } }">{{ cycleName(cycle.next) }}</router-link></span>
        </p>
        <nav class="tabs" :aria-label="$t('tournament.sections')">
          <router-link v-for="tab in tabs" :key="tab.name" :to="{ name: tab.name }"
                       :class="{ active: tab.section === section }" :aria-current="tab.section === section ? 'page' : undefined">
            {{ $t(tab.label) }}
          </router-link>
        </nav>
      </div>
    </template>
    <template v-else #header>
      {{ shownTitle }}
    </template>

    <template #default>
      <div :class="{ 'results-page': !isPrint, presentation: !isPrint }">
        <registration-promo v-if="!isPrint" :tournament="String($route.params.tournament)" />
        <promo-popup v-if="!isPrint" :tournament="String($route.params.tournament)" />
        <router-view :key="$route.path" v-show="state === 'loaded'"></router-view>
        <p v-show="state === 'loading'" class="page-lead">{{ $t('tournament.loading') }}</p>
        <p v-show="state === 'error'" class="page-lead">{{ error }}</p>
      </div>
    </template>

    <template #footer>
      <div v-if="isPrint && tournament?.td" class="flex flex-column legible">
        <div>
          Vedoucí turnaje: {{ tournament.td.name }}
        </div>
        <div v-if="tournament.td.email">
          Email: <a :href="'mailto:' + tournament.td.email">{{ tournament.td.email }}</a>
        </div>
      </div>
      <div v-else-if="!isPrint" class="page-foot">
        <p v-if="tournament?.td" class="td">
          <span>{{ $t('footer.td') }} <strong>{{ tournament.td.name }}</strong></span>
          <a v-if="tournament.td.email" :href="'mailto:' + tournament.td.email">{{ tournament.td.email }}</a>
          <a v-if="tournament.td.phone" :href="'tel:' + tournament.td.phone">{{ tournament.td.phone }}</a>
          <a v-if="tournament.td.website" :href="tournament.td.website" target="_blank">{{ $t('footer.web') }}</a>
        </p>
        <p class="links">
          <router-link :to="{ name: 'home' }">{{ $t('footer.allResults') }}</router-link>
          <a href="https://www.czechbridge.cz/" target="_blank">{{ $t('footer.federation') }}</a>
        </p>
      </div>
    </template>
  </main-layout>
</template>

<script setup lang="ts">
import { computed, provide, ref, watch } from 'vue';
import TournamentApi from '@/api/TournamentApi';
import { Tournament } from '@/model/Tournament';
import { useRoute } from 'vue-router';
import MainLayout from '@/layouts/MainLayout.vue';
import RegistrationPromo from '@/components/RegistrationPromo.vue';
import PromoPopup from '@/components/PromoPopup.vue';
import { formatDate, language, t as tr } from '@/i18n';
import { localName } from '@/i18n/names';
import TournamentEntry from '@/model/TournamentEntry';

const route = useRoute();
let title = ref('');

let state = ref('loading');
let error = ref('');

let tournament = ref(undefined as Tournament | undefined)
provide('tournament', tournament);
provide('tournamentName', title);

/** The cycle this one continues and the one that continues it. */
const cycle = ref<{ slug?: string; previous?: TournamentEntry; next?: TournamentEntry }>({});
provide('cycle', cycle);

/** The other cycle's name without the words it shares with this one: "Podzim 2026" next to "Skupinová A Zima 2026". */
const cycleName = (entry: TournamentEntry) => {
  const own = shownTitle.value.split(' ');
  const words = localName(language.value, entry.name).split(' ');
  let i = 0;
  while (i < words.length - 1 && words[i] === own[i]) i++;
  return words.slice(i).join(' ');
};

function loadCycle(slug: string, previous?: string) {
  if (cycle.value.slug === slug) return;
  cycle.value = { slug };
  TournamentApi.getTournaments().then((list) => {
    if (cycle.value.slug !== slug) return;
    cycle.value = {
      slug,
      previous: previous ? list.find((e) => e.slug === previous) : undefined,
      next: list.find((e) => e.previous === slug),
    };
  }).catch((err) => console.error(err));
}

const isPrint = computed(() => route.name === 'print-results');

const shownTitle = computed(() => title.value
  ? localName(language.value, title.value, tournament.value?.titleEn)
  : tr('tournament.defaultTitle'));
watch(shownTitle, (value) => document.title = value);

/** Which tab a page belongs to: a pair's results sit under the totals, boards and postponed matches under the rounds. */
const SECTIONS: Record<string, string> = {
  'tournament-results': 'results',
  'pair-results': 'results',
  'rounds-results': 'rounds',
  'round-results': 'rounds',
  'round-board-results': 'rounds',
  'round-pair-results': 'rounds',
  'postponed-session': 'rounds',
  'postponed-session-pair': 'rounds',
  seatings: 'seatings',
  crosstables: 'crosstables',
  progression: 'progression',
};
const section = computed(() => SECTIONS[String(route.name)] ?? 'results');

const tabs = computed(() => [
  { name: 'tournament-results', section: 'results', label: 'tournament.tabResults' },
  { name: 'rounds-results', section: 'rounds', label: 'tournament.tabRounds' },
  ...(tournament.value?.isFinished ? [] : [{ name: 'seatings', section: 'seatings', label: 'tournament.tabSeatings' }]),
  { name: 'crosstables', section: 'crosstables', label: 'tournament.tabCrosstables' },
  ...(cycle.value.next && tournament.value?.isFinished ? [{ name: 'progression', section: 'progression', label: 'tournament.tabProgression' }] : []),
]);

const status = computed(() => {
  const t = tournament.value;
  if (!t) return '';
  if (t.isFinished) return tr('tournament.finished', { n: t.totalRounds });
  const next = t.getRound(t.standing + 1)?.date;
  const when = formatDate(next);
  if (t.standing === 0) return when ? tr('tournament.firstRound', { date: when }) : '';
  return tr('tournament.afterRound', { n: t.standing, total: t.totalRounds }) + (when ? tr('tournament.nextRound', { n: t.standing + 1, date: when }) : '');
});

watch(route, () => {
  loadTournament();
});
loadTournament();

function loadTournament() {
  TournamentApi.getTournament(route.params['tournament'] as string).then((data) => {
    state.value = 'loaded';
    tournament.value = new Tournament(data.data);
    title.value = data.name;
    loadCycle(data.slug, tournament.value.previous);
  }).catch((err) => {
    console.debug('Error loading tournament');
    console.error(err);
    state.value = 'error';

    if (err.response?.status === 404)
      error.value = tr('tournament.notFound');
    else
      error.value = tr('tournament.loadError');
  });
}
</script>

<style>
.legible {
  background: linear-gradient(rgba(0, 0, 0, 0.7), rgba(0, 0, 0, 0.7));
  padding: 1em;
  gap: 4px;
}

.legible:hover {
  background-color: black;
}

.page-foot {
  width: 100%;
  max-width: 1140px;
  padding: 10px 4px;
  color: rgba(255, 255, 255, 0.8);
  font-family: 'Lexend', Verdana, sans-serif;
  font-size: 0.9375rem;
  text-align: left;
}

.page-foot p {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 18px;
  margin: 0 0 8px;
}

.page-foot strong {
  color: white;
  font-weight: 600;
}

.page-foot a {
  color: white;
  text-decoration: underline;
  text-decoration-color: rgba(255, 255, 255, 0.45);
  text-underline-offset: 3px;
}

.page-foot a:hover {
  text-decoration-color: white;
}
</style>
