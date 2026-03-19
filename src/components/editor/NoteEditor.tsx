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

/** Slash command menu items */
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
      // Check for slash command trigger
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

  // Update title in DB when it changes (debounced via content change)
  useEffect(() => {
    if (title !== initialTitle) {
      updateNote(noteId, { title }).catch(() => {});
    }
  }, [title, noteId, initialTitle]);

  const executeSlashCommand = (cmd: (typeof slashCommands)[0]) => {
    if (!editor) return;
    // Remove the slash text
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
      {/* Title input */}
      <input
        type="text"
        value={title}
        onChange={handleTitleChange}
        placeholder="无标题"
        className="w-full text-3xl font-bold text-gray-900 border-none outline-none mb-4 bg-transparent placeholder-gray-300"
        aria-label="笔记标题"
      />

      {/* Save status indicator */}
      <div className="text-xs text-gray-400 mb-3">
        {saveStatus === 'saving' && '保存中...'}
        {saveStatus === 'saved' && '已保存'}
        {saveStatus === 'failed' && '保存失败，正在重试'}
      </div>

      {/* BubbleMenu - floating toolbar */}
      <BubbleMenu editor={editor} className="bg-white border border-gray-200 rounded-lg shadow-lg flex p-1 gap-0.5">
        <BubbleButton
          active={editor.isActive('bold')}
          onClick={() => editor.chain().focus().toggleBold().run()}
          label="B"
          title="加粗"
        />
        <BubbleButton
          active={editor.isActive('italic')}
          onClick={() => editor.chain().focus().toggleItalic().run()}
          label="I"
          title="斜体"
        />
        <BubbleButton
          active={editor.isActive('strike')}
          onClick={() => editor.chain().focus().toggleStrike().run()}
          label="S"
          title="删除线"
        />
        <BubbleButton
          active={editor.isActive('code')}
          onClick={() => editor.chain().focus().toggleCode().run()}
          label="<>"
          title="行内代码"
        />
        <BubbleButton
          active={editor.isActive('highlight')}
          onClick={() => editor.chain().focus().toggleHighlight().run()}
          label="H"
          title="高亮"
        />
      </BubbleMenu>

      {/* Editor content */}
      <div className="prose prose-sm max-w-none">
        <EditorContent editor={editor} />
      </div>

      {/* Slash command menu */}
      {showSlash && filteredCommands.length > 0 && (
        <div className="absolute bg-white border border-gray-200 rounded-lg shadow-lg py-1 w-48 z-40">
          {filteredCommands.map((cmd) => (
            <button
              key={cmd.label}
              onClick={() => executeSlashCommand(cmd)}
              className="w-full text-left px-3 py-2 text-sm hover:bg-gray-50 flex items-center gap-2"
            >
              <span className="w-6 text-center text-gray-400 font-mono text-xs">{cmd.icon}</span>
              <span>{cmd.label}</span>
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
      className={`px-2 py-1 text-xs rounded ${
        active ? 'bg-blue-100 text-blue-700' : 'text-gray-600 hover:bg-gray-100'
      }`}
    >
      {label}
    </button>
  );
}
