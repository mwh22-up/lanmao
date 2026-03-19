import { describe, it, expect, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { useAutoSave } from './useAutoSave';

const TEST_OPTS = {
  debounceMs: 50,
  retryDelayMs: 100,
  savedDisplayMs: 80,
  maxRetries: 3,
};

describe('useAutoSave', () => {
  it('should start with idle status and zero retryCount', () => {
    const onSave = vi.fn().mockResolvedValue(undefined);
    const { result } = renderHook(() =>
      useAutoSave('note-1', 'hello', onSave, TEST_OPTS),
    );
    expect(result.current.saveStatus).toBe('idle');
    expect(result.current.retryCount).toBe(0);
  });

  it('should not trigger save on initial render', async () => {
    const onSave = vi.fn().mockResolvedValue(undefined);
    renderHook(() => useAutoSave('note-1', 'content', onSave, TEST_OPTS));
    await new Promise((r) => setTimeout(r, TEST_OPTS.debounceMs + 50));
    expect(onSave).not.toHaveBeenCalled();
  });

  it('should debounce and save after content changes', async () => {
    const onSave = vi.fn().mockResolvedValue(undefined);
    const { result, rerender } = renderHook(
      ({ content }) => useAutoSave('note-1', content, onSave, TEST_OPTS),
      { initialProps: { content: 'initial' } },
    );
    rerender({ content: 'updated' });
    await waitFor(() => {
      expect(onSave).toHaveBeenCalledWith('updated');
      expect(result.current.saveStatus).toBe('saved');
    });
  });

  it('should reset debounce on rapid changes', async () => {
    const onSave = vi.fn().mockResolvedValue(undefined);
    const { rerender } = renderHook(
      ({ content }) => useAutoSave('note-1', content, onSave, TEST_OPTS),
      { initialProps: { content: 'v0' } },
    );
    rerender({ content: 'v1' });
    await new Promise((r) => setTimeout(r, TEST_OPTS.debounceMs / 2));
    rerender({ content: 'v2' });
    await waitFor(() => {
      expect(onSave).toHaveBeenCalledTimes(1);
      expect(onSave).toHaveBeenCalledWith('v2');
    });
  });

  it('should clear saved status after display time', async () => {
    const onSave = vi.fn().mockResolvedValue(undefined);
    const { result, rerender } = renderHook(
      ({ content }) => useAutoSave('note-1', content, onSave, TEST_OPTS),
      { initialProps: { content: 'a' } },
    );
    rerender({ content: 'b' });
    await waitFor(() => expect(result.current.saveStatus).toBe('saved'));
    await waitFor(() => expect(result.current.saveStatus).toBe('idle'));
  });

  it('should set status to failed on save error', async () => {
    const onSave = vi.fn().mockRejectedValue(new Error('err'));
    const { result, rerender } = renderHook(
      ({ content }) => useAutoSave('note-1', content, onSave, TEST_OPTS),
      { initialProps: { content: 'a' } },
    );
    rerender({ content: 'b' });
    await waitFor(() => {
      expect(result.current.saveStatus).toBe('failed');
      expect(result.current.retryCount).toBe(1);
    });
  });

  it('should retry on failure up to max retries', async () => {
    const onSave = vi.fn().mockRejectedValue(new Error('fail'));
    const { result, rerender } = renderHook(
      ({ content }) => useAutoSave('note-1', content, onSave, TEST_OPTS),
      { initialProps: { content: 'a' } },
    );
    rerender({ content: 'b' });
    await waitFor(
      () => expect(result.current.retryCount).toBe(3),
      { timeout: 2000 },
    );
    expect(onSave).toHaveBeenCalledTimes(3);
    expect(result.current.saveStatus).toBe('failed');
  });

  it('should reset state when noteId changes', async () => {
    const onSave = vi.fn().mockRejectedValue(new Error('fail'));
    const { result, rerender } = renderHook(
      ({ noteId, content }) => useAutoSave(noteId, content, onSave, TEST_OPTS),
      { initialProps: { noteId: 'n1', content: 'a' } },
    );
    rerender({ noteId: 'n1', content: 'b' });
    await waitFor(() => expect(result.current.saveStatus).toBe('failed'));
    rerender({ noteId: 'n2', content: 'b' });
    expect(result.current.saveStatus).toBe('idle');
    expect(result.current.retryCount).toBe(0);
  });

  it('should succeed on retry after initial failure', async () => {
    const onSave = vi.fn()
      .mockRejectedValueOnce(new Error('fail'))
      .mockResolvedValue(undefined);
    const { result, rerender } = renderHook(
      ({ content }) => useAutoSave('note-1', content, onSave, TEST_OPTS),
      { initialProps: { content: 'a' } },
    );
    rerender({ content: 'b' });
    await waitFor(() => expect(result.current.saveStatus).toBe('failed'));
    await waitFor(() => {
      expect(result.current.saveStatus).toBe('saved');
      expect(result.current.retryCount).toBe(0);
    });
  });

  it('should cancel pending retry when new content arrives', async () => {
    const onSave = vi.fn()
      .mockRejectedValueOnce(new Error('fail'))
      .mockResolvedValue(undefined);
    const { result, rerender } = renderHook(
      ({ content }) => useAutoSave('note-1', content, onSave, TEST_OPTS),
      { initialProps: { content: 'a' } },
    );
    rerender({ content: 'b' });
    await waitFor(() => expect(result.current.saveStatus).toBe('failed'));
    rerender({ content: 'c' });
    expect(result.current.retryCount).toBe(0);
    await waitFor(() => {
      expect(onSave).toHaveBeenCalledWith('c');
      expect(result.current.saveStatus).toBe('saved');
    });
  });
});
