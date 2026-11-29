<template>
  <form @submit.prevent="submit">
    <div class="admin-head edit-head">
      <div>
        <h2>{{ title || 'Upravit turnaj' }}</h2>
        <div class="row-actions">
          <router-link :to="{ name: 'admin-tournament-show' }">zpět na skupinovky</router-link>
          <router-link v-if="slug" :to="{ name: 'tournament-results', params: { tournament: slug } }">zobrazit turnaj</router-link>
          <button type="button" class="link-button" @click="copyMatrikaToClipboard">kopírovat výsledky pro matriku</button>
        </div>
      </div>
    </div>

    <div class="admin-form edit-fields">
      <label>Název turnaje <input v-model="title" type="text" required size="40"></label>
      <label>Anglicky <input v-model="titleEn" type="text" size="36" :placeholder="suggestEnglish(title)"></label>
      <label>Adresa (slug) <input v-model="slug" type="text" required size="30"></label>
      <label>Navazuje na
        <select v-model="previous">
          <option value="">nic</option>
          <option v-for="t in otherTournaments" :key="t.slug" :value="t.slug">{{ t.name }}</option>
        </select>
      </label>
      <label class="check"><input v-model="rankByAverage" type="checkbox"> Pořadí podle průměru místo VP</label>
    </div>

    <tournament-data-editor :tournamentData="(initialData as TournamentData)" @change="updateData">
    </tournament-data-editor>

    <div class="save-bar">
      <span v-if="message" :class="isError ? 'error' : 'muted'">{{ message }}</span>
      <button class="button primary" type="submit" :disabled="saving">{{ saving ? 'Ukládám…' : 'Uložit změny' }}</button>
    </div>
  </form>
</template>

<script setup lang="ts">
import TournamentApi from '@/api/TournamentApi';
import { computed, onMounted, ref } from 'vue';
import { useRoute } from 'vue-router';

import TournamentDataEditor from '@/views/admin/TournamentDataEditor.vue';
import { Tournament, TournamentData } from '@/model/Tournament';
import { adminKey } from '@/utils/adminKey';
import { suggestEnglish } from '@/i18n/names';
import TournamentEntry from '@/model/TournamentEntry';

const title = ref("");
const titleEn = ref("");
const slug = ref("");
const rankByAverage = ref(false);
const previous = ref("");
const tournaments = ref<TournamentEntry[]>([]);
const otherTournaments = computed(() => tournaments.value.filter((t) => t.slug !== slug.value).reverse());
const initialData = ref({});
const dataToSend = ref({});
const saving = ref(false);
const message = ref('');
const isError = ref(false);

const route = useRoute();

function updateData(newData: any) {
  dataToSend.value = newData;
}

onMounted(() => {
  // Always fresh: editing a cached copy and saving it would undo a recent save.
  TournamentApi.getTournament(route.params['tournament'] as string, true).then((tournament) => {
    title.value = tournament.name;
    titleEn.value = (tournament.data as { titleEn?: string }).titleEn ?? "";
    slug.value = tournament.slug;
    rankByAverage.value = (tournament.data as TournamentData).settings?.rankByAverage ?? false;
    previous.value = (tournament.data as TournamentData).previous ?? "";
    initialData.value = tournament.data;
    dataToSend.value = tournament.data;
  }).catch((e) => {
    console.error(e);
    message.value = 'Turnaj se nepodařilo načíst';
    isError.value = true;
  });
  TournamentApi.getTournaments().then((list) => tournaments.value = list).catch((e) => console.error(e));
});

function submit() {
  const id = Number.parseInt(route.params['tournament'] as string);
  saving.value = true;
  const current = dataToSend.value as TournamentData;
  const settings = { ...current.settings, rankByAverage: rankByAverage.value || undefined };
  const data = {
    ...current,
    titleEn: titleEn.value.trim() || undefined,
    previous: previous.value || undefined,
    settings: Object.values(settings).some((v) => v !== undefined) ? settings : undefined,
  };
  TournamentApi.updateTournament(id, title.value, slug.value, data, adminKey.value).then(() => {
    message.value = 'Uloženo v ' + new Date().toLocaleTimeString('cs-CZ', { hour: '2-digit', minute: '2-digit' });
    isError.value = false;
  }).catch((e) => {
    console.error(e);
    message.value = 'Chyba při ukládání turnaje';
    isError.value = true;
  }).finally(() => {
    saving.value = false;
  });
}

function copyMatrikaToClipboard() {
  const tournament = new Tournament(dataToSend.value as TournamentData);
  const text = tournament.toMatrikaString();
  navigator.clipboard.writeText(text).then(() => {
    window.alert((tournament.isFinished ? '' : 'POZOR: turnaj není dohrán. ')
      + 'Výsledky jsou zkopírované, vložte je do matriky jako CSV (Ctrl+V).');
  }).catch((e) => {
    console.error(e);
    window.alert('Chyba při kopírování matriky');
  });
}
</script>

<style scoped>
form {
  display: block;
}

.edit-fields {
  margin-bottom: 16px;
}

.edit-fields label.check {
  flex-direction: row;
  align-items: center;
  gap: 6px;
  padding-bottom: 6px;
}

.save-bar {
  position: sticky;
  bottom: 0;
  display: flex;
  justify-content: flex-end;
  align-items: center;
  gap: 16px;
  padding: 10px 0;
  margin-top: 20px;
  background: white;
  border-top: 1px solid #d8dee4;
}
</style>
