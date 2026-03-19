/**
 * Core TypeScript types and interfaces for PM Onboarding Tool.
 *
 * Validates: Requirements 1.1, 3.1, 4.4, 5.8
 */

/** A rich-text note stored as Markdown. */
export interface Note {
  id: string;
  title: string;
  /** Markdown-formatted content */
  content: string;
  /** Up to 10 tags per note */
  tags: string[];
  /** ISO 8601 */
  createdAt: string;
  /** ISO 8601 */
  updatedAt: string;
  /** Whether the note is in the trash */
  isDeleted: boolean;
  /** Timestamp when moved to trash, used for 30-day auto-cleanup */
  deletedAt?: string;
}

/** A section extracted from a parsed document. */
export interface DocumentSection {
  heading: string;
  content: string;
  /** Heading level 1-6 */
  level: number;
  children: DocumentSection[];
}

/** A knowledge base entry created from a parsed file. */
export interface KnowledgeEntry {
  id: string;
  title: string;
  /** ID of the associated StoredFile */
  sourceFileId: string;
  sections: DocumentSection[];
  /** Auto-generated summary, max 500 characters */
  summary: string;
  /** Full plain text for search indexing */
  rawText: string;
  /** ISO 8601 */
  createdAt: string;
  metadata: {
    pageCount?: number;
    wordCount: number;
    /** ISO 8601 */
    parseDate: string;
  };
}

/** A file stored in IndexedDB. */
export interface StoredFile {
  id: string;
  name: string;
  /** MIME type */
  type: string;
  /** Size in bytes */
  size: number;
  /** Raw binary data */
  data: ArrayBuffer;
  /** ISO 8601 */
  uploadedAt: string;
  parseStatus: 'pending' | 'parsing' | 'completed' | 'failed';
  parseError?: string;
}

/** Filter criteria for listing notes. */
export interface NoteFilter {
  keyword?: string;
  tags?: string[];
  includeDeleted?: boolean;
}

/** Result of parsing an uploaded file. */
export interface ParsedDocument {
  title: string;
  sections: DocumentSection[];
  /** Auto-generated summary, max 500 characters */
  summary: string;
  /** Full plain text for search indexing */
  rawText: string;
  metadata: {
    pageCount?: number;
    wordCount: number;
    /** ISO 8601 */
    parseDate: string;
  };
}

/** A single search result from the knowledge base. */
export interface SearchResult {
  entryId: string;
  title: string;
  /** Matched text snippet */
  matchedText: string;
  /** Highlight positions within matchedText */
  highlights: HighlightRange[];
  /** Relevance score */
  score: number;
}

/** A search result that spans both notes and knowledge base. */
export interface GlobalSearchResult extends SearchResult {
  source: 'note' | 'knowledge';
}

/** Data structure for full export/import. */
export interface ExportData {
  version: string;
  /** ISO 8601 */
  exportDate: string;
  notes: Note[];
  knowledgeEntries: KnowledgeEntry[];
}

/** A character range for highlighting matched text. */
export interface HighlightRange {
  start: number;
  end: number;
}
