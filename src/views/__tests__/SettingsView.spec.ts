import { afterEach, describe, expect, it, vi } from 'vitest';
import { flushPromises, mount } from '@vue/test-utils';
import SettingsView from '../SettingsView.vue';

function jsonResponse(status: number, body: unknown, statusText = '') {
  return {
    ok: status >= 200 && status < 300,
    status,
    statusText,
    json: () => Promise.resolve(body),
  };
}

// The `GET /api/me` example from api_description.md, as an admin.
const ME = {
  id: 1,
  name: 'Ada Lovelace',
  email: 'ada@example.com',
  description: '',
  role_id: 1,
  role: { id: 1, name: 'admin' },
};

/** The profile table as `{ label: value }`. */
function profile(wrapper: ReturnType<typeof mount>): Record<string, string> {
  return Object.fromEntries(
    wrapper.findAll('table.overview tr').map((tr) => [tr.find('th').text(), tr.find('td').text()]),
  );
}

describe('SettingsView', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('shows the name, email and role from /api/me', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(200, ME));
    vi.stubGlobal('fetch', fetchMock);
    const wrapper = mount(SettingsView);
    await flushPromises();

    expect(fetchMock).toHaveBeenCalledWith('/api/me');
    expect(wrapper.find('.result__label').text()).toBe('profile');
    expect(profile(wrapper)).toEqual({
      name: 'Ada Lovelace',
      email: 'ada@example.com',
      role: 'admin',
    });
    expect(wrapper.find('table.overview a').attributes('href')).toBe('mailto:ada@example.com');
  });

  it('shows the description only when there is one', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(jsonResponse(200, { ...ME, description: 'Lab analyst' })),
    );
    const wrapper = mount(SettingsView);
    await flushPromises();

    expect(profile(wrapper).description).toBe('Lab analyst');
  });

  it('shows a dash and no link for an empty email', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse(200, { ...ME, email: '' })));
    const wrapper = mount(SettingsView);
    await flushPromises();

    expect(profile(wrapper).email).toBe('—');
    expect(wrapper.find('table.overview a').exists()).toBe(false);
  });

  it('shows the API error message', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue(
          jsonResponse(401, { detail: 'Invalid or missing API key' }, 'Unauthorized'),
        ),
    );
    const wrapper = mount(SettingsView);
    await flushPromises();

    expect(wrapper.find('.error').text()).toBe('Error: Invalid or missing API key');
    expect(wrapper.find('table.overview').exists()).toBe(false);
  });

  it('shows the error when there is no connection', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));
    const wrapper = mount(SettingsView);
    await flushPromises();

    expect(wrapper.find('.error').text()).toBe('Error: Failed to fetch');
  });

  it('shows loading while the request is pending', () => {
    vi.stubGlobal('fetch', vi.fn().mockReturnValue(new Promise(() => {})));
    const wrapper = mount(SettingsView);

    expect(wrapper.find('.result__empty').text()).toBe('loading…');
  });
});
