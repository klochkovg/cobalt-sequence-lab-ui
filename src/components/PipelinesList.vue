<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { EMPTY, formatTime, getJson } from '../api';
import { pipelinePath, type RegisteredPipeline } from '../pipelines';
import PipelineDialog from './PipelineDialog.vue';

const pipelines = ref<RegisteredPipeline[] | null>(null);
const error = ref<string | null>(null);
const loading = ref(false);
const adding = ref(false);

async function load(): Promise<void> {
  loading.value = true;
  error.value = null;
  try {
    pipelines.value = await getJson<RegisteredPipeline[]>('/pipelines');
  } catch (err) {
    pipelines.value = null;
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
      <button type="button" class="btn btn--primary" @click="adding = true">add pipeline</button>
      <button type="button" class="btn" :disabled="loading" @click="load">
        {{ loading ? 'loading…' : 'refresh' }}
      </button>
    </div>

    <PipelineDialog :open="adding" @close="adding = false" @registered="load" />

    <p v-if="error" class="error">Error: {{ error }}</p>

    <div v-if="pipelines !== null" class="result">
      <p v-if="pipelines.length === 0" class="result__empty">no pipelines registered</p>
      <div v-else class="result__scroll">
        <table class="stats records runs pipelines">
          <thead>
            <tr>
              <th scope="col">name</th>
              <th scope="col">version</th>
              <th scope="col">description</th>
              <th scope="col">registered</th>
              <th scope="col">by</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="p in pipelines" :key="`${p.name} ${p.version}`">
              <td class="pipelines__name">
                <RouterLink :to="pipelinePath(p.name, p.version)" class="link--underline">{{
                  p.name
                }}</RouterLink>
              </td>
              <td class="pipelines__version">{{ p.version }}</td>
              <td :class="{ stats__empty: !p.description }">{{ p.description || EMPTY }}</td>
              <td class="stats__num runs__time">{{ formatTime(p.created_at) }}</td>
              <td :class="{ stats__empty: p.created_by === null }">
                {{ p.created_by ?? EMPTY }}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss" src="./form.scss"></style>
