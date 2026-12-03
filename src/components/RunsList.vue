<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { formatTime, getJson } from '../api';
import { STATUSES, runPath, type RunSummary } from '../runs';
import { pipelinePath, type RegisteredPipeline } from '../pipelines';
import PipelineDialog from './PipelineDialog.vue';

const runs = ref<RunSummary[] | null>(null);
const error = ref<string | null>(null);
const loading = ref(false);
const adding = ref(false);
/** The pipeline last registered from this page, for the confirmation line. */
const registered = ref<RegisteredPipeline | null>(null);

/** Non-zero task counts, e.g. `1 succeeded · 2 pending`. */
function taskCounts(counts: RunSummary['tasks']): string {
  const parts = STATUSES.filter((s) => (counts[s] ?? 0) > 0).map((s) => `${counts[s]} ${s}`);
  return parts.length > 0 ? parts.join(' · ') : 'no tasks';
}

async function load(): Promise<void> {
  loading.value = true;
  error.value = null;
  try {
    runs.value = await getJson<RunSummary[]>('/runs');
  } catch (err) {
    runs.value = null;
    error.value = err instanceof Error ? err.message : String(err);
  } finally {
    loading.value = false;
  }
}

onMounted(load);
</script>

<template>
  <div>
    <div class="toolbar">
      <button type="button" class="btn" :disabled="loading" @click="load">
        {{ loading ? 'loading…' : 'refresh' }}
      </button>
      <button type="button" class="btn" @click="adding = true">add pipeline</button>
    </div>

    <!-- Runs don't refer to registered pipelines yet, so registering one doesn't reload the runs. -->
    <PipelineDialog :open="adding" @close="adding = false" @registered="registered = $event" />

    <p v-if="registered" class="notice" role="status">
      registered {{ registered.name }} {{ registered.version }} ·
      <RouterLink :to="pipelinePath(registered.name, registered.version)" class="link--underline"
        >view</RouterLink
      >
    </p>

    <p v-if="error" class="error">Error: {{ error }}</p>

    <div v-if="runs !== null" class="result">
      <p v-if="runs.length === 0" class="result__empty">no runs yet</p>
      <div v-else class="result__scroll">
        <table class="stats records runs">
          <thead>
            <tr>
              <th scope="col">run id</th>
              <th scope="col">pipeline</th>
              <th scope="col">status</th>
              <th scope="col">created</th>
              <th scope="col">started</th>
              <th scope="col">finished</th>
              <th scope="col">tasks</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="run in runs" :key="run.run_id">
              <td class="runs__id">
                <RouterLink :to="runPath(run.run_id)" class="link--underline">{{
                  run.run_id
                }}</RouterLink>
              </td>
              <td>{{ run.pipeline.name }} {{ run.pipeline.version }}</td>
              <td class="runs__status">
                <span class="status" :class="`status--${run.status}`">{{ run.status }}</span>
              </td>
              <td class="stats__num runs__time">{{ formatTime(run.created_at) }}</td>
              <td class="stats__num runs__time">{{ formatTime(run.started_at) }}</td>
              <td class="stats__num runs__time">{{ formatTime(run.finished_at) }}</td>
              <td>{{ taskCounts(run.tasks) }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss" src="./form.scss"></style>
