import { describe, it, expect, beforeEach } from 'vitest';
import { db } from '../db/database';
import { buildIndex, getIndexMap } from './kbService';
import { searchKnowledge, globalSearch } from './searchService';
import { createNote, updateNote } from './noteService';
import type { KnowledgeEntry } from '../types/index';

/** Helper to create a KnowledgeEntry and build its index. */
async function addIndexedEntry(
  overrides: Partial<KnowledgeEntry> & { id: string },
): Promise<KnowledgeEntry> {
  const entry: KnowledgeEntry = {
    title: 'Test Entry',
    sourceFileId: 'file-1',
    sections: [
      { heading: 'Introduction', content: 'Welcome to the guide', level: 1, children: [] },
    ],
    summary: 'A test entry',
    rawText: 'Welcome to the guide',
    createdAt: new Date().toISOString(),
    metadata: { wordCount: 5, parseDate: new Date().toISOString() },
    ...overrides,
  };
  await db.knowledgeEntries.add(entry);
  await buildIndex(entry);
  return entry;
}

describe('SearchService', () => {
  beforeEach(async () => {
    await db.knowledgeEntries.clear();
    await db.files.clear();
    getIndexMap().clear();
  });

  // -------------------------------------------------------------------
  // searchKnowledge — basic behavior
  // -------------------------------------------------------------------
  describe('searchKnowledge', () => {
    it('should return empty array for empty keyword', async () => {
      const results = await searchKnowledge('');
      expect(results).toEqual([]);
    });

    it('should return empty array for whitespace-only keyword', async () => {
      const results = await searchKnowledge('   ');
      expect(results).toEqual([]);
    });

    it('should return empty array when no entries exist', async () => {
      const results = await searchKnowledge('hello');
      expect(results).toEqual([]);
    });

    it('should find an entry by exact keyword match in content', async () => {
      await addIndexedEntry({
        id: 'entry-1',
        title: 'Guide',
        sections: [
          { heading: 'Intro', content: 'Welcome to the onboarding guide', level: 1, children: [] },
        ],
      });

      const results = await searchKnowledge('Welcome');
      expect(results.length).toBeGreaterThan(0);
      expect(results[0].entryId).toBe('entry-1');
      expect(results[0].title).toBe('Guide');
    });

    it('should find an entry by keyword match in heading', async () => {
      await addIndexedEntry({
        id: 'entry-2',
        title: 'Setup Doc',
        sections: [
          { heading: 'Installation Steps', content: 'Run npm install', level: 1, children: [] },
        ],
      });

      const results = await searchKnowledge('Installation');
      expect(results.length).toBeGreaterThan(0);
      expect(results[0].entryId).toBe('entry-2');
    });

    it('should support fuzzy matching', async () => {
      await addIndexedEntry({
        id: 'entry-3',
        title: 'Architecture',
        sections: [
          { heading: 'Overview', content: 'Microservices architecture pattern', level: 1, children: [] },
        ],
      });

      // Fuzzy match: "Microservces" (missing 'i')
      const results = await searchKnowledge('Microservces');
      expect(results.length).toBeGreaterThan(0);
      expect(results[0].entryId).toBe('entry-3');
    });

    it('should return results with highlights array', async () => {
      await addIndexedEntry({
        id: 'entry-4',
        title: 'Highlights Test',
        sections: [
          { heading: 'Section', content: 'This is a test of highlighting functionality', level: 1, children: [] },
        ],
      });

      const results = await searchKnowledge('highlighting');
      expect(results.length).toBeGreaterThan(0);
      expect(results[0].highlights).toBeDefined();
      expect(Array.isArray(results[0].highlights)).toBe(true);
    });

    it('should return results with valid score', async () => {
      await addIndexedEntry({
        id: 'entry-5',
        title: 'Score Test',
        sections: [
          { heading: 'Data', content: 'Important data analysis results', level: 1, children: [] },
        ],
      });

      const results = await searchKnowledge('data');
      expect(results.length).toBeGreaterThan(0);
      expect(typeof results[0].score).toBe('number');
      expect(results[0].score).toBeGreaterThanOrEqual(0);
      expect(results[0].score).toBeLessThanOrEqual(1);
    });

    it('should sort results by relevance (lowest Fuse score first)', async () => {
      // Entry with exact match should score better
      await addIndexedEntry({
        id: 'exact-match',
        title: 'Exact',
        sections: [
          { heading: 'React', content: 'React is a JavaScript library', level: 1, children: [] },
        ],
      });

      // Entry with partial/fuzzy match
      await addIndexedEntry({
        id: 'partial-match',
        title: 'Partial',
        sections: [
          { heading: 'Reactive', content: 'Reactive programming paradigm overview', level: 1, children: [] },
        ],
      });

      const results = await searchKnowledge('React');
      expect(results.length).toBe(2);
      // Results should be sorted by score ascending
      expect(results[0].score).toBeLessThanOrEqual(results[1].score);
    });

    it('should not return entries that do not match', async () => {
      await addIndexedEntry({
        id: 'no-match',
        title: 'Unrelated',
        sections: [
          { heading: 'Cooking', content: 'How to make pasta', level: 1, children: [] },
        ],
      });

      const results = await searchKnowledge('quantum physics');
      expect(results).toHaveLength(0);
    });

    it('should search across multiple entries', async () => {
      await addIndexedEntry({
        id: 'multi-1',
        title: 'Doc A',
        sections: [
          { heading: 'API', content: 'REST API documentation', level: 1, children: [] },
        ],
      });

      await addIndexedEntry({
        id: 'multi-2',
        title: 'Doc B',
        sections: [
          { heading: 'API Guide', content: 'GraphQL API reference', level: 1, children: [] },
        ],
      });

      const results = await searchKnowledge('API');
      expect(results.length).toBe(2);
    });

    it('should skip entries without an index', async () => {
      // Add entry to DB but don't build index
      const entry: KnowledgeEntry = {
        id: 'no-index',
        title: 'No Index',
        sourceFileId: 'file-x',
        sections: [
          { heading: 'Test', content: 'Searchable content', level: 1, children: [] },
        ],
        summary: 'No index',
        rawText: 'Searchable content',
        createdAt: new Date().toISOString(),
        metadata: { wordCount: 2, parseDate: new Date().toISOString() },
      };
      await db.knowledgeEntries.add(entry);

      const results = await searchKnowledge('Searchable');
      expect(results).toHaveLength(0);
    });

    it('should include matchedText in results', async () => {
      await addIndexedEntry({
        id: 'text-entry',
        title: 'Text Test',
        sections: [
          { heading: 'Content', content: 'The quick brown fox jumps over the lazy dog', level: 1, children: [] },
        ],
      });

      const results = await searchKnowledge('fox');
      expect(results.length).toBeGreaterThan(0);
      expect(results[0].matchedText).toBeTruthy();
      expect(typeof results[0].matchedText).toBe('string');
    });

    it('should handle nested sections in search', async () => {
      await addIndexedEntry({
        id: 'nested-search',
        title: 'Nested',
        sections: [
          {
            heading: 'Parent',
            content: 'Parent content',
            level: 1,
            children: [
              { heading: 'Child', content: 'Unique nested keyword xylophone', level: 2, children: [] },
            ],
          },
        ],
      });

      const results = await searchKnowledge('xylophone');
      expect(results.length).toBeGreaterThan(0);
      expect(results[0].entryId).toBe('nested-search');
    });
  });

  // -------------------------------------------------------------------
  // globalSearch — merges notes and knowledge base results
  // -------------------------------------------------------------------
  describe('globalSearch', () => {
    beforeEach(async () => {
      await db.notes.clear();
    });

    it('should return empty array for empty keyword', async () => {
      const results = await globalSearch('');
      expect(results).toEqual([]);
    });

    it('should return empty array for whitespace-only keyword', async () => {
      const results = await globalSearch('   ');
      expect(results).toEqual([]);
    });

    it('should return note results with source="note"', async () => {
      const note = await createNote();
      await updateNote(note.id, { title: 'Meeting Notes', content: 'Discussed project roadmap' });

      const results = await globalSearch('roadmap');
      expect(results.length).toBeGreaterThan(0);

      const noteResult = results.find((r) => r.source === 'note');
      expect(noteResult).toBeDefined();
      expect(noteResult!.entryId).toBe(note.id);
      expect(noteResult!.source).toBe('note');
    });

    it('should return knowledge results with source="knowledge"', async () => {
      await addIndexedEntry({
        id: 'kb-global-1',
        title: 'Architecture Doc',
        sections: [
          { heading: 'Overview', content: 'System architecture overview', level: 1, children: [] },
        ],
      });

      const results = await globalSearch('architecture');
      expect(results.length).toBeGreaterThan(0);

      const kbResult = results.find((r) => r.source === 'knowledge');
      expect(kbResult).toBeDefined();
      expect(kbResult!.entryId).toBe('kb-global-1');
      expect(kbResult!.source).toBe('knowledge');
    });

    it('should merge results from both notes and knowledge base', async () => {
      // Create a note with matching content
      const note = await createNote();
      await updateNote(note.id, { title: 'API Notes', content: 'Notes about the API design' });

      // Create a knowledge entry with matching content
      await addIndexedEntry({
        id: 'kb-api',
        title: 'API Reference',
        sections: [
          { heading: 'Endpoints', content: 'REST API endpoint documentation', level: 1, children: [] },
        ],
      });

      const results = await globalSearch('API');
      expect(results.length).toBeGreaterThanOrEqual(2);

      const sources = results.map((r) => r.source);
      expect(sources).toContain('note');
      expect(sources).toContain('knowledge');
    });

    it('should sort merged results by score ascending', async () => {
      const note = await createNote();
      await updateNote(note.id, { title: 'Design', content: 'Design patterns and principles' });

      await addIndexedEntry({
        id: 'kb-design',
        title: 'Design System',
        sections: [
          { heading: 'Colors', content: 'Design system color palette', level: 1, children: [] },
        ],
      });

      const results = await globalSearch('Design');
      expect(results.length).toBeGreaterThanOrEqual(2);

      for (let i = 1; i < results.length; i++) {
        expect(results[i].score).toBeGreaterThanOrEqual(results[i - 1].score);
      }
    });

    it('should include matchedText and highlights for note results', async () => {
      const note = await createNote();
      await updateNote(note.id, { title: 'Test', content: 'This contains the keyword searchable in the middle' });

      const results = await globalSearch('searchable');
      const noteResult = results.find((r) => r.source === 'note');
      expect(noteResult).toBeDefined();
      expect(noteResult!.matchedText).toBeTruthy();
      expect(noteResult!.highlights.length).toBeGreaterThan(0);
      expect(noteResult!.highlights[0]).toHaveProperty('start');
      expect(noteResult!.highlights[0]).toHaveProperty('end');
    });

    it('should score title matches higher than content-only matches for notes', async () => {
      const titleNote = await createNote();
      await updateNote(titleNote.id, { title: 'Onboarding Guide', content: 'Some content' });

      const contentNote = await createNote();
      await updateNote(contentNote.id, { title: 'Random Title', content: 'This is about onboarding process' });

      const results = await globalSearch('onboarding');
      const titleResult = results.find((r) => r.entryId === titleNote.id);
      const contentResult = results.find((r) => r.entryId === contentNote.id);

      expect(titleResult).toBeDefined();
      expect(contentResult).toBeDefined();
      expect(titleResult!.score).toBeLessThan(contentResult!.score);
    });

    it('should return empty when no matches in either source', async () => {
      const note = await createNote();
      await updateNote(note.id, { title: 'Hello', content: 'World' });

      await addIndexedEntry({
        id: 'kb-unrelated',
        title: 'Cooking',
        sections: [
          { heading: 'Recipe', content: 'How to make pasta', level: 1, children: [] },
        ],
      });

      const results = await globalSearch('quantum');
      expect(results).toHaveLength(0);
    });

    it('should not include deleted notes in results', async () => {
      const note = await createNote();
      await updateNote(note.id, { title: 'Deleted Note', content: 'This note has secret keyword' });
      // Soft-delete the note
      await db.notes.update(note.id, { isDeleted: true, deletedAt: new Date().toISOString() });

      const results = await globalSearch('secret');
      const noteResults = results.filter((r) => r.source === 'note');
      expect(noteResults).toHaveLength(0);
    });
  });
});
