<template>
  <div class="table-scroll">
    <table class="table" :class="{ compact: settings.compactPairs }">
      <thead>
        <tr>
          <sort-th :sort="sort" col="table">{{ $t('common.table') }}</sort-th>
          <sort-th :sort="sort" col="ns" class="stacked">{{ teams ? $t('tc.tabTeams') : $t('common.pairs') }}</sort-th>
          <sort-th :sort="sort" col="ns" class="wide-only">{{ sideLabel(0) }}</sort-th>
          <sort-th :sort="sort" col="ew" class="wide-only">{{ sideLabel(1) }}</sort-th>
          <sort-th :sort="sort" col="imps" class="num stacked">{{ $t('tc.imps') }}</sort-th>
          <sort-th :sort="sort" col="imps" class="num wide-only">{{ $t('tc.imps') }}</sort-th>
          <sort-th :sort="sort" col="vpNs" class="num stacked">{{ $t('tc.vp') }}</sort-th>
          <sort-th :sort="sort" col="vpNs" class="num wide-only">{{ $t('tc.vp') }} {{ sideLabel(0) }}</sort-th>
          <sort-th :sort="sort" col="vpEw" class="num wide-only">{{ $t('tc.vp') }} {{ sideLabel(1) }}</sort-th>
          <th v-if="hasAdjustments" class="num">{{ $t('tc.adjustment') }}</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="m in sort.sorted.value" :key="m.table"
            :class="{ followed: isFollowed(m.ns) || isFollowed(m.ew ?? undefined), robot: isRobot?.(m) }">
          <td class="muted">{{ m.table }}</td>
          <td class="col-name stacked">
            <span v-for="(side, i) in [m.ns, m.ew]" :key="i" class="line" :class="{ 'followed-name': isFollowed(side ?? undefined) }">
              <span class="side">{{ sideShort(i) }}</span>
              <span v-if="!side || side.sitOut" class="muted">{{ $t('tc.bye') }}</span>
              <span v-else-if="isRobot?.(m)">{{ robotName(m, i ? 'ew' : 'ns') }}</span>
              <router-link v-else :to="pairLink(side.number)">{{ tcSurnames(side).join(' – ') }}</router-link>
            </span>
          </td>
          <td v-for="(side, i) in [m.ns, m.ew]" :key="i" class="col-name wide-only"
              :class="{ 'followed-name': isFollowed(side ?? undefined) }">
            <span v-if="!side || side.sitOut" class="muted">{{ $t('tc.bye') }}</span>
            <span v-else-if="isRobot?.(m)">{{ robotName(m, i ? 'ew' : 'ns') }}</span>
            <router-link v-else :to="pairLink(side.number)" :title="side.name">{{ tcInitialsName(side) }}</router-link>
          </td>
          <td class="num stacked vp-pair">
            <router-link v-if="linkable(m)" :to="matchLink(m)" class="match-link">
              <span>{{ m.impsNs }}</span><span>{{ m.impsEw }}</span>
            </router-link>
          </td>
          <td class="num wide-only">
            <router-link v-if="linkable(m)" :to="matchLink(m)" :title="$t('tc.showMatch')">{{ m.impsNs }} : {{ m.impsEw }}</router-link>
            <span v-if="played(m) && m.segments.length > 1" class="parts">
              <span v-for="g in m.segments" :key="g.segment" :class="{ live: g.live }">
                <span v-if="g.live" class="live-dot" :title="$t('tc.liveBoards', { n: g.boardsCounted })"></span>{{ g.started ? `${g.impsNs}:${g.impsEw}` : '–' }}
              </span>
            </span>
          </td>
          <td class="num stacked vp-pair">
            <component :is="linkable(m) ? 'router-link' : 'span'" :to="linkable(m) ? matchLink(m) : undefined" class="match-link">
              <span>{{ m.ns.sitOut ? '' : vp(m.resultNs) }}</span>
              <span>{{ !m.ew || m.ew.sitOut ? '' : vp(m.resultEw) }}</span>
            </component>
          </td>
          <td class="num wide-only score">
            <template v-if="!m.ns.sitOut">
              <router-link v-if="linkable(m)" :to="matchLink(m)" class="plain">{{ vp(m.resultNs) }}</router-link>
              <template v-else>{{ vp(m.resultNs) }}</template><tc-bar :value="m.resultNs" :max="20" />
            </template>
          </td>
          <td class="num wide-only score">
            <template v-if="m.ew && !m.ew.sitOut">
              <router-link v-if="linkable(m)" :to="matchLink(m)" class="plain">{{ vp(m.resultEw) }}</router-link>
              <template v-else>{{ vp(m.resultEw) }}</template><tc-bar :value="m.resultEw" :max="20" />
            </template>
          </td>
          <td v-if="hasAdjustments" class="num">
            <span v-if="adjustments(m)" :class="{ explained: !!adjustmentsTitle(m) }" :title="adjustmentsTitle(m)"
                  :tabindex="adjustmentsTitle(m) ? 0 : undefined">{{ adjustments(m) }}</span>
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>

