/**
 * NoteEditor — TipTap rich text editor with BubbleMenu, slash commands, and auto-save.
 *
 * Validates: Requirements 1.1, 1.2, 1.3, 1.4, 1.5, 2.1, 2.5
 */

import React, { useEffect, useCallback, useState } from 'react';
import { useEditor, EditorContent, BubbleMenu } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Link from '@tiptap/extension-link';
import Image from '@tiptap/extension-image';
import Highlight from '@tiptap/extension-highlight';
import Placeholder from '@tiptap/extension-placeholder';
import { Markdown } from 'tiptap-markdown';
import { useAutoSave } from '../../hooks/useAutoSave';
import { updateNote } from '../../services/noteService';

interface NoteEditorProps {
  noteId: string;
  initialContent?: string;
  initialTitle?: string;
  onTitleChange?: (title: string) => void;
}

const slashCommands = [
  { label: '标题1', icon: 'H1', action: (editor: any) => editor.chain().focus().toggleHeading({ level: 1 }).run() },
  { label: '标题2', icon: 'H2', action: (editor: any) => editor.chain().focus().toggleHeading({ level: 2 }).run() },
  { label: '标题3', icon: 'H3', action: (editor: any) => editor.chain().focus().toggleHeading({ level: 3 }).run() },
  { label: '无序列表', icon: '•', action: (editor: any) => editor.chain().focus().toggleBulletList().run() },
  { label: '有序列表', icon: '1.', action: (editor: any) => editor.chain().focus().toggleOrderedList().run() },
  { label: '代码块', icon: '<>', action: (editor: any) => editor.chain().focus().toggleCodeBlock().run() },
  { label: '引用', icon: '"', action: (editor: any) => editor.chain().focus().toggleBlockquote().run() },
  { label: '分割线', icon: '—', action: (editor: any) => editor.chain().focus().setHorizontalRule().run() },
];

