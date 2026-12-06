import {computed} from 'vue';
import {useQuery} from '@tanstack/vue-query';
import {useRouter} from 'vue-router';
import {api, ApiError} from '../api/client';
import type {AdminOverview} from '../api/admin-overview';
import {useSession} from '../stores/session';

/** Scope cached operations data to both the account and its current permissions. */
export function useAdminOverview() {
  const session = useSession();
  const router = useRouter();
  return useQuery({
    queryKey: computed(() => [
      'admin-overview',
      session.user?.id,
      ...session.permissions,
    ]),
    enabled: () => session.authenticated,
    queryFn: async ({signal}) => {
      try {
        return await api<AdminOverview>('/admin/overview', {signal});
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) {
          await session.check();
          if (!session.authenticated)
            await router.replace({
              path: '/admin/login',
              query: {redirect: '/admin'},
            });
        }
        throw error;
      }
    },
    refetchInterval: 30000,
    retry: (count, error) =>
      !(error instanceof ApiError && [401, 403].includes(error.status)) &&
      count < 1,
  });
}
