import { useEffect } from 'react';
import { AppState } from 'react-native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { subscribeToQueue, type QueueSnapshot } from '@baari/api';
import { api, supabase } from './backend';

/**
 * Receptionist view of a queue: full snapshot + realtime. Any broadcast with a newer version triggers
 * a refetch. Also refetches when the app comes back to the foreground and every 30 s as a safety net
 * (docs/PLAN.md §8.5).
 */
export function useLiveQueueSnapshot(queueId: string | null | undefined) {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: ['queue-snapshot', queueId],
    queryFn: () => api.getQueueSnapshot(queueId!),
    enabled: !!queueId,
    refetchInterval: 30_000,
  });

  useEffect(() => {
    if (!queueId) return;
    const unsubscribe = subscribeToQueue(supabase, queueId, (state) => {
      const current = queryClient.getQueryData<QueueSnapshot>(['queue-snapshot', queueId]);
      if (!current || state.version > current.version) {
        void queryClient.invalidateQueries({ queryKey: ['queue-snapshot', queueId] });
      }
    });
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active')
        void queryClient.invalidateQueries({ queryKey: ['queue-snapshot', queueId] });
    });
    return () => {
      unsubscribe();
      sub.remove();
    };
  }, [queueId, queryClient]);

  return query;
}
