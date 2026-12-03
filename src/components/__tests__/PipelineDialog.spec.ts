import { afterEach, describe, expect, it, vi } from 'vitest';
import { flushPromises, mount } from '@vue/test-utils';
import PipelineDialog from '../PipelineDialog.vue';

function jsonResponse(status: number, body: unknown, statusText = '') {
  return {
    ok: status >= 200 && status < 300,
    status,
    statusText,
    json: () => Promise.resolve(body),
  };
}

const YAML =
  'schema_version: 1\npipeline:\n  name: fold-rna-from-fasta\n  version: 0.1.0\ntasks:\n  a: {type: x}\n';

const CREATED = {
  name: 'fold-rna-from-fasta',
  version: '0.1.0',
  description: '',
  created_at: '2026-12-03T18:50:13Z',
  created_by: null,
};

function mountOpen(response?: unknown) {
  const fetchMock = vi.fn().mockResolvedValue(response);
  vi.stubGlobal('fetch', fetchMock);
  const wrapper = mount(PipelineDialog, { props: { open: true }, attachTo: document.body });
  return { wrapper, fetchMock };
}

describe('PipelineDialog', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    document.body.innerHTML = '';
  });

  it('renders nothing while closed', () => {
    const wrapper = mount(PipelineDialog, { props: { open: false } });
    expect(wrapper.find('[role="dialog"]').exists()).toBe(false);
  });

  it('is a labelled modal dialog with the definition focused', async () => {
    const { wrapper } = mountOpen();
    await flushPromises();
    const dialog = wrapper.get('[role="dialog"]');

    expect(dialog.attributes('aria-modal')).toBe('true');
    expect(wrapper.get(`#${dialog.attributes('aria-labelledby')}`).text()).toBe('add pipeline');
    expect(document.activeElement).toBe(wrapper.get('textarea').element);
    wrapper.unmount();
  });

  it('keeps register disabled until there is a definition', async () => {
    const { wrapper } = mountOpen();
    const register = wrapper.get('button[type="submit"]');

    expect(register.attributes('disabled')).toBeDefined();
    await wrapper.get('textarea').setValue('  \n');
    expect(register.attributes('disabled')).toBeDefined();
    await wrapper.get('textarea').setValue(YAML);
    expect(register.attributes('disabled')).toBeUndefined();
    wrapper.unmount();
  });

  it('posts the definition as JSON, then emits registered and close', async () => {
    const { wrapper, fetchMock } = mountOpen(jsonResponse(201, CREATED));
    await wrapper.get('textarea').setValue(YAML);
    await wrapper.get('form').trigger('submit');
    await flushPromises();

    expect(fetchMock).toHaveBeenCalledWith('/api/pipelines', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pipeline: YAML }),
    });
    expect(wrapper.emitted('registered')).toEqual([[CREATED]]);
    expect(wrapper.emitted('close')).toHaveLength(1);
    expect((wrapper.get('textarea').element as HTMLTextAreaElement).value).toBe('');
    wrapper.unmount();
  });

  it('shows a 409 with a hint to bump the version, keeping the text', async () => {
    const { wrapper } = mountOpen(
      jsonResponse(409, { detail: 'pipeline already exists: fold-rna-from-fasta 0.1.0' }),
    );
    await wrapper.get('textarea').setValue(YAML);
    await wrapper.get('form').trigger('submit');
    await flushPromises();

    expect(wrapper.get('.error').text()).toBe(
      'Error: pipeline already exists: fold-rna-from-fasta 0.1.0',
    );
    expect(wrapper.get('.dialog__hint').text()).toContain('bump pipeline.version');
    expect((wrapper.get('textarea').element as HTMLTextAreaElement).value).toBe(YAML);
    expect(wrapper.emitted('registered')).toBeUndefined();
    expect(wrapper.emitted('close')).toBeUndefined();
    wrapper.unmount();
  });

  it('shows string and list 422 details', async () => {
    const { wrapper, fetchMock } = mountOpen(
      jsonResponse(422, { detail: 'tasks.a.inputs.f: unresolved reference ${inputs.nope}' }),
    );
    await wrapper.get('textarea').setValue(YAML);
    await wrapper.get('form').trigger('submit');
    await flushPromises();
    expect(wrapper.get('.error').text()).toBe(
      'Error: tasks.a.inputs.f: unresolved reference ${inputs.nope}',
    );
    expect(wrapper.find('.dialog__hint').exists()).toBe(false);

    fetchMock.mockResolvedValue(
      jsonResponse(422, {
        detail: [{ type: 'missing', loc: ['body', 'pipeline'], msg: 'Field required' }],
      }),
    );
    await wrapper.get('form').trigger('submit');
    await flushPromises();
    expect(wrapper.get('.error').text()).toBe('Error: pipeline: Field required');
    wrapper.unmount();
  });

  it('reads a chosen file into the definition', async () => {
    const { wrapper } = mountOpen();
    const input = wrapper.get('input[type="file"]');
    const file = new File([YAML], 'fold.yaml', { type: 'text/yaml' });
    Object.defineProperty(input.element, 'files', { value: [file], configurable: true });
    await input.trigger('change');
    await flushPromises();

    expect((wrapper.get('textarea').element as HTMLTextAreaElement).value).toBe(YAML);
    wrapper.unmount();
  });

  it('closes on cancel and on Escape', async () => {
    const { wrapper } = mountOpen();
    await wrapper.get('button[type="button"]').trigger('click');
    expect(wrapper.emitted('close')).toHaveLength(1);

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(wrapper.emitted('close')).toHaveLength(2);

    await wrapper.setProps({ open: false });
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(wrapper.emitted('close')).toHaveLength(2);
    wrapper.unmount();
  });

  it('closes on a backdrop click, not on a click inside', async () => {
    const { wrapper } = mountOpen();
    const backdrop = wrapper.get('.dialog__backdrop');

    await wrapper.get('[role="dialog"]').trigger('mousedown');
    await backdrop.trigger('click');
    expect(wrapper.emitted('close')).toBeUndefined();

    await backdrop.trigger('mousedown');
    await backdrop.trigger('click');
    expect(wrapper.emitted('close')).toHaveLength(1);
    wrapper.unmount();
  });
});
