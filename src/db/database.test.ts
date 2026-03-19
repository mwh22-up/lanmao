import { describe, it, expect, beforeEach } from 'vitest';
import { AppDatabase, db } from './database';

describe('AppDatabase', () => {
  beforeEach(async () => {
    // Clear all tables before each test
    await db.notes.clear();
    await db.knowledgeEntries.clear();
    await db.files.clear();
  });

  it('should be an instance of AppDatabase', () => {
    expect(db).toBeInstanceOf(AppDatabase);
  });

  it('should have database name PMOnboardingTool', () => {
    expect(db.name).toBe('PMOnboardingTool');
  });

  it('should have notes, knowledgeEntries, and files tables', () => {
    expect(db.notes).toBeDefined();
    expect(db.knowledgeEntries).toBeDefined();
    expect(db.files).toBeDefined();
  });

  it('should store and retrieve a note', async () => {
    const note = {
      title: 'Test Note',
      content: '# Hello',
      tags: ['onboarding'],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      isDeleted: false,
    };

    const id = await db.notes.add(note as any);
    const retrieved = await db.notes.get(id);

    expect(retrieved).toBeDefined();
    expect(retrieved!.title).toBe('Test Note');
    expect(retrieved!.tags).toEqual(['onboarding']);
  });

  it('should store and retrieve a knowledge entry', async () => {
    const entry = {
      title: 'Product Overview',
      sourceFileId: '1',
      sections: [],
      summary: 'A brief summary',
      rawText: 'Full text content',
      createdAt: new Date().toISOString(),
      metadata: { wordCount: 3, parseDate: new Date().toISOString() },
    };

    const id = await db.knowledgeEntries.add(entry as any);
    const retrieved = await db.knowledgeEntries.get(id);

    expect(retrieved).toBeDefined();
    expect(retrieved!.title).toBe('Product Overview');
    expect(retrieved!.sourceFileId).toBe('1');
  });

  it('should store and retrieve a file', async () => {
    const file = {
      name: 'doc.pdf',
      type: 'application/pdf',
      size: 1024,
      data: new ArrayBuffer(8),
      uploadedAt: new Date().toISOString(),
      parseStatus: 'pending' as const,
    };

    const id = await db.files.add(file as any);
    const retrieved = await db.files.get(id);

    expect(retrieved).toBeDefined();
    expect(retrieved!.name).toBe('doc.pdf');
    expect(retrieved!.parseStatus).toBe('pending');
  });
});
