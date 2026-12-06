import { useQuery } from '@tanstack/react-query';
import type { MyTokenView } from '@baari/api';
import { api } from './backend';

export const isLive = (tok: MyTokenView) =>
  ['booked', 'arrived', 'called'].includes(tok.status) && tok.queue.status !== 'closed';

/** The caller's tokens from today and yesterday, live ones first. */
export function useMyTokens() {
  return useQuery({
    queryKey: ['my-tokens'],
    queryFn: api.getMyTokens,
    refetchInterval: 30_000,
    select: (all) => [...all].sort((a, b) => Number(isLive(b)) - Number(isLive(a))),
  });
}
