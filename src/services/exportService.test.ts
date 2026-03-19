import { describe, it, expect, beforeEach } from 'vitest';
import { db } from '../db/database';
import { exportAll, importAll, validateImportData } from './exportService';
import type { Note, KnowledgeEntry, ExportData } from '../types';

/** Helper to create a valid Note object. */
function makeNote(overrides: Partial<Note> = {}): Note {
  const now = new Date().toISOString();
  return {
    id: crypto.randomUUID(),
    title: 'Test Note',
    content: '# Hello',
    tags: ['onboarding'],
    createdAt: now,
    updatedAt: now,
    isDeleted: false,
    ...overrides,
  };
}

/** Helper to create a valid KnowledgeEntry object. */
function makeEntry(overrides: Partial<KnowledgeEntry> = {}): KnowledgeEntry {
  const now = new Date().toISOString();
  return {
    id: crypto.randomUUID(),
    title: 'Test Entry',
    sourceFileId: crypto.randomUUID(),
    sections: [{ heading: 'Intro', content: 'Hello world', level: 1, children: [] }],
    summary: 'A test entry',
    rawText: 'Hello world',
    createdAt: now,
    metadata: { wordCount: 2, parseDate: now },
    ...overrides,
  };
}

describe('ExportService', () => {
  beforeEach(async () => {
    await db.notes.clear();
    await db.knowledgeEntries.clear();
  });

  describe('exportAll', () => {
    it('should export an empty dataset', async () => {
      const blob = await exportAll();
      const text = await blob.text();
      const data: ExportData = JSON.parse(text);

      expect(data.version).toBe('1.0');
      expect(data.exportDate).toBeDefined();
      expect(data.notes).toEqual([]);
      expect(data.knowledgeEntries).toEqual([]);
    });

    it('should export notes and knowledge entries', async () => {
      const note = makeNote();
      const entry = makeEntry();
      await db.notes.add(note);
      await db.knowledgeEntries.add(entry);

      const blob = await exportAll();
      const text = await blob.text();
      const data: ExportData = JSON.parse(text);

      expect(data.notes).toHaveLength(1);
      expect(data.notes[0].id).toBe(note.id);
      expect(data.knowledgeEntries).toHaveLength(1);
      expect(data.knowledgeEntries[0].id).toBe(entry.id);
    });

    it('should return a Blob with application/json type', async () => {
      const blob = await exportAll();
      expect(blob.type).toBe('application/json');
    });
  });

  describe('importAll', () => {
    it('should import notes and knowledge entries from a valid file', async () => {
      const note = makeNote();
      const entry = makeEntry();
      const exportData: ExportData = {
        version: '1.0',
        exportDate: new Date().toISOString(),
        notes: [note],
        knowledgeEntries: [entry],
      };

      const file = new File([JSON.stringify(exportData)], 'backup.json', { type: 'application/json' });
      await importAll(file);

      const notes = await db.notes.toArray();
      const entries = await db.knowledgeEntries.toArray();
      expect(notes).toHaveLength(1);
      expect(notes[0].id).toBe(note.id);
      expect(entries).toHaveLength(1);
      expect(entries[0].id).toBe(entry.id);
    });

    it('should clear existing data before importing', async () => {
      await db.notes.add(makeNote());
      await db.knowledgeEntries.add(makeEntry());

      const newNote = makeNote({ title: 'Imported' });
      const exportData: ExportData = {
        version: '1.0',
        exportDate: new Date().toISOString(),
        notes: [newNote],
        knowledgeEntries: [],
      };

      const file = new File([JSON.stringify(exportData)], 'backup.json');
      await importAll(file);

      const notes = await db.notes.toArray();
      expect(notes).toHaveLength(1);
      expect(notes[0].title).toBe('Imported');
      const entries = await db.knowledgeEntries.toArray();
      expect(entries).toHaveLength(0);
    });

    it('should throw on invalid JSON', async () => {
      const file = new File(['not json'], 'bad.json');
      await expect(importAll(file)).rejects.toThrow('导入文件格式无效');
    });

    it('should throw on structurally invalid data', async () => {
      const file = new File([JSON.stringify({ foo: 'bar' })], 'bad.json');
      await expect(importAll(file)).rejects.toThrow('导入文件格式无效');
    });
  });

  describe('validateImportData', () => {
    it('should accept valid ExportData', () => {
      const data: ExportData = {
        version: '1.0',
        exportDate: new Date().toISOString(),
        notes: [makeNote()],
        knowledgeEntries: [makeEntry()],
      };
      expect(validateImportData(data)).toBe(true);
    });

    it('should accept empty arrays', () => {
      const data: ExportData = {
        version: '1.0',
        exportDate: new Date().toISOString(),
        notes: [],
        knowledgeEntries: [],
      };
      expect(validateImportData(data)).toBe(true);
    });

    it('should reject null', () => {
      expect(validateImportData(null)).toBe(false);
    });

    it('should reject non-object', () => {
      expect(validateImportData('string')).toBe(false);
      expect(validateImportData(42)).toBe(false);
    });

    it('should reject missing version', () => {
      expect(validateImportData({ exportDate: '', notes: [], knowledgeEntries: [] })).toBe(false);
    });

    it('should reject missing exportDate', () => {
      expect(validateImportData({ version: '1.0', notes: [], knowledgeEntries: [] })).toBe(false);
    });

    it('should reject missing notes array', () => {
      expect(validateImportData({ version: '1.0', exportDate: '', knowledgeEntries: [] })).toBe(false);
    });

    it('should reject missing knowledgeEntries array', () => {
      expect(validateImportData({ version: '1.0', exportDate: '', notes: [] })).toBe(false);
    });

    it('should reject notes with invalid structure', () => {
      const data = {
        version: '1.0',
        exportDate: '',
        notes: [{ id: 123 }], // id should be string
        knowledgeEntries: [],
      };
      expect(validateImportData(data)).toBe(false);
    });

    it('should reject knowledge entries with invalid structure', () => {
      const data = {
        version: '1.0',
        exportDate: '',
        notes: [],
        knowledgeEntries: [{ id: 'x' }], // missing required fields
      };
      expect(validateImportData(data)).toBe(false);
    });
  });
});
