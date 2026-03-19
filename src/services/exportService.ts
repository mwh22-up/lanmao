/**
 * ExportService — data export/import for backup and migration.
 *
 * Validates: Requirements 7.2, 7.3, 7.4
 */

import { db } from '../db/database';
import type { ExportData, Note, KnowledgeEntry } from '../types';

/**
 * Export all notes and knowledge entries as a JSON Blob.
 *
 * Validates: Requirements 7.2
 */
export async function exportAll(): Promise<Blob> {
  const notes = await db.notes.toArray();
  const knowledgeEntries = await db.knowledgeEntries.toArray();

  const data: ExportData = {
    version: '1.0',
    exportDate: new Date().toISOString(),
    notes,
    knowledgeEntries,
  };

  return new Blob([JSON.stringify(data)], { type: 'application/json' });
}

/**
 * Import data from a JSON file, replacing all existing notes and knowledge entries.
 *
 * Validates: Requirements 7.3
 */
export async function importAll(file: File): Promise<void> {
  const text = await file.text();
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error('导入文件格式无效，请确认是本工具导出的备份文件');
  }

  if (!validateImportData(parsed)) {
    throw new Error('导入文件格式无效，请确认是本工具导出的备份文件');
  }

  // Clear existing data then import
  await db.notes.clear();
  await db.knowledgeEntries.clear();

  if (parsed.notes.length > 0) {
    await db.notes.bulkAdd(parsed.notes);
  }
  if (parsed.knowledgeEntries.length > 0) {
    await db.knowledgeEntries.bulkAdd(parsed.knowledgeEntries);
  }
}

/**
 * Type guard that validates the structure of import data.
 *
 * Validates: Requirements 7.4
 */
export function validateImportData(data: unknown): data is ExportData {
  if (typeof data !== 'object' || data === null || Array.isArray(data)) {
    return false;
  }

  const obj = data as Record<string, unknown>;

  if (typeof obj.version !== 'string') return false;
  if (typeof obj.exportDate !== 'string') return false;
  if (!Array.isArray(obj.notes)) return false;
  if (!Array.isArray(obj.knowledgeEntries)) return false;

  // Validate each note has required fields
  for (const note of obj.notes) {
    if (!isValidNote(note)) return false;
  }

  // Validate each knowledge entry has required fields
  for (const entry of obj.knowledgeEntries) {
    if (!isValidKnowledgeEntry(entry)) return false;
  }

  return true;
}

function isValidNote(data: unknown): data is Note {
  if (typeof data !== 'object' || data === null || Array.isArray(data)) {
    return false;
  }
  const obj = data as Record<string, unknown>;
  return (
    typeof obj.id === 'string' &&
    typeof obj.title === 'string' &&
    typeof obj.content === 'string' &&
    Array.isArray(obj.tags) &&
    obj.tags.every((t: unknown) => typeof t === 'string') &&
    typeof obj.createdAt === 'string' &&
    typeof obj.updatedAt === 'string' &&
    typeof obj.isDeleted === 'boolean'
  );
}

function isValidKnowledgeEntry(data: unknown): data is KnowledgeEntry {
  if (typeof data !== 'object' || data === null || Array.isArray(data)) {
    return false;
  }
  const obj = data as Record<string, unknown>;

  if (typeof obj.id !== 'string') return false;
  if (typeof obj.title !== 'string') return false;
  if (typeof obj.sourceFileId !== 'string') return false;
  if (!Array.isArray(obj.sections)) return false;
  if (typeof obj.summary !== 'string') return false;
  if (typeof obj.rawText !== 'string') return false;
  if (typeof obj.createdAt !== 'string') return false;

  // Validate metadata
  if (typeof obj.metadata !== 'object' || obj.metadata === null || Array.isArray(obj.metadata)) {
    return false;
  }
  const meta = obj.metadata as Record<string, unknown>;
  if (typeof meta.wordCount !== 'number') return false;
  if (typeof meta.parseDate !== 'string') return false;

  return true;
}
