import {QueryClient} from '@tanstack/vue-query';

/** Use one cache for routed pages, session changes and background requests. */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {retry: 1, staleTime: 15000, refetchOnWindowFocus: false},
  },
});

/** Cancel before eviction so a request cannot repopulate a signed-out cache. */
export async function clearPrivateQueries(area: 'admin' | 'account') {
  const filters = {
    predicate: (query: {meta?: Record<string, unknown>}) =>
      query.meta?.privateArea === area,
  };
  await queryClient.cancelQueries(filters);
  queryClient.removeQueries(filters);
}
