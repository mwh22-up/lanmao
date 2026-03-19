import Dexie, { type Table } from 'dexie';
import type { Note, KnowledgeEntry, StoredFile } from '../types';

/**
 * Dexie database definition for PM Onboarding Tool.
 *
 * Validates: Requirements 7.1
 */
export class AppDatabase extends Dexie {
  notes!: Table<Note>;
  knowledgeEntries!: Table<KnowledgeEntry>;
  files!: Table<StoredFile>;

  constructor() {
    super('PMOnboardingTool');
    this.version(1).stores({
      notes: '++id, title, *tags, createdAt, updatedAt, isDeleted, deletedAt',
      knowledgeEntries: '++id, title, sourceFileId, createdAt',
      files: '++id, name, type, size, uploadedAt',
    });
  }
}

/** Singleton database instance */
export const db = new AppDatabase();
