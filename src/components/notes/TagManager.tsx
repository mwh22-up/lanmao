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
        <span key={tag} className="tag-pill animate-scale-in">
          {tag}
          <button
            onClick={() => onRemove(tag)}
            className="hover:text-indigo-800 transition-colors ml-0.5"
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
          className="text-xs px-3 py-1.5 bg-gray-50/80 border border-gray-200/60 rounded-full w-28
                     focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-300
                     transition-all duration-200 placeholder-gray-400"
          aria-label="添加标签"
        />
      )}
    </div>
  );
}
