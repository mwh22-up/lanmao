/**
 * SearchService — knowledge base search and global search powered by Fuse.js.
 *
 * Validates: Requirements 6.1, 6.2, 6.3, 6.4, 8.4, 8.5
 */

import { db } from '../db/database';
import { getIndexMap, type IndexedSection } from './kbService';
import { searchNotes } from './noteService';
import type { SearchResult, GlobalSearchResult, HighlightRange } from '../types/index';

/**
 * Build a matched text snippet from a Fuse.js match, extracting the best
 * matching region from the value string.
 */
function buildMatchedText(
  value: string,
  indices: readonly [number, number][],
  contextChars = 60,
): { text: string; highlights: HighlightRange[] } {
  if (indices.length === 0 || !value) {
    return { text: value ?? '', highlights: [] };
  }

  // Pick the first match region and build a snippet around it
  const firstStart = indices[0][0];
  const lastEnd = indices[indices.length - 1][1];

  const snippetStart = Math.max(0, firstStart - contextChars);
  const snippetEnd = Math.min(value.length, lastEnd + 1 + contextChars);

  const text =
    (snippetStart > 0 ? '...' : '') +
    value.slice(snippetStart, snippetEnd) +
    (snippetEnd < value.length ? '...' : '');

  const offset = snippetStart - (snippetStart > 0 ? 0 : 0);
  const prefixLen = snippetStart > 0 ? 3 : 0; // length of '...'

  const highlights: HighlightRange[] = indices
    .filter(([s, e]) => s < snippetEnd && e >= snippetStart)
    .map(([s, e]) => ({
      start: Math.max(s, snippetStart) - snippetStart + prefixLen,
      end: Math.min(e, snippetEnd - 1) - snippetStart + prefixLen,
    }));

  return { text, highlights };
}

/**
 * Search the knowledge base using Fuse.js indexes.
 *
 * 1. Retrieves all knowledge entries from the database.
 * 2. Uses the Fuse.js indexes from kbService's getIndexMap().
 * 3. Searches across all entries' indexes.
 * 4. Maps results to SearchResult objects with entryId, title, matchedText,
 *    highlights (HighlightRange[]), and score.
 * 5. Sorts by score (highest relevance first, i.e., lowest Fuse score).
 */
export async function searchKnowledge(keyword: string): Promise<SearchResult[]> {
  if (!keyword || keyword.trim().length === 0) {
    return [];
  }

  const entries = await db.knowledgeEntries.toArray();
  const indexMap = getIndexMap();
  const results: SearchResult[] = [];

  for (const entry of entries) {
    const fuse = indexMap.get(entry.id);
    if (!fuse) {
      continue;
    }

    const fuseResults = fuse.search(keyword);

    if (fuseResults.length === 0) {
      continue;
    }

    // Take the best match for this entry
    const best = fuseResults[0];
    const score = best.score ?? 1;

    // Extract highlight info from Fuse matches
    let matchedText = '';
    let highlights: HighlightRange[] = [];

    if (best.matches && best.matches.length > 0) {
      const match = best.matches[0];
      const value = match.value ?? '';
      const indices = match.indices ?? [];
      const built = buildMatchedText(value, indices);
      matchedText = built.text;
      highlights = built.highlights;
    } else {
      // Fallback: use the item's content as matched text
      matchedText = best.item.content.slice(0, 120);
    }

    results.push({
      entryId: entry.id,
      title: entry.title,
      matchedText,
      highlights,
      score,
    });
  }

  // Sort by score ascending (lower Fuse score = higher relevance)
  results.sort((a, b) => a.score - b.score);

  return results;
}


/**
 * Build a snippet from note content around the first occurrence of the keyword.
 */
function buildNoteSnippet(
  content: string,
  keyword: string,
  contextChars = 60,
): { text: string; highlights: HighlightRange[] } {
  if (!content || !keyword) {
    return { text: content ?? '', highlights: [] };
  }

  const lowerContent = content.toLowerCase();
  const lowerKeyword = keyword.toLowerCase();
  const idx = lowerContent.indexOf(lowerKeyword);

  if (idx === -1) {
    // No match in content — return a truncated preview
    const preview = content.slice(0, 120);
    return { text: preview + (content.length > 120 ? '...' : ''), highlights: [] };
  }

  const snippetStart = Math.max(0, idx - contextChars);
  const snippetEnd = Math.min(content.length, idx + keyword.length + contextChars);

  const prefix = snippetStart > 0 ? '...' : '';
  const suffix = snippetEnd < content.length ? '...' : '';
  const text = prefix + content.slice(snippetStart, snippetEnd) + suffix;

  const prefixLen = prefix.length;
  const highlightStart = idx - snippetStart + prefixLen;
  const highlightEnd = highlightStart + keyword.length - 1;

  return {
    text,
    highlights: [{ start: highlightStart, end: highlightEnd }],
  };
}

/**
 * Compute a simple relevance score for a note matching a keyword.
 * Title matches score higher (lower value = more relevant, matching Fuse convention).
 */
function computeNoteScore(title: string, content: string, keyword: string): number {
  const lowerKeyword = keyword.toLowerCase();
  const titleMatch = title.toLowerCase().includes(lowerKeyword);
  const contentMatch = content.toLowerCase().includes(lowerKeyword);

  if (titleMatch && contentMatch) return 0.1;
  if (titleMatch) return 0.2;
  if (contentMatch) return 0.5;
  return 0.9;
}

/**
 * Global search across notes and knowledge base.
 * Merges results from both sources, tags each with its source module,
 * and sorts by relevance score (ascending — lower = more relevant).
 *
 * Validates: Requirements 8.4, 8.5
 */
export async function globalSearch(keyword: string): Promise<GlobalSearchResult[]> {
  if (!keyword || keyword.trim().length === 0) {
    return [];
  }

  // Search both sources in parallel
  const [notes, knowledgeResults] = await Promise.all([
    searchNotes(keyword),
    searchKnowledge(keyword),
  ]);

  // Convert note results to GlobalSearchResult
  const noteResults: GlobalSearchResult[] = notes.map((note) => {
    const { text, highlights } = buildNoteSnippet(note.content, keyword);
    return {
      entryId: note.id,
      title: note.title,
      matchedText: text,
      highlights,
      score: computeNoteScore(note.title, note.content, keyword),
      source: 'note' as const,
    };
  });

  // Convert knowledge results to GlobalSearchResult
  const kbResults: GlobalSearchResult[] = knowledgeResults.map((r) => ({
    ...r,
    source: 'knowledge' as const,
  }));

  // Merge and sort by score ascending (lower = more relevant)
  const merged = [...noteResults, ...kbResults];
  merged.sort((a, b) => a.score - b.score);

  return merged;
}
