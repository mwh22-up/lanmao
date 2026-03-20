/**
 * NoteEditPage — wrapper that loads a note and renders the editor.
 */

import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { getNote } from '../../services/noteService';
import type { Note } from '../../types/index';
import NoteEditor from '../editor/NoteEditor';

export default function NoteEditPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [note, setNote] = useState<Note | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id) return;
    getNote(id).then((n) => {
      if (!n) {
        navigate('/notes');
        return;
      }
      setNote(n);
      setLoading(false);
    });
  }, [id, navigate]);

  if (loading || !note) {
    return (
      <div className="flex items-center justify-center py-20 animate-pulse-soft">
        <div className="text-center">
          <div className="w-8 h-8 border-2 border-indigo-200 border-t-indigo-500 rounded-full animate-spin mx-auto mb-3" />
          <p className="text-sm text-gray-400">加载中...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="animate-fade-in">
      <NoteEditor
        noteId={note.id}
        initialContent={note.content}
        initialTitle={note.title}
      />
    </div>
  );
}
