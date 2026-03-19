/**
 * Knowledge base service — manages document upload, parsing, storage, and retrieval.
 *
 * Validates: Requirements 4.3, 4.4, 5.1, 5.5
 */

import Fuse from 'fuse.js';
import { db } from '../db/database';
import { parseFile } from './parserService';
import type { KnowledgeEntry, DocumentSection, StoredFile } from '../types/index';

/** A flattened section record used for Fuse.js indexing. */
export interface IndexedSection {
  heading: string;
  content: string;
  level: number;
}

/** Module-level map holding a Fuse.js index per KnowledgeEntry ID. */
const indexMap = new Map<string, Fuse<IndexedSection>>();

/**
 * Flatten a tree of DocumentSections into a flat array for indexing.
 */
export function flattenSections(sections: DocumentSection[]): IndexedSection[] {
  const result: IndexedSection[] = [];
  for (const section of sections) {
    result.push({ heading: section.heading, content: section.content, level: section.level });
    if (section.children && section.children.length > 0) {
      result.push(...flattenSections(section.children));
    }
  }
  return result;
}

/**
 * Build (or rebuild) the Fuse.js search index for a single KnowledgeEntry.
 */
export async function buildIndex(entry: KnowledgeEntry): Promise<void> {
  const items = flattenSections(entry.sections);
  const fuse = new Fuse(items, {
    keys: ['heading', 'content'],
    includeMatches: true,
    threshold: 0.4,
  });
  indexMap.set(entry.id, fuse);
}

/**
 * Clear all indexes and rebuild from every entry in the database.
 */
export async function rebuildAllIndexes(): Promise<void> {
  indexMap.clear();
  const entries = await db.knowledgeEntries.toArray();
  for (const entry of entries) {
    await buildIndex(entry);
  }
}

/**
 * Return the module-level index map (for use by SearchService).
 */
export function getIndexMap(): Map<string, Fuse<IndexedSection>> {
  return indexMap;
}

/**
 * Upload a file, parse it, and store the resulting KnowledgeEntry.
 *
 * Flow:
 * 1. Store file in db.files with parseStatus='pending'
 * 2. Update parseStatus to 'parsing'
 * 3. Call parseFile from parserService
 * 4. Create a KnowledgeEntry from the ParsedDocument
 * 5. Store the KnowledgeEntry in db.knowledgeEntries
 * 6. Update file parseStatus to 'completed'
 * 7. On failure, set parseStatus to 'failed' with parseError
 */
export async function addDocument(file: File): Promise<KnowledgeEntry> {
  // 1. Store the file with parseStatus='pending'
  const storedFile: StoredFile = {
    id: crypto.randomUUID(),
    name: file.name,
    type: file.type,
    size: file.size,
    data: await file.arrayBuffer(),
    uploadedAt: new Date().toISOString(),
    parseStatus: 'pending',
  };
  await db.files.add(storedFile);

  // 2. Update parseStatus to 'parsing'
  await db.files.update(storedFile.id, { parseStatus: 'parsing' });

  try {
    // 3. Call parseFile
    const parsed = await parseFile(file);

    // 4. Create KnowledgeEntry from ParsedDocument
    const entry: KnowledgeEntry = {
      id: crypto.randomUUID(),
      title: parsed.title,
      sourceFileId: storedFile.id,
      sections: parsed.sections,
      summary: parsed.summary,
      rawText: parsed.rawText,
      createdAt: new Date().toISOString(),
      metadata: parsed.metadata,
    };

    // 5. Store the KnowledgeEntry
    await db.knowledgeEntries.add(entry);

    // 6. Update file parseStatus to 'completed'
    await db.files.update(storedFile.id, { parseStatus: 'completed' });

    return entry;
  } catch (error: any) {
    // 7. On failure, set parseStatus to 'failed' with parseError
    await db.files.update(storedFile.id, {
      parseStatus: 'failed',
      parseError: error?.message ?? 'Unknown parsing error',
    });
    throw error;
  }
}

/**
 * Retrieve a single KnowledgeEntry by ID.
 */
export async function getDocument(id: string): Promise<KnowledgeEntry | undefined> {
  return db.knowledgeEntries.get(id);
}

/**
 * List all KnowledgeEntries.
 */
export async function listDocuments(): Promise<KnowledgeEntry[]> {
  return db.knowledgeEntries.toArray();
}

/**
 * Delete a KnowledgeEntry and its associated StoredFile.
 */
export async function deleteDocument(id: string): Promise<void> {
  const entry = await db.knowledgeEntries.get(id);
  if (entry) {
    await db.files.delete(entry.sourceFileId);
    await db.knowledgeEntries.delete(id);
  }
}

/**
 * Serialize a KnowledgeEntry to a JSON string.
 *
 * Validates: Requirements 5.8
 */
export function serializeEntry(entry: KnowledgeEntry): string {
  return JSON.stringify(entry);
}

/**
 * Deserialize a JSON string into a KnowledgeEntry, validating the structure.
 *
 * Validates: Requirements 5.9, 5.10
 */
export function deserializeEntry(json: string): KnowledgeEntry {
  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch {
    throw new Error('Invalid JSON string');
  }

  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    throw new Error('Invalid KnowledgeEntry: expected an object');
  }

  const obj = parsed as Record<string, unknown>;

  // Validate required string fields
  const requiredStrings = ['id', 'title', 'sourceFileId', 'summary', 'rawText', 'createdAt'] as const;
  for (const field of requiredStrings) {
    if (typeof obj[field] !== 'string') {
      throw new Error(`Invalid KnowledgeEntry: missing or invalid field "${field}"`);
    }
  }

  // Validate sections array
  if (!Array.isArray(obj.sections)) {
    throw new Error('Invalid KnowledgeEntry: "sections" must be an array');
  }

  // Validate metadata
  if (typeof obj.metadata !== 'object' || obj.metadata === null || Array.isArray(obj.metadata)) {
    throw new Error('Invalid KnowledgeEntry: "metadata" must be an object');
  }
  const meta = obj.metadata as Record<string, unknown>;
  if (typeof meta.wordCount !== 'number') {
    throw new Error('Invalid KnowledgeEntry: metadata.wordCount must be a number');
  }
  if (typeof meta.parseDate !== 'string') {
    throw new Error('Invalid KnowledgeEntry: metadata.parseDate must be a string');
  }

  return parsed as KnowledgeEntry;
}
