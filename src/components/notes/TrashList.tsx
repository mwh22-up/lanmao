/**
 * TrashList — recycle bin page with restore and permanent delete.
 *
 * Validates: Requirements 3.5, 3.6
 */

import React, { useEffect, useState, useCallback } from 'react';
import { listNotes, restoreNote, permanentDelete } from '../../services/noteService';
import type { Note } from '../../types/index';
import ConfirmDialog from '../common/ConfirmDialog';

export default function TrashList() {
  const [notes, setNotes] = useState<Note[]>([]);
  const [deleteTarget, setDeleteTarget] = useState<Note | null>(null);

  const loadTrash = useCallback(async () => {
    const all = await listNotes({ includeDeleted: true });
    const trashed = all
      .filter((n) => n.isDeleted)
      .sort((a, b) => {
        const da = a.deletedAt ? new Date(a.deletedAt).getTime() : 0;
        const db2 = b.deletedAt ? new Date(b.deletedAt).getTime() : 0;
        return db2 - da;
      });
    setNotes(trashed);
  }, []);

  useEffect(() => {
    loadTrash();
  }, [loadTrash]);

  const handleRestore = async (id: string) => {
    await restoreNote(id);
    loadTrash();
  };

  const handlePermanentDelete = async () => {
    if (!deleteTarget) return;
    await permanentDelete(deleteTarget.id);
    setDeleteTarget(null);
    loadTrash();
  };

  const daysUntilCleanup = (deletedAt?: string) => {
    if (!deletedAt) return null;
    const diff = 30 - Math.floor((Date.now() - new Date(deletedAt).getTime()) / (1000 * 60 * 60 * 24));
    return Math.max(0, diff);
  };

  return (
    <div className="animate-slide-up">
      <div className="mb-8">
        <h2 className="text-2xl font-bold text-gray-800">回收站</h2>
        <p className="text-sm text-gray-400 mt-1">已删除的笔记将在 30 天后自动清理</p>
      </div>

      {notes.length === 0 ? (
        <div className="text-center py-20 animate-fade-in">
          <div className="text-5xl mb-4">🗑️</div>
          <p className="text-gray-400">回收站为空</p>
        </div>
      ) : (
        <div className="space-y-3">
          {notes.map((note, i) => {
            const days = daysUntilCleanup(note.deletedAt);
            return (
              <div
                key={note.id}
                className="card-modern flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                style={{ animationDelay: `${i * 50}ms` }}
              >
                <div className="min-w-0">
                  <h3 className="text-sm font-semibold text-gray-600 truncate">
                    {note.title || '无标题'}
                  </h3>
                  <p className="text-xs text-gray-400 mt-1">
                    删除于 {note.deletedAt ? new Date(note.deletedAt).toLocaleDateString() : '未知'}
                    {days !== null && (
                      <span className={`ml-2 ${days <= 7 ? 'text-orange-400' : ''}`}>
                        · {days} 天后自动清理
                      </span>
                    )}
                  </p>
                </div>
                <div className="flex gap-2 shrink-0">
                  <button
                    onClick={() => handleRestore(note.id)}
                    className="text-xs px-4 py-2 bg-emerald-50 text-emerald-600 rounded-xl font-medium
                             hover:bg-emerald-100 active:scale-[0.98] transition-all duration-150
                             border border-emerald-100/50"
                  >
                    恢复
                  </button>
                  <button
                    onClick={() => setDeleteTarget(note)}
                    className="text-xs px-4 py-2 bg-red-50 text-red-500 rounded-xl font-medium
                             hover:bg-red-100 active:scale-[0.98] transition-all duration-150
                             border border-red-100/50"
                  >
                    永久删除
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        open={!!deleteTarget}
        title="永久删除"
        message={`确定要永久删除「${deleteTarget?.title || '无标题'}」吗？此操作不可撤销。`}
        confirmLabel="永久删除"
        onConfirm={handlePermanentDelete}
        onCancel={() => setDeleteTarget(null)}
        destructive
      />
    </div>
  );
}
