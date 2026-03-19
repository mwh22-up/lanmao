/**
 * useSearch — debounced search hook wrapping SearchService.
 *
 * Validates: Requirements 3.2, 6.1
 */

import { useState, useEffect, useRef, useCallback } from 'react';
import { globalSearch } from '../services/searchService';
import type { GlobalSearchResult } from '../types/index';

export interface UseSearchResult {
  results: GlobalSearchResult[];
  isSearching: boolean;
  error: string | null;
  search: (keyword: string) => void;
  clear: () => void;
}

/**
 * useSearch — provides debounced global search with 300ms delay.
 */
export function useSearch(debounceMs = 300): UseSearchResult {
  const [results, setResults] = useState<GlobalSearchResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const abortRef = useRef(0);

  const clear = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    abortRef.current++;
    setResults([]);
    setIsSearching(false);
    setError(null);
  }, []);

  const search = useCallback(
    (keyword: string) => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }

      if (!keyword || keyword.trim().length === 0) {
        clear();
        return;
      }

      setIsSearching(true);
      const callId = ++abortRef.current;

      timerRef.current = setTimeout(async () => {
        try {
          const res = await globalSearch(keyword);
          if (callId === abortRef.current) {
            setResults(res);
            setError(null);
          }
        } catch (e) {
          if (callId === abortRef.current) {
            setError(e instanceof Error ? e.message : 'Search failed');
            setResults([]);
          }
        } finally {
          if (callId === abortRef.current) {
            setIsSearching(false);
          }
        }
      }, debounceMs);
    },
    [debounceMs, clear],
  );

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  return { results, isSearching, error, search, clear };
}
