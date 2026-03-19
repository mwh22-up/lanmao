import { describe, it, expect, beforeEach } from 'vitest';
import { db } from '../db/database';
import {
  addDocument,
  getDocument,
  listDocuments,
  deleteDocument,
  buildIndex,
  rebuildAllIndexes,
  getIndexMap,
  flattenSections,
  serializeEntry,
  deserializeEntry,
} from './kbService';
import type { KnowledgeEntry, DocumentSection } from '../types/index';

/** Helper to create a text File. */
function makeTextFile(name: string, content: string): File {
  return new File([content], name, { type: 'text/plain' });
}

describe('KBService', () => {
  beforeEach(async () => {
    await db.knowledgeEntries.clear();
    await db.files.clear();
    getIndexMap().clear();
  });

  // -------------------------------------------------------------------
  // addDocument
  // -------------------------------------------------------------------
  describe('addDocument', () => {
    it('should parse a text file and store a KnowledgeEntry', async () => {
      const file = makeTextFile('notes.txt', '# Intro\nHello world');
      const entry = await addDocument(file);

      expect(entry.id).toBeTruthy();
      expect(entry.title).toBe('notes');
      expect(entry.sourceFileId).toBeTruthy();
      expect(entry.sections.length).toBeGreaterThan(0);
      expect(entry.rawText).toContain('Hello world');
      expect(entry.summary).toBeTruthy();
      expect(entry.createdAt).toBeTruthy();
      expect(entry.metadata.wordCount).toBeGreaterThan(0);
      expect(entry.metadata.parseDate).toBeTruthy();
    });

    it('should store the file in db.files with parseStatus completed', async () => {
      const file = makeTextFile('doc.txt', 'Some content');
      const entry = await addDocument(file);

      const storedFile = await db.files.get(entry.sourceFileId);
      expect(storedFile).toBeDefined();
      expect(storedFile!.name).toBe('doc.txt');
      expect(storedFile!.parseStatus).toBe('completed');
      expect(storedFile!.parseError).toBeUndefined();
    });

    it('should store the KnowledgeEntry in db.knowledgeEntries', async () => {
      const file = makeTextFile('test.txt', 'Test content');
      const entry = await addDocument(file);

      const stored = await db.knowledgeEntries.get(entry.id);
      expect(stored).toBeDefined();
      expect(stored!.title).toBe('test');
    });

    it('should set parseStatus to failed when parsing fails', async () => {
      const file = makeTextFile('empty.txt', '');

      await expect(addDocument(file)).rejects.toThrow();

      const files = await db.files.toArray();
      expect(files).toHaveLength(1);
      expect(files[0].parseStatus).toBe('failed');
      expect(files[0].parseError).toBeTruthy();
    });

    it('should not create a KnowledgeEntry when parsing fails', async () => {
      const file = makeTextFile('empty.txt', '   ');

      await expect(addDocument(file)).rejects.toThrow();

      const entries = await db.knowledgeEntries.toArray();
      expect(entries).toHaveLength(0);
    });

    it('should store file metadata correctly', async () => {
      const content = 'Hello world content';
      const file = makeTextFile('meta.txt', content);
      const entry = await addDocument(file);

      const storedFile = await db.files.get(entry.sourceFileId);
      expect(storedFile!.size).toBe(file.size);
      expect(storedFile!.type).toBe('text/plain');
      expect(storedFile!.uploadedAt).toBeTruthy();
    });
  });

  // -------------------------------------------------------------------
  // getDocument
  // -------------------------------------------------------------------
  describe('getDocument', () => {
    it('should return a stored KnowledgeEntry by ID', async () => {
      const file = makeTextFile('get.txt', 'Get test');
      const entry = await addDocument(file);

      const result = await getDocument(entry.id);
      expect(result).toBeDefined();
      expect(result!.id).toBe(entry.id);
      expect(result!.title).toBe('get');
    });

    it('should return undefined for non-existent ID', async () => {
      const result = await getDocument('non-existent-id');
      expect(result).toBeUndefined();
    });
  });

  // -------------------------------------------------------------------
  // listDocuments
  // -------------------------------------------------------------------
  describe('listDocuments', () => {
    it('should return an empty array when no documents exist', async () => {
      const result = await listDocuments();
      expect(result).toEqual([]);
    });

    it('should return all stored KnowledgeEntries', async () => {
      await addDocument(makeTextFile('a.txt', 'Content A'));
      await addDocument(makeTextFile('b.txt', 'Content B'));

      const result = await listDocuments();
      expect(result).toHaveLength(2);
      const titles = result.map((e) => e.title).sort();
      expect(titles).toEqual(['a', 'b']);
    });
  });

  // -------------------------------------------------------------------
  // deleteDocument
  // -------------------------------------------------------------------
  describe('deleteDocument', () => {
    it('should delete both KnowledgeEntry and associated StoredFile', async () => {
      const file = makeTextFile('del.txt', 'Delete me');
      const entry = await addDocument(file);

      await deleteDocument(entry.id);

      const deletedEntry = await db.knowledgeEntries.get(entry.id);
      expect(deletedEntry).toBeUndefined();

      const deletedFile = await db.files.get(entry.sourceFileId);
      expect(deletedFile).toBeUndefined();
    });

    it('should not throw when deleting a non-existent document', async () => {
      await expect(deleteDocument('non-existent')).resolves.not.toThrow();
    });

    it('should not affect other documents when deleting one', async () => {
      const entry1 = await addDocument(makeTextFile('keep.txt', 'Keep'));
      const entry2 = await addDocument(makeTextFile('remove.txt', 'Remove'));

      await deleteDocument(entry2.id);

      const remaining = await listDocuments();
      expect(remaining).toHaveLength(1);
      expect(remaining[0].id).toBe(entry1.id);

      // The kept file should still exist
      const keptFile = await db.files.get(entry1.sourceFileId);
      expect(keptFile).toBeDefined();
    });
  });

  // -------------------------------------------------------------------
  // flattenSections
  // -------------------------------------------------------------------
  describe('flattenSections', () => {
    it('should flatten a flat list of sections', () => {
      const sections: DocumentSection[] = [
        { heading: 'A', content: 'Content A', level: 1, children: [] },
        { heading: 'B', content: 'Content B', level: 1, children: [] },
      ];
      const result = flattenSections(sections);
      expect(result).toHaveLength(2);
      expect(result[0]).toEqual({ heading: 'A', content: 'Content A', level: 1 });
      expect(result[1]).toEqual({ heading: 'B', content: 'Content B', level: 1 });
    });

    it('should flatten nested sections recursively', () => {
      const sections: DocumentSection[] = [
        {
          heading: 'Parent',
          content: 'Parent content',
          level: 1,
          children: [
            {
              heading: 'Child',
              content: 'Child content',
              level: 2,
              children: [
                { heading: 'Grandchild', content: 'GC content', level: 3, children: [] },
              ],
            },
          ],
        },
      ];
      const result = flattenSections(sections);
      expect(result).toHaveLength(3);
      expect(result[0].heading).toBe('Parent');
      expect(result[1].heading).toBe('Child');
      expect(result[2].heading).toBe('Grandchild');
    });

    it('should return an empty array for empty input', () => {
      expect(flattenSections([])).toEqual([]);
    });
  });

  // -------------------------------------------------------------------
  // buildIndex
  // -------------------------------------------------------------------
  describe('buildIndex', () => {
    it('should create a Fuse index for an entry', async () => {
      const entry: KnowledgeEntry = {
        id: 'test-entry-1',
        title: 'Test Entry',
        sourceFileId: 'file-1',
        sections: [
          { heading: 'Introduction', content: 'Welcome to the guide', level: 1, children: [] },
          { heading: 'Setup', content: 'Install dependencies', level: 1, children: [] },
        ],
        summary: 'A test entry',
        rawText: 'Welcome to the guide. Install dependencies.',
        createdAt: new Date().toISOString(),
        metadata: { wordCount: 7, parseDate: new Date().toISOString() },
      };

      await buildIndex(entry);

      const map = getIndexMap();
      expect(map.has('test-entry-1')).toBe(true);

      // The Fuse instance should be searchable
      const fuse = map.get('test-entry-1')!;
      const results = fuse.search('Welcome');
      expect(results.length).toBeGreaterThan(0);
      expect(results[0].item.content).toContain('Welcome');
    });

    it('should index nested sections', async () => {
      const entry: KnowledgeEntry = {
        id: 'nested-entry',
        title: 'Nested',
        sourceFileId: 'file-2',
        sections: [
          {
            heading: 'Top',
            content: 'Top level',
            level: 1,
            children: [
              { heading: 'Sub', content: 'Unique nested content', level: 2, children: [] },
            ],
          },
        ],
        summary: 'Nested test',
        rawText: 'Top level. Unique nested content.',
        createdAt: new Date().toISOString(),
        metadata: { wordCount: 6, parseDate: new Date().toISOString() },
      };

      await buildIndex(entry);

      const fuse = getIndexMap().get('nested-entry')!;
      const results = fuse.search('Unique nested');
      expect(results.length).toBeGreaterThan(0);
    });

    it('should overwrite an existing index for the same entry', async () => {
      const entry: KnowledgeEntry = {
        id: 'overwrite-entry',
        title: 'V1',
        sourceFileId: 'file-3',
        sections: [
          { heading: 'Dinosaur', content: 'Tyrannosaurus rex', level: 1, children: [] },
        ],
        summary: 'V1',
        rawText: 'Tyrannosaurus rex',
        createdAt: new Date().toISOString(),
        metadata: { wordCount: 2, parseDate: new Date().toISOString() },
      };

      await buildIndex(entry);

      // Update sections and rebuild
      const updated: KnowledgeEntry = {
        ...entry,
        sections: [
          { heading: 'Astronomy', content: 'Supernova explosion', level: 1, children: [] },
        ],
        rawText: 'Supernova explosion',
      };
      await buildIndex(updated);

      const fuse = getIndexMap().get('overwrite-entry')!;
      const oldResults = fuse.search('Tyrannosaurus');
      const newResults = fuse.search('Supernova');
      expect(oldResults).toHaveLength(0);
      expect(newResults.length).toBeGreaterThan(0);
    });
  });

  // -------------------------------------------------------------------
  // rebuildAllIndexes
  // -------------------------------------------------------------------
  describe('rebuildAllIndexes', () => {
    it('should build indexes for all entries in the database', async () => {
      // Add two documents via addDocument (which stores them in DB)
      await addDocument(makeTextFile('alpha.txt', '# Alpha\nAlpha content here'));
      await addDocument(makeTextFile('beta.txt', '# Beta\nBeta content here'));

      // Clear any indexes that might exist
      getIndexMap().clear();
      expect(getIndexMap().size).toBe(0);

      await rebuildAllIndexes();

      expect(getIndexMap().size).toBe(2);
    });

    it('should clear old indexes before rebuilding', async () => {
      // Manually set a stale index
      const staleEntry: KnowledgeEntry = {
        id: 'stale-id',
        title: 'Stale',
        sourceFileId: 'x',
        sections: [{ heading: 'S', content: 'C', level: 1, children: [] }],
        summary: 'S',
        rawText: 'C',
        createdAt: new Date().toISOString(),
        metadata: { wordCount: 1, parseDate: new Date().toISOString() },
      };
      await buildIndex(staleEntry);
      expect(getIndexMap().has('stale-id')).toBe(true);

      // rebuildAllIndexes should clear the stale entry (it's not in DB)
      await rebuildAllIndexes();
      expect(getIndexMap().has('stale-id')).toBe(false);
    });

    it('should produce an empty map when no entries exist', async () => {
      await rebuildAllIndexes();
      expect(getIndexMap().size).toBe(0);
    });
  });

  // -------------------------------------------------------------------
  // serializeEntry / deserializeEntry
  // -------------------------------------------------------------------
  describe('serializeEntry & deserializeEntry', () => {
    const sampleEntry: KnowledgeEntry = {
      id: 'entry-1',
      title: 'Test Document',
      sourceFileId: 'file-1',
      sections: [
        {
          heading: 'Intro',
          content: 'Welcome',
          level: 1,
          children: [
            { heading: 'Sub', content: 'Details', level: 2, children: [] },
          ],
        },
      ],
      summary: 'A test document summary',
      rawText: 'Welcome. Details.',
      createdAt: '2025-01-15T10:00:00.000Z',
      metadata: { wordCount: 3, parseDate: '2025-01-15T10:00:00.000Z' },
    };

    it('should round-trip a KnowledgeEntry through serialize/deserialize', () => {
      const json = serializeEntry(sampleEntry);
      const restored = deserializeEntry(json);
      expect(restored).toEqual(sampleEntry);
    });

    it('should produce valid JSON from serializeEntry', () => {
      const json = serializeEntry(sampleEntry);
      expect(() => JSON.parse(json)).not.toThrow();
    });

    it('should preserve optional metadata.pageCount through round-trip', () => {
      const entryWithPages: KnowledgeEntry = {
        ...sampleEntry,
        metadata: { ...sampleEntry.metadata, pageCount: 5 },
      };
      const json = serializeEntry(entryWithPages);
      const restored = deserializeEntry(json);
      expect(restored.metadata.pageCount).toBe(5);
    });

    it('should throw on invalid JSON string', () => {
      expect(() => deserializeEntry('not json')).toThrow('Invalid JSON string');
    });

    it('should throw when JSON is not an object', () => {
      expect(() => deserializeEntry('"just a string"')).toThrow('expected an object');
      expect(() => deserializeEntry('[]')).toThrow('expected an object');
      expect(() => deserializeEntry('null')).toThrow('expected an object');
    });

    it('should throw when required string fields are missing', () => {
      const incomplete = { id: 'x' };
      expect(() => deserializeEntry(JSON.stringify(incomplete))).toThrow('missing or invalid field');
    });

    it('should throw when sections is not an array', () => {
      const bad = { ...sampleEntry, sections: 'not-array' };
      expect(() => deserializeEntry(JSON.stringify(bad))).toThrow('"sections" must be an array');
    });

    it('should throw when metadata is missing', () => {
      const { metadata, ...noMeta } = sampleEntry;
      expect(() => deserializeEntry(JSON.stringify(noMeta))).toThrow('"metadata" must be an object');
    });

    it('should throw when metadata.wordCount is not a number', () => {
      const bad = { ...sampleEntry, metadata: { wordCount: 'ten', parseDate: '2025-01-01' } };
      expect(() => deserializeEntry(JSON.stringify(bad))).toThrow('metadata.wordCount must be a number');
    });

    it('should throw when metadata.parseDate is not a string', () => {
      const bad = { ...sampleEntry, metadata: { wordCount: 3, parseDate: 123 } };
      expect(() => deserializeEntry(JSON.stringify(bad))).toThrow('metadata.parseDate must be a string');
    });
  });
});
