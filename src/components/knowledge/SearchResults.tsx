/**
 * SearchResults — knowledge base search results with keyword highlighting.
 *
 * Validates: Requirements 6.1, 6.2, 6.3, 6.4, 6.5, 6.6
 */

import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { searchKnowledge } from '../../services/searchService';
import type { SearchResult, HighlightRange } from '../../types/index';
import SearchBar from '../common/SearchBar';

export default function KnowledgeSearchResults() {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [searched, setSearched] = useState(false);
  const navigate = useNavigate();

  const handleSearch = async (value: string) => {
    setQuery(value);
    if (!value.trim()) {
      setResults([]);
      setSearched(false);
      return;
    }
    const res = await searchKnowledge(value);
    setResults(res);
    setSearched(true);
  };

  return (
    <div>
      <SearchBar
        value={query}
        onChange={handleSearch}
        placeholder="搜索知识库..."
        className="mb-4"
      />

      {searched && results.length === 0 && (
        <div className="text-center py-8 text-gray-400 text-sm">
          未找到相关内容，请尝试其他关键词
        </div>
      )}

      <div className="space-y-2">
        {results.map((r, i) => (
          <button
            key={`${r.entryId}-${i}`}
            onClick={() => navigate(`/knowledge/${r.entryId}`)}
            className="w-full text-left bg-white border border-gray-200 rounded-lg p-4 hover:shadow-sm transition-shadow"
          >
            <h3 className="text-sm font-medium text-gray-800">{r.title}</h3>
            <p className="text-xs text-gray-500 mt-1">
              <HighlightedText text={r.matchedText} highlights={r.highlights} />
            </p>
            <span className="text-xs text-gray-300 mt-1 inline-block">
              相关度: {((1 - r.score) * 100).toFixed(0)}%
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

function HighlightedText({ text, highlights }: { text: string; highlights: HighlightRange[] }) {
  if (!highlights.length) return <>{text}</>;

  const sorted = [...highlights].sort((a, b) => a.start - b.start);
  const parts: React.ReactNode[] = [];
  let lastEnd = 0;

  sorted.forEach((h, i) => {
    if (h.start > lastEnd) {
      parts.push(text.slice(lastEnd, h.start));
    }
    parts.push(
      <mark key={i} className="bg-yellow-200 text-yellow-900 rounded px-0.5">
        {text.slice(h.start, h.end + 1)}
      </mark>,
    );
    lastEnd = h.end + 1;
  });

  if (lastEnd < text.length) {
    parts.push(text.slice(lastEnd));
  }

  return <>{parts}</>;
}
