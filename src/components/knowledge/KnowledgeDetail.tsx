/**
 * KnowledgeDetail — detail view for a knowledge entry showing summary and sections.
 *
 * Validates: Requirements 5.1, 5.5, 5.6
 */

import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { getDocument } from '../../services/kbService';
import type { KnowledgeEntry, DocumentSection } from '../../types/index';

export default function KnowledgeDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [entry, setEntry] = useState<KnowledgeEntry | null>(null);

  useEffect(() => {
    if (id) {
      getDocument(id).then((doc) => setEntry(doc ?? null));
    }
  }, [id]);

  if (!entry) {
    return (
      <div className="flex items-center justify-center py-20 animate-pulse-soft">
        <div className="text-center">
          <div className="w-8 h-8 border-2 border-indigo-200 border-t-indigo-500 rounded-full animate-spin mx-auto mb-3" />
          <p className="text-sm text-gray-400">加载中...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto animate-fade-in">
      <button
        onClick={() => navigate('/knowledge')}
        className="inline-flex items-center gap-1 text-sm text-indigo-500 hover:text-indigo-700 mb-6 group transition-colors"
      >
        <span className="group-hover:-translate-x-0.5 transition-transform">←</span> 返回知识库
      </button>

      <h2 className="text-2xl font-bold text-gray-900 mb-2">{entry.title}</h2>
      <p className="text-xs text-gray-400 mb-6">
        {entry.metadata.wordCount} 字 · 解析于 {new Date(entry.metadata.parseDate).toLocaleDateString()}
        {entry.metadata.pageCount ? ` · ${entry.metadata.pageCount} 页` : ''}
      </p>

      {entry.summary && (
        <div className="bg-gradient-to-r from-indigo-50/80 to-purple-50/60 border border-indigo-100/50 rounded-2xl p-5 mb-8">
          <h3 className="text-sm font-semibold text-indigo-700 mb-2">📋 摘要</h3>
          <p className="text-sm text-indigo-600/80 leading-relaxed">{entry.summary}</p>
        </div>
      )}

      <div className="space-y-5">
        {entry.sections.map((section, i) => (
          <div key={i} className="animate-slide-up" style={{ animationDelay: `${i * 80}ms` }}>
            <SectionView section={section} />
          </div>
        ))}
      </div>
    </div>
  );
}

function SectionView({ section }: { section: DocumentSection }) {
  const HeadingTag = `h${Math.min(section.level + 2, 6)}` as keyof JSX.IntrinsicElements;

  return (
    <div className="mb-3">
      <HeadingTag className="font-semibold text-gray-800 mb-1.5">
        {section.heading}
      </HeadingTag>
      {section.content && (
        <p className="text-sm text-gray-600 whitespace-pre-wrap leading-relaxed">{section.content}</p>
      )}
      {section.children?.map((child, i) => (
        <div key={i} className="ml-5 mt-3 pl-4 border-l-2 border-indigo-100/60">
          <SectionView section={child} />
        </div>
      ))}
    </div>
  );
}
