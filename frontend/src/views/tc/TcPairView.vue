<template>
  <main-layout>
    <template #hero>
      <tc-hero :source="source" :state="state" active="pair" :followed="followed" :event="event"
               :title="history?.participant.name ?? $t('tc.tabPair')" :status="status" />
    </template>

    <template #default>
      <div v-if="source && event" class="results-page tc">
        <div class="picker card">
          <label>
            <span>{{ $t(event.kind === 'teams' ? 'tc.pickTeam' : 'tc.pickPair') }}</span>
            <select :value="pair ?? ''" @change="pick">
              <option value="" disabled>–</option>
              <option v-for="p in pairs" :key="p.number" :value="p.number">{{ p.number }}. {{ p.name }}</option>
            </select>
          </label>
          <tc-pbn-button v-if="history && event.kind !== 'teams'" class="pbn" :label="$t('tc.downloadPairPbn')" @download="downloadPbn" />
          <follow-button v-if="pair !== undefined" quiet :active="followed === pair" :label="$t(event.kind === 'teams' ? 'tc.followTeam' : 'settings.followPair')"
                         :active-label="$t(event.kind === 'teams' ? 'tc.followingTeam' : 'settings.followingPair')" @toggle="toggle(pair)" />
        </div>

        <template v-if="pair === undefined">
          <p class="card help">{{ $t('tc.pickPairHelp') }}</p>
          <ul class="card pair-list" :class="{ rosters: event.kind === 'teams' }">
            <li v-for="p in pairs" :key="p.number" :class="{ followed: isFollowed(p) }">
              <span class="muted">{{ p.number }}</span>
              <div>
                <router-link :to="pairLink(p.number)">{{ p.name }}</router-link>
                <p v-if="event.kind === 'teams' && p.people.length" class="roster muted">{{ p.people.map((x) => x.name).join(', ') }}</p>
              </div>
            </li>
          </ul>
        </template>

        <p v-else-if="historyState === 'error'" class="card help">{{ $t('tc.error') }}</p>

        <template v-else-if="history">
          <ul v-if="history.participant.people.length" class="card players">
            <li v-for="p in history.participant.people" :key="p.name">
              <span>{{ p.name }}</span>
              <span v-if="p.club" class="muted">{{ p.club }}</span>
              <a v-if="p.cbsId" class="muted" :href="`https://www.matrikacbs.cz/Detail-hrace.aspx?id=${p.cbsId}`"
                 target="_blank" rel="noopener">{{ $t('tc.cbs', { n: p.cbsId }) }}</a>
              <follow-button v-if="p.cbsId" small quiet :active="settings.followPlayer === String(p.cbsId)"
                             :label="$t('settings.followPlayer')" :active-label="$t('settings.followingPlayer')"
                             @toggle="settings.followPlayer = settings.followPlayer === String(p.cbsId) ? '' : String(p.cbsId)" />
            </li>
          </ul>

          <section v-if="history.adjustments.length" class="card table-card">
            <h3>{{ $t('tc.adjustments') }}</h3>
            <div class="table-scroll">
              <table class="table">
                <thead>
                  <tr>
                    <th class="num">{{ $t('common.roundCol') }}</th>
                    <th class="num">{{ $t('tc.adjustment') }}</th>
                    <th>{{ $t('tournament.reason') }}</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="(a, i) in history.adjustments" :key="i">
                    <td class="num">{{ a.round }}</td>
                    <td class="num strong">{{ formatTcAdjustmentValue(event, a.value) }}</td>
                    <td>{{ a.description }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          <tc-team-rounds v-if="event.kind === 'teams'" :history="history" :source="source" :progress="progress" :event="event" />
          <tc-pair-round v-for="round in history.rounds" v-else :key="`${round.session}-${round.round}`"
                         :round="round" :event="event" :source="source" :is-followed="isFollowed"
                         :after="progress.get(round.round)" :load-board="(n) => tc!.board(n)" />
        </template>
      </div>
    </template>
  </main-layout>
</template>

<script setup lang="ts">
import MainLayout from '@/layouts/MainLayout.vue';
import TcHero from '@/components/tc/TcHero.vue';
import TcPairRound from '@/components/tc/TcPairRound.vue';
import TcTeamRounds from '@/components/tc/TcTeamRounds.vue';
import FollowButton from '@/components/partial/FollowButton.vue';
import TcPbnButton from '@/components/tc/TcPbnButton.vue';
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { t } from '@/i18n';
import { settings } from '@/settings';
import { useTcSource } from '@/tc/useTcSource';
import { useTcFollow } from '@/tc/follow';
import { formatTcAdjustmentValue, formatTcScore } from '@/tc/format';
import { tcPbn } from '@/tc/jack';
import { downloadTextFile } from '@/utils/download';
import { TcHistory, TcParticipant } from '@/tc/types';
import { loadHistories, standingsByRound, TcStandingAfter } from '@/tc/progress';

const route = useRoute();
const router = useRouter();
const { source, tc, event, state } = useTcSource();
const { followed, isFollowed, toggle } = useTcFollow(source);
const history = ref<TcHistory>();
const historyState = ref<'loading' | 'loaded' | 'error'>('loading');
const pairs = ref<TcParticipant[]>([]);
const everyone = ref<TcHistory[]>([]);

const pair = computed(() => route.params.pair ? Number(route.params.pair) : undefined);

watch(tc, async (loaded) => {
  if (!loaded) return;
  const standings = await loaded.standings().catch(() => []);
  pairs.value = standings.map((s) => s.participant).filter((p) => !p.sitOut).sort((a, b) => a.number - b.number);
  if (event.value) everyone.value = await loadHistories(loaded, event.value);
}, { immediate: true });

/** The pair's place after each round, once every pair's history is in. */
const progress = computed(() => {
  const map = new Map<number, TcStandingAfter>();
  if (!event.value || pair.value === undefined || !everyone.value.length) return map;
  for (const a of standingsByRound(everyone.value, event.value).get(pair.value) ?? []) map.set(a.round, a);
  return map;
});

// The tab without a pair opens the followed one.
watch(() => [source.value, pair.value] as const, ([s, p]) => {
  if (s && p === undefined && followed.value !== undefined) {
    router.replace({ name: s.routes.pair, params: { ...s.params, pair: String(followed.value) } });
  }
}, { immediate: true });

watch(() => [tc.value, pair.value] as const, async ([loaded, p]) => {
  history.value = undefined;
  if (!loaded || p === undefined) return;
  historyState.value = 'loading';
  try {
    history.value = await loaded.history(p);
    historyState.value = 'loaded';
    document.title = `${history.value.participant.name} – ${source.value?.title}`;
  } catch (e) {
    console.error(e);
    historyState.value = 'error';
  }
}, { immediate: true });

const status = computed(() => {
  if (!history.value || !event.value || !source.value) return undefined;
  return t('tc.pairStatus', {
    round: source.value.subtitle,
    place: history.value.place,
    score: formatTcScore(event.value, history.value.score),
  });
});

/** Only the boards this pair played, in the order of play. */
async function downloadPbn() {
  if (!tc.value || !event.value || !history.value) return;
  const numbers = [...new Set(history.value.rounds.flatMap((r) => r.boards.map((b) => b.board)))];
  const boards = await Promise.all(numbers.map((n) => tc.value!.board(n)));
  const file = tcPbn(event.value, boards, ` - ${history.value.participant.name}`);
  downloadTextFile(file.name, file.text, 'application/x-pbn;charset=utf-8');
}

function pick(e: Event) {
  const value = (e.target as HTMLSelectElement).value;
  if (value) router.push(pairLink(Number(value)));
}

function pairLink(p: number) {
  return { name: source.value!.routes.pair, params: { ...source.value!.params, pair: String(p) } };
}
</script>

<style scoped>
.tc {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.picker {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px 16px;
}

.picker label {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 10px;
  font-weight: 600;
}

.picker select {
  max-width: 100%;
  min-height: 38px;
  padding: 0 10px;
  border: 1px solid var(--control-border);
  border-radius: 8px;
  background: var(--surface);
  color: var(--ink);
  font: inherit;
  font-size: 1rem;
}

.pbn {
  margin-left: auto;
}

.help {
  margin: 0;
  color: var(--ink-muted);
}

.muted {
  color: var(--ink-muted);
}

.pair-list,
.players {
  list-style: none;
  margin: 0;
  display: grid;
  gap: 6px 16px;
}

.pair-list {
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
}

.pair-list li {
  display: flex;
  gap: 8px;
  padding: 2px 4px;
  border-radius: 4px;
}

/* Teams with everyone on their roster under the name. */
.pair-list.rosters {
  grid-template-columns: repeat(auto-fill, minmax(330px, 1fr));
  gap: 12px 16px;
}

.pair-list.rosters a {
  font-weight: 600;
}

.roster {
  margin: 2px 0 0;
  font-size: 0.9em;
  line-height: 1.4;
}

.pair-list li.followed {
  background: var(--followed);
}

/* Players side by side, a team's six or seven fit in two or three lines. */
.players {
  grid-template-columns: repeat(auto-fill, minmax(330px, 1fr));
  gap: 2px 20px;
  font-size: 0.875rem;
}

.players li {
  display: flex;
  flex-wrap: nowrap;
  align-items: baseline;
  gap: 0 8px;
  white-space: nowrap;
}
</style>
