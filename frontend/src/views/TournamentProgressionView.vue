<template>
  <section v-if="progression" class="progression-page">
    <i18n-t keypath="tournament.progressionNext" tag="h2" class="page-title">
      <template #name>
        <router-link :to="{ name: 'tournament-results', params: { tournament: progression.nextSlug } }">{{ progression.nextName }}</router-link>
      </template>
    </i18n-t>
    <p class="page-lead">{{ $t('tournament.progressionLead') }}</p>
    <GroupProgression :prev="progression.prev" :next="progression.next"
                      :prevName="progression.prevName" :nextName="progression.nextName" :nextSlug="progression.nextSlug" />
  </section>
  <p v-else-if="noNext" class="page-lead">{{ $t('tournament.progressionNone') }}</p>
</template>

<script setup lang="ts">
import { Tournament } from '@/model/Tournament';
import TournamentEntry from '@/model/TournamentEntry';
import { Ref, computed, inject, ref, watch } from 'vue';
import TournamentApi from '@/api/TournamentApi';
import GroupProgression from '@/components/GroupProgression.vue';
import { language } from '@/i18n';
import { localName } from '@/i18n/names';

const tournament = inject('tournament') as Ref<Tournament | undefined>;
const cycle = inject('cycle', ref({})) as Ref<{ slug?: string; next?: TournamentEntry }>;
const title = inject('tournamentName', ref('')) as Ref<string>;

const loaded = ref<{ slug: string; tournament: Tournament; titleEn?: string }>();

watch(() => cycle.value.next?.slug, (slug) => {
  if (!slug || loaded.value?.slug === slug) return;
  TournamentApi.getTournament(slug).then((entry) => {
    loaded.value = { slug, tournament: new Tournament(entry.data), titleEn: entry.data?.titleEn };
  }).catch((err) => console.error(err));
}, { immediate: true });

/** The cycle list has arrived and names no successor. */
const noNext = computed(() => cycle.value.slug !== undefined && 'next' in cycle.value && !cycle.value.next);

const progression = computed(() => {
  const current = tournament.value;
  const next = cycle.value.next;
  if (!current || !next || loaded.value?.slug !== next.slug) return undefined;
  return {
    prev: current,
    next: loaded.value.tournament,
    prevName: localName(language.value, title.value, current.titleEn),
    nextName: localName(language.value, next.name, loaded.value.titleEn),
    nextSlug: next.slug,
  };
});
</script>

<style scoped>
.progression-page .page-lead {
  max-width: 640px;
  margin-left: auto;
  margin-right: auto;
}
</style>
