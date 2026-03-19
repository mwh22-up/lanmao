/**
 * TagManager — add/remove tags on a note.
 *
 * Validates: Requirements 3.3, 3.4
 */

import React, { useState } from 'react';

interface TagManagerProps {
  tags: string[];
  onAdd: (tag: string) => void;
  onRemove: (tag: string) => void;
  maxTags?: number;
}

export default function TagManager({ tags, onAdd, onRemove, maxTags = 10 }: TagManagerProps) {
  const [input, setInput] = useState('');

  const handleAdd = () => {
    const tag = input.trim();
    if (tag && !tags.includes(tag) && tags.length < maxTags) {
      onAdd(tag);
      setInput('');
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleAdd();
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      {tags.map((tag) => (
        <span
          key={tag}
          className="inline-flex items-center gap-1 px-2 py-1 bg-blue-50 text-blue-700 text-xs rounded-full"
        >
          {tag}
          <button
            onClick={() => onRemove(tag)}
            className="hover:text-blue-900"
            aria-label={`删除标签 ${tag}`}
          >
            ✕
          </button>
        </span>
      ))}
      {tags.length < maxTags && (
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          onBlur={handleAdd}
          placeholder="添加标签..."
          className="text-xs px-2 py-1 border border-gray-200 rounded-full w-24 focus:outline-none focus:ring-1 focus:ring-blue-400"
          aria-label="添加标签"
        />
      )}
    </div>
  );
}