<script setup lang="ts">
import { settings } from '@/settings';
import { computed } from 'vue';
import SortTh from '@/components/tc/SortTh.vue';
import TcBar from '@/components/tc/TcBar.vue';
import { tcInitialsName, tcSurnames } from '@/tc/names';
import { formatNumber, t } from '@/i18n';
import { useSort } from '@/tc/useSort';
import { TcMatch, TcParticipant } from '@/tc/types';
import { TcSource } from '@/tc/useTcSource';
import { JackPbn } from '@/parse/JackPbnParser';
import { jackName, jackSystems } from '@/tc/jack';

const props = defineProps<{
  matches: TcMatch[];
  source: TcSource;
  isFollowed: (p: TcParticipant | undefined) => boolean;
  /** Matches of TC's robot pairs: shown as Jack, greyed and without links. */
  isRobot?: (m: TcMatch) => boolean;
  jack?: JackPbn | null;
  /** Teams play home and away rather than NS and EW. */
  teams?: boolean;
  /** First board of the round, to read Jack's systems at each robot table. */
  firstBoard?: number;
  /** The round, for links to each match's own page. */
  round?: number;
}>();

const sideLabel = (i: number) => props.teams ? t(i ? 'tc.guest' : 'tc.host') : i ? 'EW' : 'NS';
const sideShort = (i: number) => props.teams ? t(i ? 'tc.guestShort' : 'tc.hostShort') : i ? 'EW' : 'NS';

const played = (m: TcMatch) => !m.ns.sitOut && !!m.ew && !m.ew.sitOut;
/** Players' matches open on their own page; Jack's have no scorecards to fall back on. */
const linkable = (m: TcMatch) => played(m) && !!props.round && !props.isRobot?.(m);

function matchLink(m: TcMatch) {
  return { name: props.source.routes.match, params: { ...props.source.params, match: String(props.round), table: m.table } };
}

const vp = (value: number) => formatNumber(value, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const sort = useSort(() => props.matches, {
  table: (m) => -Number(/(\d+)$/.exec(m.table)?.[1] ?? 0),
  ns: (m) => props.isRobot?.(m) ? robotName(m, 'ns') : m.ns.name,
  ew: (m) => props.isRobot?.(m) ? robotName(m, 'ew') : m.ew?.name ?? '',
  imps: (m) => m.impsNs - m.impsEw,
  vpNs: (m) => m.resultNs,
  vpEw: (m) => m.resultEw,
});

function robotName(m: TcMatch, side: 'ns' | 'ew'): string {
  return jackName(jackSystems(props.jack, props.firstBoard, m.table)[side]);
}

const hasAdjustments = computed(() => props.matches.some((m) => m.adjustmentNs || m.adjustmentEw));
function adjustmentsTitle(m: TcMatch): string | undefined {
  const lines = [[m.ns, m.adjustmentsNs], [m.ew, m.adjustmentsEw]] as const;
  const text = lines.flatMap(([p, list]) => p && list.length
    ? [`${p.name}: ${list.map((a) => [`${a.value < 0 ? '−' : '+'}${vp(Math.abs(a.value))}`, a.description].filter(Boolean).join(', ')).join('; ')}`]
    : []);
  return text.length ? text.join('\n') : undefined;
}
const adjustments = (m: TcMatch) => m.adjustmentNs || m.adjustmentEw ? `${vp(m.adjustmentNs)} : ${vp(m.adjustmentEw)}` : '';

function pairLink(pair: number) {
  return { name: props.source.routes.pair, params: { ...props.source.params, pair: String(pair) } };
}
</script>

<style scoped>
.muted {
  color: var(--ink-muted);
}

.robot td {
  color: var(--ink-muted);
}

.stacked {
  display: none;
}

.wide-only.col-name {
  min-width: 0;
  white-space: nowrap;
}

.vp-pair span {
  display: block;
}

.stacked .line {
  display: flex;
  gap: 6px;
  align-items: baseline;
  white-space: nowrap;
}

.stacked .side {
  min-width: 1.6em;
  color: var(--faint);
  font-size: 0.6875rem;
  font-weight: 600;
}

/* On a phone NS and EW share one column, one line each, unless turned off in the table menu. */
@media (max-width: 640px) {
  .compact .stacked {
    display: table-cell;
  }

  .compact .wide-only {
    display: none;
  }
}

td.score {
  white-space: nowrap;
}

.parts {
  display: block;
  color: var(--ink-muted);
  font-size: 0.75rem;
}

.parts > span + span::before {
  content: " · ";
}

.live-dot {
  display: inline-block;
  width: 6px;
  height: 6px;
  margin-right: 3px;
  border-radius: 50%;
  background: #d93025;
  vertical-align: 1px;
}

.match-link {
  display: block;
  color: inherit;
  text-decoration: none;
}

.plain {
  color: inherit;
}
</style>
