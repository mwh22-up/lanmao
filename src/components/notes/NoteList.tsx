/**
 * NoteList — note listing page with search, tag filtering, and CRUD.
 *
 * Validates: Requirements 3.1, 3.2, 3.3, 3.4, 3.5
 */

import React, { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { listNotes, createNote, deleteNote, addTag, removeTag } from '../../services/noteService';
import type { Note } from '../../types/index';
import SearchBar from '../common/SearchBar';
import ConfirmDialog from '../common/ConfirmDialog';
import TagManager from './TagManager';

export default function NoteList() {
  const [notes, setNotes] = useState<Note[]>([]);
  const [search, setSearch] = useState('');
  const [filterTag, setFilterTag] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<Note | null>(null);
  const [expandedNote, setExpandedNote] = useState<string | null>(null);
  const navigate = useNavigate();

  const loadNotes = useCallback(async () => {
    const result = await listNotes({
      keyword: search || undefined,
      tags: filterTag ? [filterTag] : undefined,
    });
    result.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
    setNotes(result);
  }, [search, filterTag]);

  useEffect(() => {
    loadNotes();
  }, [loadNotes]);

  const handleCreate = async () => {
    const note = await createNote();
    navigate(`/notes/${note.id}`);
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    await deleteNote(deleteTarget.id);
    setDeleteTarget(null);
    loadNotes();
  };

  const handleAddTag = async (noteId: string, tag: string) => {
    await addTag(noteId, tag);
    loadNotes();
  };

  const handleRemoveTag = async (noteId: string, tag: string) => {
    await removeTag(noteId, tag);
    loadNotes();
  };

  const allTags = Array.from(new Set(notes.flatMap((n) => n.tags)));

  return (
    <div className="animate-slide-up">
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <h2 className="text-2xl font-bold text-gray-800">笔记</h2>
          <p className="text-sm text-gray-400 mt-1">{notes.length} 条笔记</p>
        </div>
        <button onClick={handleCreate} className="btn-primary">
          <span className="mr-1">✨</span> 新建笔记
        </button>
      </div>

      {/* Search and filter */}
      <div className="flex gap-3 mb-6">
        <SearchBar value={search} onChange={setSearch} placeholder="搜索笔记..." className="flex-1" />
        {allTags.length > 0 && (
          <select
            value={filterTag}
            onChange={(e) => setFilterTag(e.target.value)}
            className="input-modern w-auto min-w-[120px]"
            aria-label="按标签筛选"
          >
            <option value="">全部标签</option>
            {allTags.map((tag) => (
              <option key={tag} value={tag}>{tag}</option>
            ))}
          </select>
        )}
      </div>

      {/* Note list */}
      {notes.length === 0 ? (
        <div className="text-center py-20 animate-fade-in">
          <div className="text-5xl mb-4">📝</div>
          <p className="text-gray-400">
            {search || filterTag ? '未找到匹配的笔记' : '还没有笔记，点击「新建笔记」开始'}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {notes.map((note, i) => (
            <div
              key={note.id}
              className="card-modern hover-lift group"
              style={{ animationDelay: `${i * 50}ms` }}
            >
              <div className="flex items-start justify-between">
                <button onClick={() => navigate(`/notes/${note.id}`)} className="text-left flex-1 min-w-0">
                  <h3 className="text-sm font-semibold text-gray-800 group-hover:text-indigo-600 transition-colors truncate">
                    {note.title || '无标题'}
                  </h3>
                  <p className="text-xs text-gray-400 mt-1.5">
                    {new Date(note.createdAt).toLocaleDateString()} 创建 · {new Date(note.updatedAt).toLocaleDateString()} 修改
                  </p>
                </button>
                <div className="flex gap-1 ml-3 opacity-0 group-hover:opacity-100 transition-opacity duration-200">
                  <button
                    onClick={() => setExpandedNote(expandedNote === note.id ? null : note.id)}
                    className="p-1.5 rounded-lg hover:bg-gray-100/80 text-gray-400 hover:text-gray-600 transition-colors"
                    title="管理标签"
                  >
                    🏷️
                  </button>
                  <button
                    onClick={() => setDeleteTarget(note)}
                    className="p-1.5 rounded-lg hover:bg-red-50 text-gray-400 hover:text-red-500 transition-colors"
                    title="删除"
                  >
                    🗑️
                  </button>
                </div>
              </div>

              {/* Tags */}
              {note.tags.length > 0 && expandedNote !== note.id && (
                <div className="flex flex-wrap gap-1.5 mt-3">
                  {note.tags.map((tag) => (
                    <span key={tag} className="tag-pill">{tag}</span>
                  ))}
                </div>
              )}

              {/* Expanded tag manager */}
              {expandedNote === note.id && (
                <div className="mt-4 pt-4 border-t border-gray-100/60 animate-slide-up">
                  <TagManager
                    tags={note.tags}
                    onAdd={(tag) => handleAddTag(note.id, tag)}
                    onRemove={(tag) => handleRemoveTag(note.id, tag)}
                  />
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={!!deleteTarget}
        title="删除笔记"
        message={`确定要将「${deleteTarget?.title || '无标题'}」移入回收站吗？`}
        confirmLabel="删除"
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
        destructive
      />
    </div>
  );
}
