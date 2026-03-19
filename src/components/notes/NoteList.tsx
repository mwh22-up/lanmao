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
    // Sort by updatedAt descending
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

  // Collect all unique tags for filter
  const allTags = Array.from(new Set(notes.flatMap((n) => n.tags)));

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-xl font-semibold text-gray-800">笔记</h2>
        <button
          onClick={handleCreate}
          className="px-4 py-2 bg-blue-600 text-white text-sm rounded-lg hover:bg-blue-700"
        >
          + 新建笔记
        </button>
      </div>

      {/* Search and tag filter */}
      <div className="flex gap-3 mb-4">
        <SearchBar
          value={search}
          onChange={setSearch}
          placeholder="搜索笔记..."
          className="flex-1"
        />
        {allTags.length > 0 && (
          <select
            value={filterTag}
            onChange={(e) => setFilterTag(e.target.value)}
            className="px-3 py-2 border border-gray-300 rounded-lg text-sm"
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
        <div className="text-center py-12 text-gray-400">
          {search || filterTag ? '未找到匹配的笔记' : '还没有笔记，点击"新建笔记"开始'}
        </div>
      ) : (
        <div className="space-y-2">
          {notes.map((note) => (
            <div
              key={note.id}
              className="bg-white border border-gray-200 rounded-lg p-4 hover:shadow-sm transition-shadow"
            >
              <div className="flex items-start justify-between">
                <button
                  onClick={() => navigate(`/notes/${note.id}`)}
                  className="text-left flex-1"
                >
                  <h3 className="text-sm font-medium text-gray-800">
                    {note.title || '无标题'}
                  </h3>
                  <p className="text-xs text-gray-400 mt-1">
                    创建: {new Date(note.createdAt).toLocaleDateString()} · 
                    修改: {new Date(note.updatedAt).toLocaleDateString()}
                  </p>
                </button>
                <div className="flex gap-1 ml-2">
                  <button
                    onClick={() => setExpandedNote(expandedNote === note.id ? null : note.id)}
                    className="text-xs text-gray-400 hover:text-gray-600 px-2 py-1"
                    title="管理标签"
                  >
                    🏷️
                  </button>
                  <button
                    onClick={() => setDeleteTarget(note)}
                    className="text-xs text-gray-400 hover:text-red-500 px-2 py-1"
                    title="删除"
                  >
                    🗑️
                  </button>
                </div>
              </div>

              {/* Tags */}
              {note.tags.length > 0 && expandedNote !== note.id && (
                <div className="flex gap-1 mt-2">
                  {note.tags.map((tag) => (
                    <span key={tag} className="text-xs px-2 py-0.5 bg-gray-100 text-gray-500 rounded-full">
                      {tag}
                    </span>
                  ))}
                </div>
              )}

              {/* Expanded tag manager */}
              {expandedNote === note.id && (
                <div className="mt-3 pt-3 border-t border-gray-100">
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
        message={`确定要将"${deleteTarget?.title || '无标题'}"移入回收站吗？`}
        confirmLabel="删除"
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
        destructive
      />
    </div>
  );
}
