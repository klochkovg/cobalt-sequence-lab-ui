import { afterEach, describe, expect, it, vi } from 'vitest';
import { flushPromises, mount, RouterLinkStub } from '@vue/test-utils';
import PipelinesList from '../PipelinesList.vue';
import PipelineDialog from '../PipelineDialog.vue';

function jsonResponse(status: number, body: unknown, statusText = '') {
  return {
    ok: status >= 200 && status < 300,
    status,
    statusText,
    json: () => Promise.resolve(body),
  };
}

// The `GET /api/pipelines` example from api_description.md, plus one by a user.
const PIPELINES = [
  {
    name: 'fold-rna-from-fasta',
    version: '0.1.0',
    description: 'Inspect, validate, normalize, then fold each sequence.',
    created_at: '2026-12-03T18:50:13Z',
    created_by: null,
  },
  {
    name: 'qc-report',
    version: '1.2.0',
    description: '',
    created_at: '2026-12-01T08:00:00Z',
    created_by: 'Ada',
  },
];

async function mountWith(response: unknown) {
  const fetchMock = vi.fn().mockResolvedValue(response);
  vi.stubGlobal('fetch', fetchMock);
  const wrapper = mount(PipelinesList, { global: { stubs: { RouterLink: RouterLinkStub } } });
  await flushPromises();
  return { wrapper, fetchMock };
}

const button = (wrapper: Awaited<ReturnType<typeof mountWith>>['wrapper'], text: string) =>
  wrapper.findAll('button').find((b) => b.text() === text)!;

describe('PipelinesList', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('loads GET /api/pipelines and shows one row per pipeline', async () => {
    const { wrapper, fetchMock } = await mountWith(jsonResponse(200, PIPELINES));

    expect(fetchMock).toHaveBeenCalledWith('/api/pipelines');
    const rows = wrapper.findAll('tbody tr');
    expect(rows.map((r) => r.findAll('td').map((td) => td.text()))).toEqual([
      [
        'fold-rna-from-fasta',
        '0.1.0',
        'Inspect, validate, normalize, then fold each sequence.',
        '2026-12-03 18:50:13',
        '—',
      ],
      ['qc-report', '1.2.0', '—', '2026-12-01 08:00:00', 'Ada'],
    ]);
  });

  it('links each name to the pipeline page', async () => {
    const { wrapper } = await mountWith(jsonResponse(200, PIPELINES));
    const links = wrapper.findAllComponents(RouterLinkStub);

    expect(links.map((l) => l.props('to'))).toEqual([
      '/pipelines/fold-rna-from-fasta/0.1.0',
      '/pipelines/qc-report/1.2.0',
    ]);
  });

  it('says when there are no pipelines', async () => {
    const { wrapper } = await mountWith(jsonResponse(200, []));
    expect(wrapper.find('.result__empty').text()).toBe('no pipelines registered');
    expect(wrapper.find('table').exists()).toBe(false);
  });

  it('shows the API error', async () => {
    const { wrapper } = await mountWith(
      jsonResponse(401, { detail: 'Invalid or missing API key' }, 'Unauthorized'),
    );
    expect(wrapper.find('.error').text()).toBe('Error: Invalid or missing API key');
  });

  it('reloads on refresh', async () => {
    const { wrapper, fetchMock } = await mountWith(jsonResponse(200, []));
    fetchMock.mockResolvedValue(jsonResponse(200, PIPELINES));

    await button(wrapper, 'refresh').trigger('click');
    await flushPromises();

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(wrapper.findAll('tbody tr')).toHaveLength(2);
  });

  it('opens the add dialog and reloads after a registration', async () => {
    const { wrapper, fetchMock } = await mountWith(jsonResponse(200, []));
    const dialog = wrapper.findComponent(PipelineDialog);
    expect(dialog.props('open')).toBe(false);

    await button(wrapper, 'add pipeline').trigger('click');
    expect(dialog.props('open')).toBe(true);

    fetchMock.mockResolvedValue(jsonResponse(200, PIPELINES));
    dialog.vm.$emit('registered', PIPELINES[0]);
    dialog.vm.$emit('close');
    await flushPromises();

    expect(dialog.props('open')).toBe(false);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(wrapper.findAll('tbody tr')).toHaveLength(2);
  });
});
