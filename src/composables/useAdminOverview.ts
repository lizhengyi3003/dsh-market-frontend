import type {AdminOverview} from '../api/admin-overview';
import {useAdminQuery} from './useAdminQuery';

export function useAdminOverview() {
  return useAdminQuery<AdminOverview>({
    key: () => ['overview'],
    path: () => '/admin/overview',
    refetchInterval: 30000,
  });
}
