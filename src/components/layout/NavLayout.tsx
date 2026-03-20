/**
 * NavLayout — root layout with collapsible sidebar, global search, and mobile support.
 *
 * Validates: Requirements 8.1, 8.2, 8.3, 8.4
 */

import React, { useState, useRef, useEffect } from 'react';
import { Outlet, NavLink, useNavigate } from 'react-router-dom';
import { useSearch } from '../../hooks/useSearch';
import { exportAll, importAll } from '../../services/exportService';

const navItems = [
  { to: '/notes', label: '笔记', icon: '📝' },
  { to: '/knowledge', label: '知识库', icon: '📚' },
  { to: '/trash', label: '回收站', icon: '🗑️' },
];

export default function NavLayout() {
  const [query, setQuery] = useState('');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { results, isSearching, search, clear } = useSearch();
  const navigate = useNavigate();
  const importRef = useRef<HTMLInputElement>(null);
  const searchRef = useRef<HTMLDivElement>(null);

  // Close search dropdown on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setQuery('');
        clear();
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [clear]);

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
    setSidebarOpen(false);
  };

  return (
    <div className="flex h-screen overflow-hidden">
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/20 backdrop-blur-sm z-40 lg:hidden animate-fade-in"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`
          fixed lg:static inset-y-0 left-0 z-50 w-64
          glass-sidebar flex flex-col
          transform transition-transform duration-300 ease-out
          ${sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}
        `}
      >
        {/* Logo area */}
        <div className="p-5 border-b border-gray-100/60">
          <h1 className="text-lg font-bold gradient-text">PM 入职工具</h1>
          <p className="text-[11px] text-gray-400 mt-0.5">知识管理 · 笔记 · 搜索</p>
        </div>

        {/* Nav links */}
        <nav className="flex-1 p-3 space-y-1">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-medium transition-all duration-200 ${
                  isActive
                    ? 'bg-gradient-to-r from-indigo-50 to-purple-50 text-indigo-700 shadow-sm shadow-indigo-500/5'
                    : 'text-gray-500 hover:bg-gray-50/80 hover:text-gray-700'
                }`
              }
            >
              <span className="text-base">{item.icon}</span>
              {item.label}
            </NavLink>
          ))}
        </nav>

        {/* Bottom actions */}
        <div className="p-3 border-t border-gray-100/60 space-y-1">
          <button onClick={handleExport} className="btn-ghost w-full text-left flex items-center gap-3">
            <span>📤</span> 导出数据
          </button>
          <button onClick={() => importRef.current?.click()} className="btn-ghost w-full text-left flex items-center gap-3">
            <span>📥</span> 导入数据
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

      {/* Main content */}
      <div className="flex-1 flex flex-col overflow-hidden min-w-0">
        {/* Top bar */}
        <header className="glass-card border-0 border-b border-gray-100/60 px-4 sm:px-6 py-3 flex items-center gap-3 relative z-30">
          {/* Mobile menu button */}
          <button
            onClick={() => setSidebarOpen(true)}
            className="lg:hidden p-2 -ml-2 rounded-xl hover:bg-gray-100/80 transition-colors"
            aria-label="打开菜单"
          >
            <svg className="w-5 h-5 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          </button>

          {/* Search */}
          <div ref={searchRef} className="flex-1 max-w-xl relative">
            <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 text-sm pointer-events-none">🔍</span>
            <input
              type="text"
              value={query}
              onChange={handleSearchChange}
              placeholder="搜索笔记和知识库..."
              className="input-modern pl-10"
              aria-label="全局搜索"
            />

            {/* Search dropdown */}
            {query.trim() && (
              <div className="absolute left-0 right-0 top-full mt-2 glass-card rounded-2xl overflow-hidden max-h-80 overflow-y-auto animate-scale-in">
                {isSearching && (
                  <div className="px-4 py-3 text-sm text-gray-400 animate-pulse-soft">搜索中...</div>
                )}
                {!isSearching && results.length === 0 && (
                  <div className="px-4 py-3 text-sm text-gray-400">未找到相关内容</div>
                )}
                {results.map((r, i) => (
                  <button
                    key={`${r.entryId}-${i}`}
                    onClick={() => handleResultClick(r)}
                    className="w-full text-left px-4 py-3 hover:bg-indigo-50/50 border-b border-gray-100/50 last:border-b-0 transition-colors duration-150"
                  >
                    <div className="flex items-center gap-2">
                      <span className={`text-[10px] px-2 py-0.5 rounded-full font-medium ${
                        r.source === 'note'
                          ? 'bg-emerald-50 text-emerald-600 border border-emerald-100'
                          : 'bg-purple-50 text-purple-600 border border-purple-100'
                      }`}>
                        {r.source === 'note' ? '笔记' : '知识库'}
                      </span>
                      <span className="text-sm font-medium text-gray-700 truncate">{r.title}</span>
                    </div>
                    <p className="text-xs text-gray-400 mt-1 truncate">{r.matchedText}</p>
                  </button>
                ))}
              </div>
            )}
          </div>
        </header>

        {/* Page content — centered with max width */}
        <main className="flex-1 overflow-y-auto">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-6 animate-fade-in">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
