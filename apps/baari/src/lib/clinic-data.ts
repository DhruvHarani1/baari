import { useQuery } from '@tanstack/react-query';
import { toBaariError, type Tables } from '@baari/api';
import { supabase } from './backend';

export type DoctorWithSessions = Tables<'doctors'> & {
  doctor_sessions: Tables<'doctor_sessions'>[];
};

/** Doctors of a clinic with their weekly OPD sessions. */
export function useClinicDoctors(clinicId: string | undefined) {
  return useQuery({
    queryKey: ['clinic-doctors', clinicId],
    enabled: !!clinicId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('doctors')
        .select('*, doctor_sessions(*)')
        .eq('clinic_id', clinicId!)
        .order('created_at');
      if (error) throw toBaariError(error);
      return data as DoctorWithSessions[];
    },
  });
}
