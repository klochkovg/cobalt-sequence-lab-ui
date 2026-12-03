<script setup lang="ts">
import PipelinesList from '../components/PipelinesList.vue';
</script>

<template>
  <header class="character">
    <p class="eyebrow">// cobalt sequence lab</p>
    <h1 class="character__title">Pipelines<span class="cursor"></span></h1>
    <p class="character__lede">
      Pipeline definitions registered on the server, by name and version. Add one from a YAML file;
      open one to read its definition.
    </p>
  </header>

  <section class="section">
    <PipelinesList />
  </section>
</template>
