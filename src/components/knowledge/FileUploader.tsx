/**
 * FileUploader — drag & drop and click-to-upload component.
 *
 * Validates: Requirements 4.1, 4.2, 4.3, 4.5
 */

import React, { useState, useRef } from 'react';
import { isSupportedFormat } from '../../services/parserService';
import { addDocument } from '../../services/kbService';

const MAX_SIZE = 50 * 1024 * 1024;

interface FileUploaderProps {
  onUploadComplete?: () => void;
}

export default function FileUploader({ onUploadComplete }: FileUploaderProps) {
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const validateFile = (file: File): string | null => {
    if (!isSupportedFormat(file.name)) {
      return '不支持的文件格式，请上传 PDF、DOCX、PPTX、TXT 或 Markdown 文件';
    }
    if (file.size > MAX_SIZE) {
      return '文件大小超过 50MB 限制';
    }
    return null;
  };

  const handleFiles = async (files: FileList | File[]) => {
    const fileArray = Array.from(files);
    if (fileArray.length === 0) return;

    setError(null);
    setUploading(true);

    for (let i = 0; i < fileArray.length; i++) {
      const file = fileArray[i];
      const validationError = validateFile(file);
      if (validationError) {
        setError(validationError);
        setUploading(false);
        return;
      }

      setProgress(`正在解析 ${file.name}... (${i + 1}/${fileArray.length})`);
      try {
        await addDocument(file);
      } catch (e) {
        setError(e instanceof Error ? e.message : '文件解析失败');
        setUploading(false);
        setProgress(null);
        return;
      }
    }

    setUploading(false);
    setProgress(null);
    onUploadComplete?.();
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    handleFiles(e.dataTransfer.files);
  };

  return (
    <div>
      <div
        onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        onClick={() => inputRef.current?.click()}
        className={`border-2 border-dashed rounded-2xl p-10 text-center cursor-pointer
                    transition-all duration-300 ${
          dragging
            ? 'border-indigo-400 bg-indigo-50/50 scale-[1.01]'
            : 'border-gray-200/80 hover:border-indigo-300 hover:bg-indigo-50/20'
        }`}
        role="button"
        aria-label="上传文件"
      >
        <div className={`text-4xl mb-3 transition-transform duration-300 ${dragging ? 'scale-110' : ''}`}>
          {uploading ? '⏳' : '📁'}
        </div>
        <p className="text-sm text-gray-600 font-medium">
          {uploading ? progress : '拖拽文件到此处，或点击选择文件'}
        </p>
        <p className="text-xs text-gray-400 mt-2">
          支持 PDF、DOCX、PPTX、TXT、Markdown，最大 50MB
        </p>
      </div>

      <input
        ref={inputRef}
        type="file"
        multiple
        accept=".pdf,.docx,.pptx,.txt,.md,.markdown"
        onChange={(e) => e.target.files && handleFiles(e.target.files)}
        className="hidden"
        aria-hidden="true"
      />

      {error && (
        <div className="mt-3 px-4 py-3 bg-red-50/80 text-red-600 text-sm rounded-xl border border-red-100/50 animate-slide-up">
          {error}
        </div>
      )}
    </div>
  );
}
