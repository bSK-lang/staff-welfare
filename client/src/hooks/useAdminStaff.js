// Shared staff list cache — all sections that need a staff picker use this hook.
import { useQuery } from '@tanstack/react-query';
import { api } from '../lib/api.js';

export function useAdminStaff() {
  return useQuery({
    queryKey: ['admin-staff'],
    queryFn:  () => api.get('/admin/staff'),
    staleTime: 5 * 60 * 1000, // 5 min
  });
}
