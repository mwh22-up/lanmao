import { describe, it, expect } from 'vitest';
import type {
  Note,
  KnowledgeEntry,
  StoredFile,
  NoteFilter,
  ParsedDocument,
  DocumentSection,
  SearchResult,
  GlobalSearchResult,
  ExportData,
  HighlightRange,
} from './index';

describe('Core TypeScript types', () => {
  it('should create a valid Note object', () => {
    const note: Note = {
      id: '1',
      title: 'Test Note',
      content: '# Hello',
      tags: ['onboarding'],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      isDeleted: false,
    };
    expect(note.id).toBe('1');
    expect(note.tags).toHaveLength(1);
    expect(note.isDeleted).toBe(false);
    expect(note.deletedAt).toBeUndefined();
  });

  it('should create a valid KnowledgeEntry object', () => {
    const entry: KnowledgeEntry = {
      id: 'k1',
      title: 'Product Spec',
      sourceFileId: 'f1',
      sections: [{ heading: 'Intro', content: 'text', level: 1, children: [] }],
      summary: 'A product spec document.',
      rawText: 'Intro text',
      createdAt: new Date().toISOString(),
      metadata: { wordCount: 2, parseDate: new Date().toISOString() },
    };
    expect(entry.sections).toHaveLength(1);
    expect(entry.metadata.wordCount).toBe(2);
  });

  it('should create a valid StoredFile object', () => {
    const file: StoredFile = {
      id: 'f1',
      name: 'spec.pdf',
      type: 'application/pdf',
      size: 1024,
      data: new ArrayBuffer(0),
      uploadedAt: new Date().toISOString(),
      parseStatus: 'pending',
    };
    expect(file.parseStatus).toBe('pending');
    expect(file.parseError).toBeUndefined();
  });

  it('should create a valid GlobalSearchResult', () => {
    const result: GlobalSearchResult = {
      entryId: 'e1',
      title: 'Result',
      matchedText: 'some matched text',
      highlights: [{ start: 5, end: 12 }],
      score: 0.95,
      source: 'knowledge',
    };
    expect(result.source).toBe('knowledge');
    expect(result.highlights[0].start).toBe(5);
  });

  it('should create a valid ExportData object', () => {
    const data: ExportData = {
      version: '1.0',
      exportDate: new Date().toISOString(),
      notes: [],
      knowledgeEntries: [],
    };
    expect(data.version).toBe('1.0');
    expect(data.notes).toHaveLength(0);
  });
});
