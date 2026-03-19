import { Editor, type JSONContent } from '@tiptap/core';
import StarterKit from '@tiptap/starter-kit';
import { Markdown } from 'tiptap-markdown';
import { db } from '../db/database';
import type { Note, NoteFilter } from '../types';

/**
 * NoteService — core CRUD operations for notes.
 *
 * Validates: Requirements 1.1, 3.1, 3.5
 */

/** Create a new note with empty title/content. */
export async function createNote(): Promise<Note> {
  const now = new Date().toISOString();
  const note: Note = {
    id: crypto.randomUUID(),
    title: '',
    content: '',
    tags: [],
    createdAt: now,
    updatedAt: now,
    isDeleted: false,
  };

  await db.notes.add(note);
  return note;
}

/** Retrieve a note by id. */
export async function getNote(id: string): Promise<Note | undefined> {
  return db.notes.get(id);
}

/** Partial update — always bumps updatedAt. */
export async function updateNote(
  id: string,
  updates: Partial<Omit<Note, 'id' | 'createdAt'>>,
): Promise<void> {
  await db.notes.update(id, {
    ...updates,
    updatedAt: new Date().toISOString(),
  });
}

/** Soft-delete: sets isDeleted=true and records deletedAt. */
export async function deleteNote(id: string): Promise<void> {
  await db.notes.update(id, {
    isDeleted: true,
    deletedAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  });
}

/** Permanently remove a note from the database. */
export async function permanentDelete(id: string): Promise<void> {
  await db.notes.delete(id);
}

/** Restore a note from the trash. */
export async function restoreNote(id: string): Promise<void> {
  await db.notes.update(id, {
    isDeleted: false,
    deletedAt: undefined,
    updatedAt: new Date().toISOString(),
  });
}

/**
 * Add a tag to a note. Rejects if the note already has 10 tags.
 *
 * Validates: Requirements 3.3
 */
export async function addTag(noteId: string, tag: string): Promise<void> {
  const note = await db.notes.get(noteId);
  if (!note) {
    throw new Error(`Note not found: ${noteId}`);
  }
  if (note.tags.length >= 10) {
    throw new Error('每条笔记最多添加10个标签');
  }
  if (!note.tags.includes(tag)) {
    await db.notes.update(noteId, {
      tags: [...note.tags, tag],
      updatedAt: new Date().toISOString(),
    });
  }
}

/**
 * Remove a tag from a note. No-op if the tag doesn't exist on the note.
 *
 * Validates: Requirements 3.4
 */
export async function removeTag(noteId: string, tag: string): Promise<void> {
  const note = await db.notes.get(noteId);
  if (!note) {
    throw new Error(`Note not found: ${noteId}`);
  }
  if (note.tags.includes(tag)) {
    await db.notes.update(noteId, {
      tags: note.tags.filter((t) => t !== tag),
      updatedAt: new Date().toISOString(),
    });
  }
}

/**
 * List notes with optional filtering.
 * By default excludes deleted notes unless includeDeleted is true.
 */
export async function listNotes(filter?: NoteFilter): Promise<Note[]> {
  let notes = await db.notes.toArray();

  // Exclude deleted notes by default
  if (!filter?.includeDeleted) {
    notes = notes.filter((n) => !n.isDeleted);
  }

  // Filter by keyword (title or content)
  if (filter?.keyword) {
    const kw = filter.keyword.toLowerCase();
    notes = notes.filter(
      (n) =>
        n.title.toLowerCase().includes(kw) ||
        n.content.toLowerCase().includes(kw),
    );
  }

  // Filter by tags (note must contain ALL specified tags)
  if (filter?.tags && filter.tags.length > 0) {
    notes = notes.filter((n) =>
      filter.tags!.every((tag) => n.tags.includes(tag)),
    );
  }

  return notes;
}

/**
 * Search notes by keyword (case-insensitive) in title or content.
 * Only returns non-deleted notes.
 *
 * Validates: Requirements 3.2
 */
export async function searchNotes(keyword: string): Promise<Note[]> {
  return listNotes({ keyword });
}

/**
 * Permanently delete notes that have been in the trash for more than 30 days.
 *
 * Validates: Requirements 3.6
 */
export async function cleanupTrash(): Promise<void> {
  const thirtyDaysMs = 30 * 24 * 60 * 60 * 1000;
  const now = Date.now();

  const allNotes = await db.notes.toArray();
  const toDelete = allNotes.filter(
    (n) =>
      n.isDeleted &&
      n.deletedAt != null &&
      now - new Date(n.deletedAt).getTime() > thirtyDaysMs,
  );

  if (toDelete.length > 0) {
    await db.notes.bulkDelete(toDelete.map((n) => n.id));
  }
}


/**
 * Export a note as a downloadable .md file.
 * Retrieves the note, creates a Blob from its Markdown content,
 * and triggers a browser download.
 *
 * Validates: Requirements 2.7
 */
export async function exportAsMarkdownFile(noteId: string): Promise<void> {
  const note = await db.notes.get(noteId);
  if (!note) {
    throw new Error(`Note not found: ${noteId}`);
  }

  const blob = new Blob([note.content], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);

  const filename = (note.title.trim() || 'untitled') + '.md';

  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/**
 * Create a headless TipTap editor instance with Markdown support.
 * Used internally for serialization/deserialization.
 */
function createHeadlessEditor(content?: string | JSONContent): Editor {
  return new Editor({
    extensions: [StarterKit, Markdown],
    content: content ?? '',
  });
}

/**
 * Serialize TipTap JSONContent to a Markdown string.
 *
 * Validates: Requirements 2.2, 2.3, 2.4
 */
export function serializeToMarkdown(editorContent: JSONContent): string {
  const editor = createHeadlessEditor(editorContent);
  const markdown = editor.storage.markdown.getMarkdown();
  editor.destroy();
  return markdown;
}

/**
 * Deserialize a Markdown string to TipTap JSONContent.
 *
 * Validates: Requirements 2.2, 2.3, 2.4
 */
export function deserializeFromMarkdown(markdown: string): JSONContent {
  const editor = createHeadlessEditor(markdown);
  const json = editor.getJSON();
  editor.destroy();
  return json;
}
