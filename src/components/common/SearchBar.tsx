/**
 * SearchBar — reusable search input component.
 *
 * Validates: Requirements 8.4
 */

import React from 'react';

interface SearchBarProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
}

export default function SearchBar({
  value,
  onChange,
  placeholder = '搜索...',
  className = '',
}: SearchBarProps) {
  return (
    <div className={`relative ${className}`}>
      <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 text-sm pointer-events-none">
        🔍
      </span>
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="input-modern pl-10 pr-9"
        aria-label={placeholder}
      />
      {value && (
        <button
          onClick={() => onChange('')}
          className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600
                     w-5 h-5 flex items-center justify-center rounded-full hover:bg-gray-100
                     transition-all duration-150"
          aria-label="清除搜索"
        >
          ✕
        </button>
      )}
    </div>
  );
}
