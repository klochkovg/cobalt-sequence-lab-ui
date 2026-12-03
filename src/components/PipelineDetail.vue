<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { EMPTY, formatTime, getJson } from '../api';
import { pipelinePath, type PipelineWithDefinition } from '../pipelines';

const props = defineProps<{ name: string; version: string }>();

const pipeline = ref<PipelineWithDefinition | null>(null);
const error = ref<string | null>(null);
const loading = ref(false);

/** Identifies the requested pipeline, to drop answers for one the page no longer shows. */
const current = () => pipelinePath(props.name, props.version);

async function load(): Promise<void> {
  const path = current();
  loading.value = true;
  error.value = null;
  try {
    const result = await getJson<PipelineWithDefinition>(path);
    if (path === current()) pipeline.value = result;
  } catch (err) {
    if (path !== current()) return;
    pipeline.value = null;
    error.value = err instanceof Error ? err.message : String(err);
  } finally {
    if (path === current()) loading.value = false;
  }
}

watch(current, load, { immediate: true });

const overviewRows = computed<{ label: string; value: string }[]>(() => {
  const p = pipeline.value;
  if (p === null) return [];
  return [
    { label: 'name', value: p.name },
    { label: 'version', value: p.version },
    { label: 'description', value: p.description || EMPTY },
    { label: 'registered', value: formatTime(p.created_at) },
    { label: 'by', value: p.created_by ?? EMPTY },
  ];
});
</script>

<template>
  <div>
    <RouterLink to="/pipelines" class="link--underline">← all pipelines</RouterLink>

    <p v-if="error" class="error">Error: {{ error }}</p>
    <p v-else-if="loading && pipeline === null" class="result__empty result">loading…</p>

    <div v-if="pipeline !== null" class="result">
      <h2 class="result__label">overview</h2>
      <div class="result__scroll">
        <table class="stats overview">
          <tbody>
            <tr v-for="row in overviewRows" :key="row.label">
              <th scope="row">{{ row.label }}</th>
              <td :class="{ stats__empty: row.value === EMPTY }">{{ row.value }}</td>
            </tr>
          </tbody>
        </table>
      </div>

      <h2 class="result__label">definition</h2>
      <pre class="output definition">{{ pipeline.definition }}</pre>
    </div>
  </div>
</template>

<style scoped lang="scss" src="./form.scss"></style>
