import type { BaariClient } from './client';
import type { QueueState } from './views';

/**
 * Live updates for one queue. The database broadcasts a small, name-free QueueState on channel
 * "queue:<id>" after every change. Returns an unsubscribe function.
 *
 * Screens should also refetch on reconnect / app focus and poll slowly as a fallback
 * (docs/PLAN.md §8.5); a newer `version` always wins.
 */
export function subscribeToQueue(
  client: BaariClient,
  queueId: string,
  onChange: (state: QueueState) => void,
): () => void {
  const channel = client
    .channel(`queue:${queueId}`)
    .on('broadcast', { event: 'queue_changed' }, ({ payload }) => onChange(payload as QueueState))
    .subscribe();
  return () => {
    void client.removeChannel(channel);
  };
}
