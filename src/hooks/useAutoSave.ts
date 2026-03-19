import { useState, useEffect, useRef, useCallback } from 'react';

/**
 * Save status for the auto-save hook.
 *
 * - idle: no save in progress, no recent save
 * - saving: save is currently in progress
 * - saved: save completed successfully (clears after configured time)
 * - failed: save failed (will retry, up to configured max retries)
 *
 * Validates: Requirements 2.1, 2.5, 2.6
 */
export type SaveStatus = 'idle' | 'saving' | 'saved' | 'failed';

export interface UseAutoSaveResult {
  saveStatus: SaveStatus;
  retryCount: number;
}

export interface AutoSaveOptions {
  /** Debounce delay in ms before triggering save. Default: 2000 */
  debounceMs?: number;
  /** Delay in ms before retrying a failed save. Default: 5000 */
  retryDelayMs?: number;
  /** How long 'saved' status displays before clearing. Default: 3000 */
  savedDisplayMs?: number;
  /** Maximum retry attempts. Default: 3 */
  maxRetries?: number;
}

/**
 * useAutoSave — debounced auto-save with status feedback and retry.
 *
 * Validates: Requirements 2.1, 2.5, 2.6
 */
export function useAutoSave(
  noteId: string,
  content: string,
  onSave: (content: string) => Promise<void>,
  options?: AutoSaveOptions,
): UseAutoSaveResult {
  const debounceMs = options?.debounceMs ?? 2000;
  const retryDelayMs = options?.retryDelayMs ?? 5000;
  const savedDisplayMs = options?.savedDisplayMs ?? 3000;
  const maxRetries = options?.maxRetries ?? 3;

  const [saveStatus, setSaveStatus] = useState<SaveStatus>('idle');
  const [retryCount, setRetryCount] = useState(0);

  const onSaveRef = useRef(onSave);
  const contentRef = useRef(content);
  const prevContentRef = useRef(content);
  const prevNoteIdRef = useRef(noteId);
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const retryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const savedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const retryDelayMsRef = useRef(retryDelayMs);
  const savedDisplayMsRef = useRef(savedDisplayMs);
  const maxRetriesRef = useRef(maxRetries);

  onSaveRef.current = onSave;
  contentRef.current = content;
  retryDelayMsRef.current = retryDelayMs;
  savedDisplayMsRef.current = savedDisplayMs;
  maxRetriesRef.current = maxRetries;

  const clearAllTimers = useCallback(() => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    if (retryTimerRef.current) {
      clearTimeout(retryTimerRef.current);
      retryTimerRef.current = null;
    }
    if (savedTimerRef.current) {
      clearTimeout(savedTimerRef.current);
      savedTimerRef.current = null;
    }
  }, []);

  const performSave = useCallback(async (contentToSave: string) => {
    setSaveStatus('saving');
    try {
      await onSaveRef.current(contentToSave);
      setSaveStatus('saved');
      setRetryCount(0);
      if (savedTimerRef.current) clearTimeout(savedTimerRef.current);
      savedTimerRef.current = setTimeout(() => {
        setSaveStatus('idle');
        savedTimerRef.current = null;
      }, savedDisplayMsRef.current);
    } catch {
      setSaveStatus('failed');
      setRetryCount((prev) => {
        const next = prev + 1;
        if (next < maxRetriesRef.current) {
          if (retryTimerRef.current) clearTimeout(retryTimerRef.current);
          retryTimerRef.current = setTimeout(() => {
            retryTimerRef.current = null;
            performSave(contentRef.current);
          }, retryDelayMsRef.current);
        }
        return next;
      });
    }
  }, []);

  useEffect(() => {
    // Handle noteId change: reset everything
    if (prevNoteIdRef.current !== noteId) {
      clearAllTimers();
      setSaveStatus('idle');
      setRetryCount(0);
      prevNoteIdRef.current = noteId;
      prevContentRef.current = content;
      return;
    }

    // Skip if content hasn't actually changed
    if (prevContentRef.current === content) {
      return;
    }
    prevContentRef.current = content;

    // Cancel pending retry on new content
    if (retryTimerRef.current) {
      clearTimeout(retryTimerRef.current);
      retryTimerRef.current = null;
    }
    setRetryCount(0);

    // Debounce: reset timer on each content change
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }
    debounceTimerRef.current = setTimeout(() => {
      debounceTimerRef.current = null;
      performSave(content);
    }, debounceMs);
  }, [noteId, content, debounceMs, performSave, clearAllTimers]);

  // Cleanup on unmount
  useEffect(() => {
    return () => clearAllTimers();
  }, [clearAllTimers]);

  return { saveStatus, retryCount };
}
