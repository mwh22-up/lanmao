/**
 * NavLayout — root layout with fixed left sidebar navigation and global search.
 *
 * Validates: Requirements 8.1, 8.2, 8.3, 8.4
 */

import React, { useState, useRef } from 'react';
import { Outlet, NavLink, useNavigate } from 'react-router-dom';
import { useSearch } from '../../hooks/useSearch';
import { exportAll, importAll } from '../../services/exportService';

const navItems = [
  { to: '/notes', label: '📝 笔记' },
  { to: '/knowledge', label: '📚 知识库' },
  { to: '/trash', label: '🗑️ 回收站' },
];

export default function NavLayout() {
  const [query, setQuery] = useState('');
  const { results, isSearching, search, clear } = useSearch();
  const navigate = useNavigate();
  const importRef = useRef<HTMLInputElement>(null);

  const handleExport = async () => {
    const blob = await exportAll();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pm-tool-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      await importAll(file);
      window.location.reload();
    } catch (err) {
      alert(err instanceof Error ? err.message : '导入失败');
    }
    e.target.value = '';
  };

  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setQuery(value);
    search(value);
  };

  const handleResultClick = (result: (typeof results)[0]) => {
    if (result.source === 'note') {
      navigate(`/notes/${result.entryId}`);
    } else {
      navigate(`/knowledge/${result.entryId}`);
    }
    setQuery('');
    clear();
  };

  return (
    <div className="flex h-screen bg-gray-50">
      {/* Left sidebar */}
      <aside className="w-56 bg-white border-r border-gray-200 flex flex-col">
        <div className="p-4 border-b border-gray-200">
          <h1 className="text-lg font-semibold text-gray-800">PM 入职工具</h1>
        </div>
        <nav className="flex-1 p-2 space-y-1">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `block px-3 py-2 rounded-md text-sm transition-colors ${
                  isActive
                    ? 'bg-blue-50 text-blue-700 font-medium'
                    : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>
        <div className="p-2 border-t border-gray-200 space-y-1">
          <button
            onClick={handleExport}
            className="w-full text-left px-3 py-2 text-sm text-gray-600 hover:bg-gray-100 rounded-md"
          >
            📤 导出数据
          </button>
          <button
            onClick={() => importRef.current?.click()}
            className="w-full text-left px-3 py-2 text-sm text-gray-600 hover:bg-gray-100 rounded-md"
          >
            📥 导入数据
          </button>
          <input
            ref={importRef}
            type="file"
            accept=".json"
            onChange={handleImport}
            className="hidden"
            aria-hidden="true"
          />
        </div>
      </aside>

      {/* Main content area */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Top search bar */}
        <header className="bg-white border-b border-gray-200 px-6 py-3 relative">
          <div className="max-w-xl">
            <input
              type="text"
              value={query}
              onChange={handleSearchChange}
              placeholder="全局搜索笔记和知识库..."
              className="w-full px-4 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              aria-label="全局搜索"
            />
            {/* Search results dropdown */}
            {query.trim() && (
              <div className="absolute left-6 right-6 top-full mt-1 bg-white border border-gray-200 rounded-lg shadow-lg max-h-80 overflow-y-auto z-50">
                {isSearching && (
                  <div className="px-4 py-3 text-sm text-gray-500">搜索中...</div>
                )}
                {!isSearching && results.length === 0 && (
                  <div className="px-4 py-3 text-sm text-gray-500">未找到相关内容</div>
                )}
                {results.map((r, i) => (
                  <button
                    key={`${r.entryId}-${i}`}
                    onClick={() => handleResultClick(r)}
                    className="w-full text-left px-4 py-3 hover:bg-gray-50 border-b border-gray-100 last:border-b-0"
                  >
                    <div className="flex items-center gap-2">
                      <span className="text-xs px-1.5 py-0.5 rounded bg-gray-100 text-gray-500">
                        {r.source === 'note' ? '笔记' : '知识库'}
                      </span>
                      <span className="text-sm font-medium text-gray-800 truncate">
                        {r.title}
                      </span>
                    </div>
                    <p className="text-xs text-gray-500 mt-1 truncate">{r.matchedText}</p>
                  </button>
                ))}
              </div>
            )}
          </div>
        </header>

        {/* Page content */}
        <main className="flex-1 overflow-y-auto p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
