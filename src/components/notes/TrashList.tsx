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
    <div>
      <h2 className="text-xl font-semibold text-gray-800 mb-6">回收站</h2>

      {notes.length === 0 ? (
        <div className="text-center py-12 text-gray-400">回收站为空</div>
      ) : (
        <div className="space-y-2">
          {notes.map((note) => {
            const days = daysUntilCleanup(note.deletedAt);
            return (
              <div
                key={note.id}
                className="bg-white border border-gray-200 rounded-lg p-4 flex items-center justify-between"
              >
                <div>
                  <h3 className="text-sm font-medium text-gray-600">
                    {note.title || '无标题'}
                  </h3>
                  <p className="text-xs text-gray-400 mt-1">
                    删除于: {note.deletedAt ? new Date(note.deletedAt).toLocaleDateString() : '未知'}
                    {days !== null && ` · ${days}天后自动清理`}
                  </p>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => handleRestore(note.id)}
                    className="text-xs px-3 py-1.5 bg-green-50 text-green-700 rounded-md hover:bg-green-100"
                  >
                    恢复
                  </button>
                  <button
                    onClick={() => setDeleteTarget(note)}
                    className="text-xs px-3 py-1.5 bg-red-50 text-red-700 rounded-md hover:bg-red-100"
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
        message={`确定要永久删除"${deleteTarget?.title || '无标题'}"吗？此操作不可撤销。`}
        confirmLabel="永久删除"
        onConfirm={handlePermanentDelete}
        onCancel={() => setDeleteTarget(null)}
        destructive
      />
    </div>
  );
}
