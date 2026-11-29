<script setup lang="ts">
/** Personal settings page: shows the current user's profile (read-only) from `GET /api/me`. */
import { computed, onMounted, ref } from 'vue';
import { EMPTY, getJson, type Me } from '../api';

const me = ref<Me | null>(null);
const error = ref<string | null>(null);
const loading = ref(true);

onMounted(async () => {
  try {
    me.value = await getJson<Me>('/me');
  } catch (err) {
    error.value = err instanceof Error ? err.message : String(err);
  } finally {
    loading.value = false;
  }
});

type Row = { label: string; value: string; mailto?: boolean };

const rows = computed<Row[]>(() => {
  const user = me.value;
  if (user === null) return [];
  const result: Row[] = [
    { label: 'name', value: user.name || EMPTY },
    { label: 'email', value: user.email || EMPTY, mailto: Boolean(user.email) },
    { label: 'role', value: user.role?.name || EMPTY },
  ];
  if (user.description) result.push({ label: 'description', value: user.description });
  return result;
});
</script>

<template>
  <header class="character">
    <p class="eyebrow">// cobalt sequence lab</p>
    <h1 class="character__title">settings<span class="cursor"></span></h1>
    <p class="character__lede">Your profile. Personal settings are not available yet.</p>
  </header>

  <section class="section">
    <p v-if="error" class="error">Error: {{ error }}</p>
    <p v-else-if="loading" class="result__empty result">loading…</p>

    <div v-if="me !== null" class="result">
      <h2 class="result__label">profile</h2>
      <div class="result__scroll">
        <table class="stats overview">
          <tbody>
            <tr v-for="row in rows" :key="row.label">
              <th scope="row">{{ row.label }}</th>
              <td :class="{ stats__empty: row.value === EMPTY }">
                <a v-if="row.mailto" :href="`mailto:${row.value}`" class="link--underline">{{
                  row.value
                }}</a>
                <template v-else>{{ row.value }}</template>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </section>
</template>
