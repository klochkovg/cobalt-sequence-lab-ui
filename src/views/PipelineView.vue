<script setup lang="ts">
import PipelineDetail from '../components/PipelineDetail.vue';

defineProps<{ name: string; version: string }>();
</script>

<template>
  <header class="character">
    <p class="eyebrow">// cobalt sequence lab</p>
    <h1 class="character__title">Pipeline<span class="cursor"></span></h1>
    <p class="character__lede">One registered pipeline: its header and YAML definition.</p>
  </header>

  <section class="section">
    <PipelineDetail :name="name" :version="version" />
  </section>
</template>
