import {afterEach, describe, expect, it, vi} from 'vitest';
import {api, ApiError} from '../../src/api/client';
afterEach(() => vi.unstubAllGlobals());
describe('HTTP failure feedback', () => {
  it('preserves actionable backend errors and HTTP status', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({message: '请先登录管理员账户。'}), {
          status: 401,
          headers: {'Content-Type': 'application/json'},
        }),
      ),
    );
    await expect(api('/sync', {method: 'POST'})).rejects.toMatchObject({
      message: '请先登录管理员账户。',
      status: 401,
    });
  });
  it('reports a readable error when a proxy returns HTML', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue(
          new Response('<html>bad gateway</html>', {status: 502}),
        ),
    );
    await expect(api('/plugins')).rejects.toBeInstanceOf(ApiError);
  });
});
