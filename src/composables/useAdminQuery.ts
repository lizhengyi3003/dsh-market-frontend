import {computed} from 'vue';
import {useQuery} from '@tanstack/vue-query';
import {useRoute, useRouter} from 'vue-router';
import {api, ApiError} from '../api/client';
import {useSession} from '../stores/session';

/** Bind management reads to the account and its current permission set. */
export function useAdminQuery<T>(options: {
  key: () => readonly unknown[];
  path: () => string;
  permission?: string;
  enabled?: () => boolean;
  refetchInterval?: number;
}) {
  const session = useSession();
  const route = useRoute();
  const router = useRouter();
  return useQuery<T>({
    queryKey: computed(() => [
      'admin',
      session.user?.id,
      ...session.permissions,
      ...options.key(),
    ]),
    meta: {privateArea: 'admin'},
    enabled: () =>
      session.authenticated &&
      (!options.permission ||
        session.permissions.includes(options.permission)) &&
      (options.enabled?.() ?? true),
    queryFn: async ({signal}) => {
      try {
        return await api<T>(options.path(), {signal});
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) {
          await session.check();
          if (!session.authenticated)
            void router.replace({
              path: '/admin/login',
              query: {redirect: route.fullPath},
            });
        }
        throw error;
      }
    },
    refetchInterval: options.refetchInterval,
    retry: (count, error) =>
      !(error instanceof ApiError && [401, 403].includes(error.status)) &&
      count < 1,
  });
}
