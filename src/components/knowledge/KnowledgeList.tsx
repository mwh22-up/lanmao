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
    <div>
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-xl font-semibold text-gray-800">知识库</h2>
        <button
          onClick={() => setShowUploader(!showUploader)}
          className="px-4 py-2 bg-blue-600 text-white text-sm rounded-lg hover:bg-blue-700"
        >
          {showUploader ? '收起' : '+ 上传文件'}
        </button>
      </div>

      {showUploader && (
        <div className="mb-6">
          <FileUploader onUploadComplete={() => { loadEntries(); setShowUploader(false); }} />
        </div>
      )}

      {entries.length === 0 ? (
        <div className="text-center py-12 text-gray-400">
          知识库为空，点击"上传文件"添加资料
        </div>
      ) : (
        <div className="space-y-2">
          {entries.map((entry) => (
            <div
              key={entry.id}
              className="bg-white border border-gray-200 rounded-lg p-4 hover:shadow-sm transition-shadow"
            >
              <div className="flex items-start justify-between">
                <button
                  onClick={() => navigate(`/knowledge/${entry.id}`)}
                  className="text-left flex-1"
                >
                  <h3 className="text-sm font-medium text-gray-800">{entry.title}</h3>
                  <p className="text-xs text-gray-400 mt-1">
                    {entry.metadata.wordCount} 字 · 
                    上传于 {new Date(entry.createdAt).toLocaleDateString()}
                    {entry.metadata.pageCount ? ` · ${entry.metadata.pageCount} 页` : ''}
                  </p>
                  {entry.summary && (
                    <p className="text-xs text-gray-500 mt-2 line-clamp-2">{entry.summary}</p>
                  )}
                </button>
                <button
                  onClick={() => setDeleteTarget(entry)}
                  className="text-xs text-gray-400 hover:text-red-500 px-2 py-1 ml-2"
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
        message={`确定要删除"${deleteTarget?.title}"吗？此操作不可撤销。`}
        confirmLabel="删除"
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
        destructive
      />
    </div>
  );
}
