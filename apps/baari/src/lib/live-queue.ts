import { useEffect } from 'react';
import { AppState } from 'react-native';
import { useQuery, useQueryClient, type QueryKey } from '@tanstack/react-query';
import { subscribeToQueue } from '@baari/api';
import { api, supabase } from './backend';

/**
 * Any screen that shows one queue live: fetch with react-query, then refetch whenever the queue's
 * realtime broadcast carries a newer version, when the app returns to the foreground, and every
 * `pollMs` as a safety net (docs/PLAN.md §8.5).
 */
export function useLiveQueueQuery<T>(options: {
  queryKey: QueryKey;
  queryFn: () => Promise<T>;
  enabled?: boolean;
  /** Queue to listen to; usually known only after the first fetch. */
  queueId: (data: T | undefined) => string | null | undefined;
  version: (data: T | undefined) => number | undefined;
  pollMs?: number;
}) {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: options.queryKey,
    queryFn: options.queryFn,
    enabled: options.enabled ?? true,
    refetchInterval: options.pollMs ?? 30_000,
  });
  const queueId = options.queueId(query.data);
  const { version, queryKey } = options;
  const keyString = JSON.stringify(queryKey);

  useEffect(() => {
    const key = JSON.parse(keyString) as QueryKey;
    const refetch = () => void queryClient.invalidateQueries({ queryKey: key });
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') refetch();
    });
    const unsubscribe = queueId
      ? subscribeToQueue(supabase, queueId, (state) => {
          const current = version(queryClient.getQueryData<T>(key));
          if (current === undefined || state.version > current) refetch();
        })
      : () => {};
    return () => {
      unsubscribe();
      sub.remove();
    };
  }, [queueId, keyString, queryClient, version]);

  return query;
}

/** Stable helpers (module level so the realtime effect does not resubscribe every render). */
export const tokenQueueId = (d: { queue: { queue_id: string } } | null | undefined) =>
  d?.queue.queue_id;
export const tokenVersion = (d: { queue: { version: number } } | null | undefined) =>
  d?.queue.version;
const snapshotVersion = (d: { version: number } | undefined) => d?.version;

/** Receptionist view of a queue: full snapshot + realtime. */
export function useLiveQueueSnapshot(queueId: string | null | undefined) {
  return useLiveQueueQuery({
    queryKey: ['queue-snapshot', queueId],
    queryFn: () => api.getQueueSnapshot(queueId!),
    enabled: !!queueId,
    queueId: () => queueId,
    version: snapshotVersion,
  });
}
