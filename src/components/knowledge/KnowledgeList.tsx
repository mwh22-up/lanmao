/**
 * KnowledgeList — knowledge base file list with upload and detail view.
 *
 * Validates: Requirements 4.4, 5.1, 5.5, 5.6
 */

import React, { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { listDocuments, deleteDocument } from '../../services/kbService';
import type { KnowledgeEntry } from '../../types/index';
import FileUploader from './FileUploader';
import ConfirmDialog from '../common/ConfirmDialog';

export default function KnowledgeList() {
  const [entries, setEntries] = useState<KnowledgeEntry[]>([]);
  const [deleteTarget, setDeleteTarget] = useState<KnowledgeEntry | null>(null);
  const [showUploader, setShowUploader] = useState(false);
  const navigate = useNavigate();

  const loadEntries = useCallback(async () => {
    const docs = await listDocuments();
    docs.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    setEntries(docs);
  }, []);

  useEffect(() => {
    loadEntries();
  }, [loadEntries]);

  const handleDelete = async () => {
    if (!deleteTarget) return;
    await deleteDocument(deleteTarget.id);
    setDeleteTarget(null);
    loadEntries();
  };

  return (
    <div className="animate-slide-up">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h2 className="text-2xl font-bold text-gray-800">知识库</h2>
          <p className="text-sm text-gray-400 mt-1">{entries.length} 个文档</p>
        </div>
        <button
          onClick={() => setShowUploader(!showUploader)}
          className="btn-primary"
        >
          {showUploader ? '收起' : '📁 上传文件'}
        </button>
      </div>

      {showUploader && (
        <div className="mb-6 animate-slide-up">
          <FileUploader onUploadComplete={() => { loadEntries(); setShowUploader(false); }} />
        </div>
      )}

      {entries.length === 0 ? (
        <div className="text-center py-20 animate-fade-in">
          <div className="text-5xl mb-4">📚</div>
          <p className="text-gray-400">知识库为空，点击「上传文件」添加资料</p>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {entries.map((entry, i) => (
            <div
              key={entry.id}
              className="card-modern hover-lift group"
              style={{ animationDelay: `${i * 60}ms` }}
            >
              <div className="flex items-start justify-between">
                <button
                  onClick={() => navigate(`/knowledge/${entry.id}`)}
                  className="text-left flex-1 min-w-0"
                >
                  <h3 className="text-sm font-semibold text-gray-800 group-hover:text-indigo-600 transition-colors truncate">
                    {entry.title}
                  </h3>
                  <p className="text-xs text-gray-400 mt-1.5">
                    {entry.metadata.wordCount} 字 · {new Date(entry.createdAt).toLocaleDateString()}
                    {entry.metadata.pageCount ? ` · ${entry.metadata.pageCount} 页` : ''}
                  </p>
                  {entry.summary && (
                    <p className="text-xs text-gray-500 mt-2 line-clamp-2 leading-relaxed">{entry.summary}</p>
                  )}
                </button>
                <button
                  onClick={() => setDeleteTarget(entry)}
                  className="p-1.5 rounded-lg hover:bg-red-50 text-gray-400 hover:text-red-500
                           opacity-0 group-hover:opacity-100 transition-all duration-200 ml-2 shrink-0"
                  title="删除"
                >
                  🗑️
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={!!deleteTarget}
        title="删除知识条目"
        message={`确定要删除「${deleteTarget?.title}」吗？此操作不可撤销。`}
        confirmLabel="删除"
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
        destructive
      />
    </div>
  );
}
