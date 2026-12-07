import { useQuery } from '@tanstack/react-query';
import { toBaariError, type LabTest, type Service } from '@baari/api';
import { supabase } from './backend';

/** Price list of the organisation (active first). */
export function useServices(orgId: string, includeInactive = false) {
  return useQuery({
    queryKey: ['services', orgId, includeInactive],
    enabled: !!orgId,
    queryFn: async () => {
      let q = supabase.from('services').select('*').eq('organization_id', orgId);
      if (!includeInactive) q = q.eq('is_active', true);
      const { data, error } = await q.order('category').order('name');
      if (error) throw toBaariError(error);
      return data as unknown as Service[];
    },
  });
}

/** Lab test catalogue. */
export function useLabTests(orgId: string, includeInactive = false) {
  return useQuery({
    queryKey: ['lab-tests', orgId, includeInactive],
    enabled: !!orgId,
    queryFn: async () => {
      let q = supabase.from('lab_tests').select('*').eq('organization_id', orgId);
      if (!includeInactive) q = q.eq('is_active', true);
      const { data, error } = await q.order('name');
      if (error) throw toBaariError(error);
      return data as unknown as LabTest[];
    },
  });
}