export default function NoteEditor({ noteId, initialContent = '', initialTitle = '', onTitleChange }: NoteEditorProps) {
  const [title, setTitle] = useState(initialTitle);
  const [showSlash, setShowSlash] = useState(false);
  const [slashFilter, setSlashFilter] = useState('');

  const editor = useEditor({
    extensions: [
      StarterKit,
      Link.configure({ openOnClick: false }),
      Image,
      Highlight,
      Placeholder.configure({ placeholder: '输入 / 打开命令菜单...' }),
      Markdown,
    ],
    content: initialContent,
    onUpdate: ({ editor: ed }) => {
      const { from } = ed.state.selection;
      const textBefore = ed.state.doc.textBetween(Math.max(0, from - 20), from, '\n');
      const slashMatch = textBefore.match(/\/([^\s/]*)$/);
      if (slashMatch) {
        setShowSlash(true);
        setSlashFilter(slashMatch[1]);
      } else {
        setShowSlash(false);
        setSlashFilter('');
      }
    },
  });

  const markdownContent = editor?.storage?.markdown?.getMarkdown() ?? '';

  const handleSave = useCallback(
    async (content: string) => {
      await updateNote(noteId, { content, title });
    },
    [noteId, title],
  );

  const { saveStatus } = useAutoSave(noteId, markdownContent, handleSave);

  const handleTitleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setTitle(e.target.value);
    onTitleChange?.(e.target.value);
  };

  useEffect(() => {
    if (title !== initialTitle) {
      updateNote(noteId, { title }).catch(() => {});
    }
  }, [title, noteId, initialTitle]);

  const executeSlashCommand = (cmd: (typeof slashCommands)[0]) => {
    if (!editor) return;
    const { from } = editor.state.selection;
    const textBefore = editor.state.doc.textBetween(Math.max(0, from - 20), from, '\n');
    const slashMatch = textBefore.match(/\/([^\s/]*)$/);
    if (slashMatch) {
      editor.chain().focus().deleteRange({ from: from - slashMatch[0].length, to: from }).run();
    }
    cmd.action(editor);
    setShowSlash(false);
  };

  const filteredCommands = slashCommands.filter((cmd) =>
    cmd.label.toLowerCase().includes(slashFilter.toLowerCase()),
  );

  if (!editor) return null;

  return (
    <div className="max-w-3xl mx-auto">
      {/* Title */}
      <input
        type="text"
        value={title}
        onChange={handleTitleChange}
        placeholder="无标题"
        className="w-full text-3xl font-bold text-gray-900 border-none outline-none mb-2 bg-transparent placeholder-gray-300"
        aria-label="笔记标题"
      />

      {/* Save status */}
      <div className="flex items-center gap-2 text-xs mb-6">
        <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-medium ${
          saveStatus === 'saving'
            ? 'bg-amber-50 text-amber-600 border border-amber-100/50'
            : saveStatus === 'saved'
            ? 'bg-emerald-50 text-emerald-600 border border-emerald-100/50'
            : saveStatus === 'failed'
            ? 'bg-red-50 text-red-500 border border-red-100/50'
            : 'bg-gray-50 text-gray-400 border border-gray-100/50'
        }`}>
          <span className={`w-1.5 h-1.5 rounded-full ${
            saveStatus === 'saving' ? 'bg-amber-400 animate-pulse' :
            saveStatus === 'saved' ? 'bg-emerald-400' :
            saveStatus === 'failed' ? 'bg-red-400' : 'bg-gray-300'
          }`} />
          {saveStatus === 'saving' && '保存中'}
          {saveStatus === 'saved' && '已保存'}
          {saveStatus === 'failed' && '保存失败'}
          {saveStatus === 'idle' && '就绪'}
        </span>
      </div>

      {/* BubbleMenu */}
      <BubbleMenu
        editor={editor}
        className="glass-card rounded-xl flex p-1 gap-0.5 animate-scale-in"
      >
        <BubbleButton active={editor.isActive('bold')} onClick={() => editor.chain().focus().toggleBold().run()} label="B" title="加粗" />
        <BubbleButton active={editor.isActive('italic')} onClick={() => editor.chain().focus().toggleItalic().run()} label="I" title="斜体" />
        <BubbleButton active={editor.isActive('strike')} onClick={() => editor.chain().focus().toggleStrike().run()} label="S" title="删除线" />
        <BubbleButton active={editor.isActive('code')} onClick={() => editor.chain().focus().toggleCode().run()} label="<>" title="行内代码" />
        <BubbleButton active={editor.isActive('highlight')} onClick={() => editor.chain().focus().toggleHighlight().run()} label="H" title="高亮" />
      </BubbleMenu>

      {/* Editor */}
      <div className="prose prose-sm max-w-none prose-headings:text-gray-800 prose-p:text-gray-600 prose-a:text-indigo-500">
        <EditorContent editor={editor} />
      </div>

      {/* Slash command menu */}
      {showSlash && filteredCommands.length > 0 && (
        <div className="absolute glass-card rounded-xl py-1.5 w-52 z-40 animate-scale-in">
          {filteredCommands.map((cmd) => (
            <button
              key={cmd.label}
              onClick={() => executeSlashCommand(cmd)}
              className="w-full text-left px-3 py-2 text-sm hover:bg-indigo-50/50 flex items-center gap-3 transition-colors duration-150"
            >
              <span className="w-7 h-7 flex items-center justify-center rounded-lg bg-gray-50 text-gray-400 font-mono text-xs">
                {cmd.icon}
              </span>
              <span className="text-gray-700">{cmd.label}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function BubbleButton({
  active,
  onClick,
  label,
  title,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
  title: string;
}) {
  return (
    <button
      onClick={onClick}
      title={title}
      className={`px-2.5 py-1.5 text-xs rounded-lg font-medium transition-all duration-150 ${
        active
          ? 'bg-indigo-100 text-indigo-700'
          : 'text-gray-500 hover:bg-gray-100/80 hover:text-gray-700'
      }`}
    >
      {label}
    </button>
  );
}
