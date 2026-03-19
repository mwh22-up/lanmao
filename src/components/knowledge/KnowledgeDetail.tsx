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
    return <div className="text-center py-12 text-gray-400">加载中...</div>;
  }

  return (
    <div className="max-w-3xl mx-auto">
      <button
        onClick={() => navigate('/knowledge')}
        className="text-sm text-blue-600 hover:text-blue-800 mb-4"
      >
        ← 返回知识库
      </button>

      <h2 className="text-2xl font-bold text-gray-900 mb-2">{entry.title}</h2>
      <p className="text-xs text-gray-400 mb-4">
        {entry.metadata.wordCount} 字 · 
        解析于 {new Date(entry.metadata.parseDate).toLocaleDateString()}
        {entry.metadata.pageCount ? ` · ${entry.metadata.pageCount} 页` : ''}
      </p>

      {entry.summary && (
        <div className="bg-blue-50 border border-blue-100 rounded-lg p-4 mb-6">
          <h3 className="text-sm font-medium text-blue-800 mb-1">摘要</h3>
          <p className="text-sm text-blue-700">{entry.summary}</p>
        </div>
      )}

      <div className="space-y-4">
        {entry.sections.map((section, i) => (
          <SectionView key={i} section={section} />
        ))}
      </div>
    </div>
  );
}

function SectionView({ section }: { section: DocumentSection }) {
  const HeadingTag = `h${Math.min(section.level + 2, 6)}` as keyof JSX.IntrinsicElements;

  return (
    <div className="mb-3">
      <HeadingTag className="font-semibold text-gray-800 mb-1">
        {section.heading}
      </HeadingTag>
      {section.content && (
        <p className="text-sm text-gray-600 whitespace-pre-wrap">{section.content}</p>
      )}
      {section.children?.map((child, i) => (
        <div key={i} className="ml-4 mt-2">
          <SectionView section={child} />
        </div>
      ))}
    </div>
  );
}
