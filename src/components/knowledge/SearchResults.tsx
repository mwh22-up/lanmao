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
      <SearchBar value={query} onChange={handleSearch} placeholder="搜索知识库..." className="mb-6" />

      {searched && results.length === 0 && (
        <div className="text-center py-12 text-gray-400 text-sm animate-fade-in">
          未找到相关内容，请尝试其他关键词
        </div>
      )}

      <div className="space-y-3">
        {results.map((r, i) => (
          <button
            key={`${r.entryId}-${i}`}
            onClick={() => navigate(`/knowledge/${r.entryId}`)}
            className="w-full text-left card-modern hover-lift animate-slide-up"
            style={{ animationDelay: `${i * 50}ms` }}
          >
            <h3 className="text-sm font-semibold text-gray-800">{r.title}</h3>
            <p className="text-xs text-gray-500 mt-1.5 leading-relaxed">
              <HighlightedText text={r.matchedText} highlights={r.highlights} />
            </p>
            <div className="mt-2">
              <span className="inline-flex items-center text-[10px] px-2 py-0.5 rounded-full
                             bg-indigo-50 text-indigo-500 border border-indigo-100/50 font-medium">
                相关度 {((1 - r.score) * 100).toFixed(0)}%
              </span>
            </div>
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
      <mark key={i} className="bg-amber-200/60 text-amber-900 rounded px-0.5">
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
