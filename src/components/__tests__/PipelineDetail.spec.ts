import { afterEach, describe, expect, it, vi } from 'vitest';
import { flushPromises, mount, RouterLinkStub } from '@vue/test-utils';
import PipelineDetail from '../PipelineDetail.vue';

function jsonResponse(status: number, body: unknown, statusText = '') {
  return {
    ok: status >= 200 && status < 300,
    status,
    statusText,
    json: () => Promise.resolve(body),
  };
}

const DEFINITION =
  'schema_version: 1            # lets you evolve the format\npipeline:\n  name: fold-rna-from-fasta\n';

const PIPELINE = {
  name: 'fold-rna-from-fasta',
  version: '0.1.0',
  description: 'Inspect, validate, normalize, then fold each sequence.',
  created_at: '2026-12-03T18:50:13Z',
  created_by: null,
  definition: DEFINITION,
};

async function mountWith(
  response: unknown,
  props = { name: 'fold-rna-from-fasta', version: '0.1.0' },
) {
  const fetchMock = vi.fn().mockResolvedValue(response);
  vi.stubGlobal('fetch', fetchMock);
  const wrapper = mount(PipelineDetail, {
    props,
    global: { stubs: { RouterLink: RouterLinkStub } },
  });
  await flushPromises();
  return { wrapper, fetchMock };
}

describe('PipelineDetail', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('loads the pipeline and shows its header and definition as is', async () => {
    const { wrapper, fetchMock } = await mountWith(jsonResponse(200, PIPELINE));

    expect(fetchMock).toHaveBeenCalledWith('/api/pipelines/fold-rna-from-fasta/0.1.0');
    const rows = wrapper
      .findAll('.overview tr')
      .map((tr) => [tr.get('th').text(), tr.get('td').text()]);
    expect(rows).toEqual([
      ['name', 'fold-rna-from-fasta'],
      ['version', '0.1.0'],
      ['description', 'Inspect, validate, normalize, then fold each sequence.'],
      ['registered', '2026-12-03 18:50:13'],
      ['by', '—'],
    ]);
    expect(wrapper.get('pre.definition').element.textContent).toBe(DEFINITION);
    expect(wrapper.getComponent(RouterLinkStub).props('to')).toBe('/pipelines');
  });

  it('percent-encodes the name and version in the request', async () => {
    const { fetchMock } = await mountWith(jsonResponse(200, PIPELINE), {
      name: 'a b',
      version: '1/2',
    });
    expect(fetchMock).toHaveBeenCalledWith('/api/pipelines/a%20b/1%2F2');
  });

  it('shows a 404', async () => {
    const { wrapper } = await mountWith(
      jsonResponse(404, { detail: 'pipeline not found: nope 1' }, 'Not Found'),
      { name: 'nope', version: '1' },
    );
    expect(wrapper.get('.error').text()).toBe('Error: pipeline not found: nope 1');
    expect(wrapper.find('pre').exists()).toBe(false);
  });

  it('loads again when the version changes', async () => {
    const { wrapper, fetchMock } = await mountWith(jsonResponse(200, PIPELINE));
    fetchMock.mockResolvedValue(jsonResponse(200, { ...PIPELINE, version: '0.2.0' }));

    await wrapper.setProps({ version: '0.2.0' });
    await flushPromises();

    expect(fetchMock).toHaveBeenLastCalledWith('/api/pipelines/fold-rna-from-fasta/0.2.0');
    expect(wrapper.findAll('.overview td')[1]!.text()).toBe('0.2.0');
  });
});
