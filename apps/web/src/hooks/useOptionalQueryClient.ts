import { useContext } from 'react';
import { QueryClientContext } from '@tanstack/react-query';

/**
 * Safely returns the active QueryClient when mounted under a QueryClientProvider,
 * or undefined in isolated unit test renders.
 */
export function useOptionalQueryClient() {
  return useContext(QueryClientContext);
}

