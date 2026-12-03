<script setup lang="ts">
/**
 * Modal dialog to register a pipeline: `POST /api/pipelines` with the YAML definition, chosen
 * from a file or typed in. The name and version come from the definition's `pipeline:` header.
 */
import { nextTick, onBeforeUnmount, ref, useId, watch } from 'vue';
import { postJson } from '../api';
import type { RegisteredPipeline } from '../pipelines';

const props = defineProps<{ open: boolean }>();
const emit = defineEmits<{ close: []; registered: [pipeline: RegisteredPipeline] }>();

const titleId = useId();
const text = ref('');
const error = ref<string | null>(null);
const sending = ref(false);
const textarea = ref<HTMLTextAreaElement | null>(null);
/** A click closes the dialog only when the press also started on the backdrop. */
let pressedBackdrop = false;

/** Any press inside the dialog: remember whether it was on the backdrop itself. */
function onPress(event: MouseEvent): void {
  pressedBackdrop = event.target === event.currentTarget;
}

/** A click whose press and release were both on the backdrop (not a text selection drag). */
function onBackdropClick(): void {
  if (pressedBackdrop) close();
  pressedBackdrop = false;
}

function close(): void {
  if (!sending.value) emit('close');
}

function onKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape') close();
}

watch(
  () => props.open,
  async (open) => {
    if (open) {
      error.value = null;
      window.addEventListener('keydown', onKeydown);
      await nextTick();
      textarea.value?.focus();
    } else {
      window.removeEventListener('keydown', onKeydown);
    }
  },
  { immediate: true },
);

onBeforeUnmount(() => window.removeEventListener('keydown', onKeydown));

async function onFile(event: Event): Promise<void> {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  if (!file) return;
  try {
    text.value = await file.text();
    error.value = null;
  } catch (err) {
    error.value = `cannot read ${file.name}: ${err instanceof Error ? err.message : String(err)}`;
  }
  // Choosing the same file again (after editing it on disk) fires `change` again.
  input.value = '';
}

async function submit(): Promise<void> {
  if (text.value.trim() === '' || sending.value) return;
  sending.value = true;
  error.value = null;
  try {
    const pipeline = await postJson<RegisteredPipeline>('/pipelines', { pipeline: text.value });
    text.value = '';
    emit('registered', pipeline);
    emit('close');
  } catch (err) {
    error.value = err instanceof Error ? err.message : String(err);
  } finally {
    sending.value = false;
  }
}
</script>

<template>
  <div v-if="open" class="dialog__backdrop" @mousedown="onPress" @click.self="onBackdropClick">
    <div class="dialog" role="dialog" aria-modal="true" :aria-labelledby="titleId">
      <h2 :id="titleId" class="dialog__title">add pipeline</h2>
      <p class="dialog__lede">
        A YAML definition (schema version 1). Its name and version come from the
        <code>pipeline:</code> header; a registered version never changes.
      </p>

      <form @submit.prevent="submit">
        <label>
          file
          <input type="file" accept=".yaml,.yml,text/yaml" :disabled="sending" @change="onFile" />
        </label>
        <label>
          definition
          <textarea
            ref="textarea"
            v-model="text"
            class="dialog__definition"
            spellcheck="false"
            :disabled="sending"
            placeholder="schema_version: 1&#10;pipeline:&#10;  name: my-pipeline&#10;  version: 0.1.0&#10;tasks:&#10;  …"
          ></textarea>
        </label>

        <div v-if="error" class="dialog__error" role="alert">
          <p class="error">Error: {{ error }}</p>
          <p v-if="error.includes('already exists')" class="dialog__hint">
            That version is registered and can't change: bump <code>pipeline.version</code>.
          </p>
        </div>

        <div class="dialog__actions">
          <button type="submit" class="btn btn--primary" :disabled="text.trim() === '' || sending">
            {{ sending ? 'registering…' : 'register' }}
          </button>
          <button type="button" class="btn" :disabled="sending" @click="close">cancel</button>
        </div>
      </form>
    </div>
  </div>
</template>

<style scoped lang="scss" src="./form.scss"></style>
<style scoped lang="scss">
.dialog__backdrop {
  position: fixed;
  inset: 0;
  z-index: 100;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
  background: rgba(23, 20, 15, 0.45);
}

.dialog {
  width: min(760px, 100%);
  max-height: calc(100vh - 48px);
  overflow: auto;
  padding: 24px 28px;
  border: 1px solid var(--line);
  border-radius: var(--radius);
  background: var(--bg);
  box-shadow: 0 12px 40px rgba(23, 20, 15, 0.25);
}

.dialog__title {
  margin: 0 0 8px;
  font-family: var(--font-mono);
  font-size: 14px;
  font-weight: 600;
  letter-spacing: 0.12em;
  color: var(--ink);
}

.dialog__lede,
.dialog__hint {
  margin: 0 0 18px;
  font-size: 14px;
  color: var(--muted);
}

.dialog__hint {
  margin: 6px 0 0;
  font-family: var(--font-mono);
  font-size: 13px;
}

.dialog__error .error {
  margin: 0;
}

.dialog__definition {
  min-height: 280px;
  font-size: 13px;
  white-space: pre;
  tab-size: 2;
}

.dialog__actions {
  display: flex;
  gap: 12px;
}
</style>
