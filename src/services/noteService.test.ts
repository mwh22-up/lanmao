import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { db } from '../db/database';
import {
  createNote,
  getNote,
  updateNote,
  deleteNote,
  permanentDelete,
  restoreNote,
  listNotes,
  searchNotes,
  addTag,
  removeTag,
  cleanupTrash,
  serializeToMarkdown,
  deserializeFromMarkdown,
  exportAsMarkdownFile,
} from './noteService';

describe('NoteService', () => {
  beforeEach(async () => {
    await db.notes.clear();
  });

  describe('createNote', () => {
    it('should create a note with empty title and content', async () => {
      const note = await createNote();

      expect(note.id).toBeDefined();
      expect(note.title).toBe('');
      expect(note.content).toBe('');
      expect(note.tags).toEqual([]);
      expect(note.isDeleted).toBe(false);
      expect(note.deletedAt).toBeUndefined();
    });

    it('should set createdAt and updatedAt to the same value', async () => {
      const note = await createNote();

      expect(note.createdAt).toBe(note.updatedAt);
      // Verify it's a valid ISO date
      expect(new Date(note.createdAt).toISOString()).toBe(note.createdAt);
    });

    it('should persist the note in the database', async () => {
      const note = await createNote();
      const stored = await db.notes.get(note.id);

      expect(stored).toBeDefined();
      expect(stored!.title).toBe('');
    });
  });

  describe('getNote', () => {
    it('should retrieve an existing note by id', async () => {
      const created = await createNote();
      const retrieved = await getNote(created.id);

      expect(retrieved).toBeDefined();
      expect(retrieved!.id).toBe(created.id);
    });

    it('should return undefined for a non-existent id', async () => {
      const result = await getNote('non-existent-id');
      expect(result).toBeUndefined();
    });
  });

  describe('updateNote', () => {
    it('should update title and content', async () => {
      const note = await createNote();
      await updateNote(note.id, { title: 'Updated', content: '# Hello' });

      const updated = await getNote(note.id);
      expect(updated!.title).toBe('Updated');
      expect(updated!.content).toBe('# Hello');
    });

    it('should always bump updatedAt', async () => {
      const note = await createNote();
      const originalUpdatedAt = note.updatedAt;

      // Small delay to ensure timestamp differs
      await new Promise((r) => setTimeout(r, 10));
      await updateNote(note.id, { title: 'New Title' });

      const updated = await getNote(note.id);
      expect(updated!.updatedAt).not.toBe(originalUpdatedAt);
    });

    it('should not change createdAt', async () => {
      const note = await createNote();
      await updateNote(note.id, { title: 'Changed' });

      const updated = await getNote(note.id);
      expect(updated!.createdAt).toBe(note.createdAt);
    });
  });

  describe('deleteNote (soft delete)', () => {
    it('should set isDeleted to true', async () => {
      const note = await createNote();
      await deleteNote(note.id);

      const deleted = await getNote(note.id);
      expect(deleted!.isDeleted).toBe(true);
    });

    it('should set deletedAt timestamp', async () => {
      const note = await createNote();
      await deleteNote(note.id);

      const deleted = await getNote(note.id);
      expect(deleted!.deletedAt).toBeDefined();
      expect(new Date(deleted!.deletedAt!).toISOString()).toBe(deleted!.deletedAt);
    });

    it('should not appear in default listNotes', async () => {
      const note = await createNote();
      await deleteNote(note.id);

      const notes = await listNotes();
      expect(notes.find((n) => n.id === note.id)).toBeUndefined();
    });

    it('should appear when includeDeleted is true', async () => {
      const note = await createNote();
      await deleteNote(note.id);

      const notes = await listNotes({ includeDeleted: true });
      expect(notes.find((n) => n.id === note.id)).toBeDefined();
    });
  });

  describe('permanentDelete', () => {
    it('should remove the note from the database', async () => {
      const note = await createNote();
      await permanentDelete(note.id);

      const result = await getNote(note.id);
      expect(result).toBeUndefined();
    });
  });

  describe('restoreNote', () => {
    it('should set isDeleted to false and clear deletedAt', async () => {
      const note = await createNote();
      await deleteNote(note.id);
      await restoreNote(note.id);

      const restored = await getNote(note.id);
      expect(restored!.isDeleted).toBe(false);
      expect(restored!.deletedAt).toBeUndefined();
    });

    it('should make the note appear in default listNotes again', async () => {
      const note = await createNote();
      await deleteNote(note.id);
      await restoreNote(note.id);

      const notes = await listNotes();
      expect(notes.find((n) => n.id === note.id)).toBeDefined();
    });
  });

  describe('listNotes', () => {
    it('should return all non-deleted notes by default', async () => {
      await createNote();
      await createNote();
      const toDelete = await createNote();
      await deleteNote(toDelete.id);

      const notes = await listNotes();
      expect(notes).toHaveLength(2);
    });

    it('should filter by keyword in title', async () => {
      const n1 = await createNote();
      await updateNote(n1.id, { title: 'Meeting notes' });
      const n2 = await createNote();
      await updateNote(n2.id, { title: 'Shopping list' });

      const results = await listNotes({ keyword: 'meeting' });
      expect(results).toHaveLength(1);
      expect(results[0].title).toBe('Meeting notes');
    });

    it('should filter by keyword in content', async () => {
      const n1 = await createNote();
      await updateNote(n1.id, { content: 'Discuss product roadmap' });
      const n2 = await createNote();
      await updateNote(n2.id, { content: 'Buy groceries' });

      const results = await listNotes({ keyword: 'roadmap' });
      expect(results).toHaveLength(1);
    });

    it('should filter by tags', async () => {
      const n1 = await createNote();
      await updateNote(n1.id, { tags: ['onboarding', 'pm'] });
      const n2 = await createNote();
      await updateNote(n2.id, { tags: ['personal'] });

      const results = await listNotes({ tags: ['onboarding'] });
      expect(results).toHaveLength(1);
    });

    it('should return empty array when no notes exist', async () => {
      const notes = await listNotes();
      expect(notes).toEqual([]);
    });
  });

  describe('addTag', () => {
    it('should add a tag to a note', async () => {
      const note = await createNote();
      await addTag(note.id, 'onboarding');

      const updated = await getNote(note.id);
      expect(updated!.tags).toEqual(['onboarding']);
    });

    it('should not add a duplicate tag', async () => {
      const note = await createNote();
      await addTag(note.id, 'pm');
      await addTag(note.id, 'pm');

      const updated = await getNote(note.id);
      expect(updated!.tags).toEqual(['pm']);
    });

    it('should allow up to 10 tags', async () => {
      const note = await createNote();
      for (let i = 0; i < 10; i++) {
        await addTag(note.id, `tag-${i}`);
      }

      const updated = await getNote(note.id);
      expect(updated!.tags).toHaveLength(10);
    });

    it('should reject adding an 11th tag', async () => {
      const note = await createNote();
      for (let i = 0; i < 10; i++) {
        await addTag(note.id, `tag-${i}`);
      }

      await expect(addTag(note.id, 'overflow')).rejects.toThrow(
        '每条笔记最多添加10个标签',
      );

      const updated = await getNote(note.id);
      expect(updated!.tags).toHaveLength(10);
    });

    it('should bump updatedAt when adding a tag', async () => {
      const note = await createNote();
      const originalUpdatedAt = note.updatedAt;

      await new Promise((r) => setTimeout(r, 10));
      await addTag(note.id, 'new-tag');

      const updated = await getNote(note.id);
      expect(updated!.updatedAt).not.toBe(originalUpdatedAt);
    });

    it('should throw for a non-existent note', async () => {
      await expect(addTag('non-existent', 'tag')).rejects.toThrow(
        'Note not found',
      );
    });
  });

  describe('removeTag', () => {
    it('should remove an existing tag', async () => {
      const note = await createNote();
      await addTag(note.id, 'pm');
      await addTag(note.id, 'onboarding');
      await removeTag(note.id, 'pm');

      const updated = await getNote(note.id);
      expect(updated!.tags).toEqual(['onboarding']);
    });

    it('should be a no-op when removing a tag that does not exist', async () => {
      const note = await createNote();
      await addTag(note.id, 'pm');
      await removeTag(note.id, 'nonexistent');

      const updated = await getNote(note.id);
      expect(updated!.tags).toEqual(['pm']);
    });

    it('should bump updatedAt when removing a tag', async () => {
      const note = await createNote();
      await addTag(note.id, 'temp');
      const afterAdd = await getNote(note.id);

      await new Promise((r) => setTimeout(r, 10));
      await removeTag(note.id, 'temp');

      const afterRemove = await getNote(note.id);
      expect(afterRemove!.updatedAt).not.toBe(afterAdd!.updatedAt);
    });

    it('should throw for a non-existent note', async () => {
      await expect(removeTag('non-existent', 'tag')).rejects.toThrow(
        'Note not found',
      );
    });
  });

  describe('searchNotes', () => {
    it('should return notes matching keyword in title (case-insensitive)', async () => {
      const n1 = await createNote();
      await updateNote(n1.id, { title: 'Product Roadmap' });
      const n2 = await createNote();
      await updateNote(n2.id, { title: 'Team Standup' });

      const results = await searchNotes('roadmap');
      expect(results).toHaveLength(1);
      expect(results[0].id).toBe(n1.id);
    });

    it('should return notes matching keyword in content', async () => {
      const n1 = await createNote();
      await updateNote(n1.id, { content: 'Discuss the quarterly OKR plan' });
      const n2 = await createNote();
      await updateNote(n2.id, { content: 'Buy coffee beans' });

      const results = await searchNotes('OKR');
      expect(results).toHaveLength(1);
      expect(results[0].id).toBe(n1.id);
    });

    it('should be case-insensitive', async () => {
      const n1 = await createNote();
      await updateNote(n1.id, { title: 'IMPORTANT Meeting' });

      const results = await searchNotes('important');
      expect(results).toHaveLength(1);
      expect(results[0].id).toBe(n1.id);
    });

    it('should not return deleted notes', async () => {
      const n1 = await createNote();
      await updateNote(n1.id, { title: 'Secret Note' });
      await deleteNote(n1.id);

      const results = await searchNotes('Secret');
      expect(results).toHaveLength(0);
    });

    it('should return empty array when no notes match', async () => {
      await createNote();
      const results = await searchNotes('nonexistent-keyword');
      expect(results).toEqual([]);
    });

    it('should return multiple matching notes', async () => {
      const n1 = await createNote();
      await updateNote(n1.id, { title: 'PM onboarding guide' });
      const n2 = await createNote();
      await updateNote(n2.id, { content: 'Onboarding checklist for new hires' });
      const n3 = await createNote();
      await updateNote(n3.id, { title: 'Unrelated note' });

      const results = await searchNotes('onboarding');
      expect(results).toHaveLength(2);
      const ids = results.map((r) => r.id);
      expect(ids).toContain(n1.id);
      expect(ids).toContain(n2.id);
    });
  });

  describe('listNotes - tag filtering', () => {
    it('should return only notes containing all specified tags', async () => {
      const n1 = await createNote();
      await updateNote(n1.id, { tags: ['pm', 'onboarding'] });
      const n2 = await createNote();
      await updateNote(n2.id, { tags: ['pm'] });
      const n3 = await createNote();
      await updateNote(n3.id, { tags: ['onboarding'] });

      const results = await listNotes({ tags: ['pm', 'onboarding'] });
      expect(results).toHaveLength(1);
      expect(results[0].id).toBe(n1.id);
    });

    it('should return all notes with a given tag', async () => {
      const n1 = await createNote();
      await updateNote(n1.id, { tags: ['pm'] });
      const n2 = await createNote();
      await updateNote(n2.id, { tags: ['pm', 'guide'] });
      const n3 = await createNote();
      await updateNote(n3.id, { tags: ['design'] });

      const results = await listNotes({ tags: ['pm'] });
      expect(results).toHaveLength(2);
      const ids = results.map((r) => r.id);
      expect(ids).toContain(n1.id);
      expect(ids).toContain(n2.id);
    });

    it('should not return deleted notes when filtering by tag', async () => {
      const n1 = await createNote();
      await updateNote(n1.id, { tags: ['pm'] });
      await deleteNote(n1.id);

      const results = await listNotes({ tags: ['pm'] });
      expect(results).toHaveLength(0);
    });
  });

  describe('cleanupTrash', () => {
    it('should permanently delete notes trashed more than 30 days ago', async () => {
      const note = await createNote();
      // Soft-delete, then backdate deletedAt to 31 days ago
      await deleteNote(note.id);
      const thirtyOneDaysAgo = new Date(
        Date.now() - 31 * 24 * 60 * 60 * 1000,
      ).toISOString();
      await db.notes.update(note.id, { deletedAt: thirtyOneDaysAgo });

      await cleanupTrash();

      const result = await getNote(note.id);
      expect(result).toBeUndefined();
    });

    it('should preserve notes trashed less than 30 days ago', async () => {
      const note = await createNote();
      await deleteNote(note.id);
      // deletedAt is "now", well within 30 days

      await cleanupTrash();

      const result = await getNote(note.id);
      expect(result).toBeDefined();
      expect(result!.isDeleted).toBe(true);
    });

    it('should not affect non-deleted notes', async () => {
      const note = await createNote();
      await updateNote(note.id, { title: 'Active note' });

      await cleanupTrash();

      const result = await getNote(note.id);
      expect(result).toBeDefined();
      expect(result!.title).toBe('Active note');
    });

    it('should delete multiple expired notes at once', async () => {
      const n1 = await createNote();
      const n2 = await createNote();
      const n3 = await createNote();

      await deleteNote(n1.id);
      await deleteNote(n2.id);
      await deleteNote(n3.id);

      const oldDate = new Date(
        Date.now() - 31 * 24 * 60 * 60 * 1000,
      ).toISOString();
      await db.notes.update(n1.id, { deletedAt: oldDate });
      await db.notes.update(n2.id, { deletedAt: oldDate });
      // n3 stays recent

      await cleanupTrash();

      expect(await getNote(n1.id)).toBeUndefined();
      expect(await getNote(n2.id)).toBeUndefined();
      expect(await getNote(n3.id)).toBeDefined();
    });

    it('should handle an empty trash gracefully', async () => {
      // No deleted notes at all
      await createNote();

      await cleanupTrash();

      const notes = await listNotes();
      expect(notes).toHaveLength(1);
    });

    it('should preserve a note trashed exactly 30 days ago', async () => {
      const note = await createNote();
      await deleteNote(note.id);
      // Use 30 days minus 1 minute to avoid flakiness from elapsed time between
      // setting deletedAt and the Date.now() call inside cleanupTrash.
      const just30Days = new Date(
        Date.now() - 30 * 24 * 60 * 60 * 1000 + 60_000,
      ).toISOString();
      await db.notes.update(note.id, { deletedAt: just30Days });

      await cleanupTrash();

      // At exactly 30 days the note should still be preserved (not "more than" 30 days)
      const result = await getNote(note.id);
      expect(result).toBeDefined();
    });
  });

  describe('serializeToMarkdown / deserializeFromMarkdown', () => {
    it('should serialize a heading to markdown', () => {
      const json = {
        type: 'doc',
        content: [
          {
            type: 'heading',
            attrs: { level: 1 },
            content: [{ type: 'text', text: 'Hello World' }],
          },
        ],
      };
      const md = serializeToMarkdown(json);
      expect(md).toContain('# Hello World');
    });

    it('should serialize a paragraph to markdown', () => {
      const json = {
        type: 'doc',
        content: [
          {
            type: 'paragraph',
            content: [{ type: 'text', text: 'Simple paragraph' }],
          },
        ],
      };
      const md = serializeToMarkdown(json);
      expect(md).toContain('Simple paragraph');
    });

    it('should serialize bold text', () => {
      const json = {
        type: 'doc',
        content: [
          {
            type: 'paragraph',
            content: [
              {
                type: 'text',
                marks: [{ type: 'bold' }],
                text: 'bold text',
              },
            ],
          },
        ],
      };
      const md = serializeToMarkdown(json);
      expect(md).toContain('**bold text**');
    });

    it('should serialize italic text', () => {
      const json = {
        type: 'doc',
        content: [
          {
            type: 'paragraph',
            content: [
              {
                type: 'text',
                marks: [{ type: 'italic' }],
                text: 'italic text',
              },
            ],
          },
        ],
      };
      const md = serializeToMarkdown(json);
      expect(md).toContain('*italic text*');
    });

    it('should serialize a bullet list', () => {
      const json = {
        type: 'doc',
        content: [
          {
            type: 'bulletList',
            content: [
              {
                type: 'listItem',
                content: [
                  {
                    type: 'paragraph',
                    content: [{ type: 'text', text: 'item one' }],
                  },
                ],
              },
              {
                type: 'listItem',
                content: [
                  {
                    type: 'paragraph',
                    content: [{ type: 'text', text: 'item two' }],
                  },
                ],
              },
            ],
          },
        ],
      };
      const md = serializeToMarkdown(json);
      expect(md).toContain('item one');
      expect(md).toContain('item two');
    });

    it('should deserialize markdown heading to JSONContent', () => {
      const json = deserializeFromMarkdown('# My Title');
      expect(json.type).toBe('doc');
      const heading = json.content?.find((n) => n.type === 'heading');
      expect(heading).toBeDefined();
      expect(heading!.content?.[0]?.text).toBe('My Title');
    });

    it('should deserialize markdown paragraph', () => {
      const json = deserializeFromMarkdown('Just a paragraph');
      expect(json.type).toBe('doc');
      const para = json.content?.find((n) => n.type === 'paragraph');
      expect(para).toBeDefined();
      expect(para!.content?.[0]?.text).toBe('Just a paragraph');
    });

    it('should round-trip a simple heading', () => {
      const original = {
        type: 'doc',
        content: [
          {
            type: 'heading',
            attrs: { level: 2 },
            content: [{ type: 'text', text: 'Round Trip' }],
          },
        ],
      };
      const md = serializeToMarkdown(original);
      const restored = deserializeFromMarkdown(md);
      const heading = restored.content?.find((n) => n.type === 'heading');
      expect(heading).toBeDefined();
      expect(heading!.attrs?.level).toBe(2);
      expect(heading!.content?.[0]?.text).toBe('Round Trip');
    });

    it('should round-trip bold and italic text', () => {
      const original = {
        type: 'doc',
        content: [
          {
            type: 'paragraph',
            content: [
              {
                type: 'text',
                marks: [{ type: 'bold' }],
                text: 'strong',
              },
              { type: 'text', text: ' and ' },
              {
                type: 'text',
                marks: [{ type: 'italic' }],
                text: 'emphasis',
              },
            ],
          },
        ],
      };
      const md = serializeToMarkdown(original);
      const restored = deserializeFromMarkdown(md);
      const para = restored.content?.find((n) => n.type === 'paragraph');
      expect(para).toBeDefined();
      const texts = para!.content!;
      const boldNode = texts.find(
        (t) => t.marks?.some((m) => m.type === 'bold'),
      );
      const italicNode = texts.find(
        (t) => t.marks?.some((m) => m.type === 'italic'),
      );
      expect(boldNode?.text).toBe('strong');
      expect(italicNode?.text).toBe('emphasis');
    });

    it('should handle empty content', () => {
      const json = { type: 'doc', content: [] };
      const md = serializeToMarkdown(json);
      expect(typeof md).toBe('string');
    });
  });

  describe('exportAsMarkdownFile', () => {
    let clickSpy: ReturnType<typeof vi.fn>;
    let createObjectURLMock: ReturnType<typeof vi.fn>;
    let revokeObjectURLMock: ReturnType<typeof vi.fn>;
    const originalCreateObjectURL = URL.createObjectURL;
    const originalRevokeObjectURL = URL.revokeObjectURL;

    beforeEach(() => {
      clickSpy = vi.fn();
      createObjectURLMock = vi.fn().mockReturnValue('blob:mock-url');
      revokeObjectURLMock = vi.fn();
      URL.createObjectURL = createObjectURLMock;
      URL.revokeObjectURL = revokeObjectURLMock;
    });

    afterEach(() => {
      URL.createObjectURL = originalCreateObjectURL;
      URL.revokeObjectURL = originalRevokeObjectURL;
      vi.restoreAllMocks();
    });

    it('should throw for a non-existent note', async () => {
      await expect(exportAsMarkdownFile('non-existent')).rejects.toThrow('Note not found');
    });

    it('should create a blob with the note content and trigger download', async () => {
      const note = await createNote();
      await updateNote(note.id, { title: 'My Note', content: '# Hello\n\nWorld' });

      vi.spyOn(document, 'createElement').mockImplementation((tag: string) => {
        if (tag === 'a') {
          return { click: clickSpy, href: '', download: '' } as unknown as HTMLAnchorElement;
        }
        return document.createElement(tag);
      });
      vi.spyOn(document.body, 'appendChild').mockImplementation((node) => node);
      vi.spyOn(document.body, 'removeChild').mockImplementation((node) => node);

      await exportAsMarkdownFile(note.id);

      expect(createObjectURLMock).toHaveBeenCalledOnce();
      const blob = createObjectURLMock.mock.calls[0][0] as Blob;
      expect(blob).toBeInstanceOf(Blob);
      expect(blob.type).toBe('text/markdown;charset=utf-8');
      const text = await blob.text();
      expect(text).toBe('# Hello\n\nWorld');

      expect(clickSpy).toHaveBeenCalledOnce();
      expect(revokeObjectURLMock).toHaveBeenCalledWith('blob:mock-url');
    });

    it('should use the note title as filename', async () => {
      const note = await createNote();
      await updateNote(note.id, { title: 'Product Roadmap', content: 'content' });

      let capturedDownload = '';
      vi.spyOn(document, 'createElement').mockImplementation((tag: string) => {
        if (tag === 'a') {
          const anchor = { click: clickSpy, href: '', download: '' };
          Object.defineProperty(anchor, 'download', {
            set(val: string) { capturedDownload = val; },
            get() { return capturedDownload; },
          });
          return anchor as unknown as HTMLAnchorElement;
        }
        return document.createElement(tag);
      });
      vi.spyOn(document.body, 'appendChild').mockImplementation((node) => node);
      vi.spyOn(document.body, 'removeChild').mockImplementation((node) => node);

      await exportAsMarkdownFile(note.id);

      expect(capturedDownload).toBe('Product Roadmap.md');
    });

    it('should use "untitled" as filename when title is empty', async () => {
      const note = await createNote();
      // title is '' by default

      let capturedDownload = '';
      vi.spyOn(document, 'createElement').mockImplementation((tag: string) => {
        if (tag === 'a') {
          const anchor = { click: clickSpy, href: '', download: '' };
          Object.defineProperty(anchor, 'download', {
            set(val: string) { capturedDownload = val; },
            get() { return capturedDownload; },
          });
          return anchor as unknown as HTMLAnchorElement;
        }
        return document.createElement(tag);
      });
      vi.spyOn(document.body, 'appendChild').mockImplementation((node) => node);
      vi.spyOn(document.body, 'removeChild').mockImplementation((node) => node);

      await exportAsMarkdownFile(note.id);

      expect(capturedDownload).toBe('untitled.md');
    });

    it('should use "untitled" as filename when title is whitespace only', async () => {
      const note = await createNote();
      await updateNote(note.id, { title: '   ' });

      let capturedDownload = '';
      vi.spyOn(document, 'createElement').mockImplementation((tag: string) => {
        if (tag === 'a') {
          const anchor = { click: clickSpy, href: '', download: '' };
          Object.defineProperty(anchor, 'download', {
            set(val: string) { capturedDownload = val; },
            get() { return capturedDownload; },
          });
          return anchor as unknown as HTMLAnchorElement;
        }
        return document.createElement(tag);
      });
      vi.spyOn(document.body, 'appendChild').mockImplementation((node) => node);
      vi.spyOn(document.body, 'removeChild').mockImplementation((node) => node);

      await exportAsMarkdownFile(note.id);

      expect(capturedDownload).toBe('untitled.md');
    });
  });
});
