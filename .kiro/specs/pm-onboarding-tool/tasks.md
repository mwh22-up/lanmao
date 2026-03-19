# 实施计划：产品经理入职Landing工具

## 概述

基于 React 18 + TypeScript + Vite 技术栈，按分层架构逐步实现笔记编辑、知识库管理、搜索和数据持久化功能。每个任务增量构建，确保无孤立代码。

## 任务

- [x] 1. 项目初始化与基础架构搭建
  - [x] 1.1 初始化 Vite + React + TypeScript 项目，安装核心依赖
    - 使用 Vite 创建项目，安装 React 18、React Router v6、Tailwind CSS、Dexie.js、TipTap、Fuse.js、fast-check、Vitest
    - 配置 Tailwind CSS 和 Vitest
    - _需求: 8.1, 8.2_
  - [x] 1.2 定义核心 TypeScript 类型与接口
    - 创建 `src/types/index.ts`，定义 Note、KnowledgeEntry、StoredFile、NoteFilter、ParsedDocument、DocumentSection、SearchResult、GlobalSearchResult、ExportData、HighlightRange 等类型
    - _需求: 1.1, 3.1, 4.4, 5.8_
  - [x] 1.3 创建 Dexie 数据库定义与初始化
    - 创建 `src/db/database.ts`，定义 AppDatabase 类，包含 notes、knowledgeEntries、files 三张表及索引
    - _需求: 7.1_

- [x] 2. 笔记服务层实现
  - [x] 2.1 实现 NoteService 核心 CRUD 操作
    - 创建 `src/services/noteService.ts`，实现 createNote、getNote、updateNote、deleteNote（移入回收站）、permanentDelete、restoreNote、listNotes
    - _需求: 1.1, 3.1, 3.5_
  - [x] 2.2 实现标签管理功能
    - 在 NoteService 中实现 addTag、removeTag，强制标签数量上限为10
    - _需求: 3.3, 3.4_
  - [x] 2.3 实现笔记搜索与标签筛选
    - 在 NoteService 中实现 searchNotes（关键词搜索）和 listNotes 的标签筛选逻辑
    - _需求: 3.2, 3.4_
  - [x] 2.4 实现回收站30天自动清理
    - 在 NoteService 中实现 cleanupTrash，删除 deletedAt 超过30天的笔记
    - _需求: 3.6_
  - [x] 2.5 实现 Markdown 序列化与反序列化
    - 在 NoteService 中实现 serializeToMarkdown 和 deserializeFromMarkdown，基于 tiptap-markdown
    - _需求: 2.2, 2.3, 2.4_
  - [x] 2.6 实现笔记导出为 .md 文件
    - 在 NoteService 中实现 exportAsMarkdownFile，触发浏览器下载
    - _需求: 2.7_
  - [ ]* 2.7 属性测试：Markdown 往返一致性
    - **Property 1: Markdown 往返一致性**
    - **验证: 需求 2.4**
  - [ ]* 2.8 属性测试：笔记搜索返回关键词匹配结果
    - **Property 2: 笔记搜索关键词匹配**
    - **验证: 需求 3.2**
  - [ ]* 2.9 属性测试：标签数量上限约束
    - **Property 3: 标签数量上限约束**
    - **验证: 需求 3.3**
  - [ ]* 2.10 属性测试：标签筛选正确性
    - **Property 4: 标签筛选正确性**
    - **验证: 需求 3.4**
  - [ ]* 2.11 属性测试：删除操作移入回收站
    - **Property 5: 删除移入回收站**
    - **验证: 需求 3.5**
  - [ ]* 2.12 属性测试：回收站30天自动清理
    - **Property 6: 回收站30天清理**
    - **验证: 需求 3.6**
  - [ ]* 2.13 属性测试：笔记列表元数据完整性
    - **Property 8: 笔记列表元数据完整性**
    - **验证: 需求 3.1**

- [x] 3. 检查点 - 笔记服务验证
  - 确保所有测试通过，如有疑问请向用户确认。

- [x] 4. 文件解析服务实现
  - [x] 4.1 实现 ParserService 文件格式验证与路由
    - 创建 `src/services/parserService.ts`，实现 isSupportedFormat 和 parseFile（根据文件类型分发到对应解析器）
    - 支持格式：PDF、DOCX、PPTX、TXT、Markdown；单文件大小上限50MB
    - _需求: 4.1, 4.2, 4.5_
  - [x] 4.2 实现各格式文件解析器
    - 实现 parsePDF（基于 pdf.js）、parseDOCX（基于 mammoth）、parsePPTX（基于 pptx-parser）、parseTXT、parseMarkdown
    - 每个解析器返回 ParsedDocument，包含 sections、summary（≤500字）、rawText、metadata
    - _需求: 5.1, 5.2, 5.3, 5.4, 5.6, 5.7_
  - [ ]* 4.3 属性测试：文件上传验证
    - **Property 7: 文件上传验证**
    - **验证: 需求 4.1, 4.2**
  - [ ]* 4.4 属性测试：摘要长度约束
    - **Property 11: 摘要长度约束**
    - **验证: 需求 5.6**

- [x] 5. 知识库服务实现
  - [x] 5.1 实现 KBService 核心功能
    - 创建 `src/services/kbService.ts`，实现 addDocument（调用 ParserService 解析后存储）、getDocument、listDocuments、deleteDocument
    - _需求: 4.3, 4.4, 5.1_
  - [x] 5.2 实现知识库索引构建
    - 在 KBService 中实现 buildIndex 和 rebuildAllIndexes，按章节/段落粒度建立索引
    - _需求: 5.5_
  - [x] 5.3 实现知识条目 JSON 序列化与反序列化
    - 在 KBService 中实现 serializeEntry 和 deserializeEntry
    - _需求: 5.8, 5.9, 5.10_
  - [ ]* 5.4 属性测试：上传文件元数据完整性
    - **Property 9: 上传文件元数据完整性**
    - **验证: 需求 4.4**
  - [ ]* 5.5 属性测试：解析索引覆盖所有章节
    - **Property 10: 解析索引覆盖章节**
    - **验证: 需求 5.5**
  - [ ]* 5.6 属性测试：知识条目 JSON 往返一致性
    - **Property 12: 知识条目 JSON 往返一致性**
    - **验证: 需求 5.10**

- [x] 6. 搜索服务实现
  - [x] 6.1 实现 SearchService 知识库搜索
    - 创建 `src/services/searchService.ts`，基于 Fuse.js 实现 searchKnowledge，支持模糊搜索、高亮、相关度排序
    - _需求: 6.1, 6.2, 6.3, 6.4_
  - [x] 6.2 实现全局搜索
    - 在 SearchService 中实现 globalSearch，合并笔记和知识库搜索结果，标注来源模块
    - _需求: 8.4, 8.5_
  - [ ]* 6.3 属性测试：模糊搜索召回率
    - **Property 13: 模糊搜索召回率**
    - **验证: 需求 6.2**
  - [ ]* 6.4 属性测试：搜索结果高亮与排序
    - **Property 14: 搜索结果高亮与排序**
    - **验证: 需求 6.3, 6.4**
  - [ ]* 6.5 属性测试：全局搜索来源标注
    - **Property 16: 全局搜索来源标注**
    - **验证: 需求 8.5**

- [x] 7. 检查点 - 服务层完整性验证
  - 确保所有测试通过，如有疑问请向用户确认。

- [x] 8. 导出导入服务实现
  - [x] 8.1 实现 ExportService
    - 创建 `src/services/exportService.ts`，实现 exportAll（导出全部数据为 JSON Blob）、importAll（从 JSON 导入）、validateImportData（数据格式校验）
    - _需求: 7.2, 7.3, 7.4_
  - [ ]* 8.2 属性测试：数据导出/导入往返一致性
    - **Property 15: 数据导出/导入往返一致性**
    - **验证: 需求 7.4**

- [x] 9. 自定义 Hooks 实现
  - [x] 9.1 实现 useAutoSave Hook
    - 创建 `src/hooks/useAutoSave.ts`，实现2秒防抖自动保存，支持保存状态反馈（已保存/保存失败）和失败重试（5秒后重试，最多3次）
    - _需求: 2.1, 2.5, 2.6_
  - [x] 9.2 实现 useSearch Hook
    - 创建 `src/hooks/useSearch.ts`，实现搜索防抖（300ms），封装 SearchService 调用
    - _需求: 3.2, 6.1_

- [x] 10. UI 组件 - 全局布局与导航
  - [x] 10.1 实现全局导航布局组件
    - 创建 `src/components/layout/NavLayout.tsx`，实现固定左侧导航栏（笔记、知识库入口）、当前模块高亮、顶部全局搜索框
    - 配置 React Router 路由
    - _需求: 8.1, 8.2, 8.3, 8.4_
  - [x] 10.2 实现通用组件
    - 创建确认对话框 `ConfirmDialog`、Toast 提示组件、搜索框组件
    - _需求: 3.5, 8.4_

- [x] 11. UI 组件 - 笔记模块
  - [x] 11.1 实现 TipTap 富文本编辑器组件
    - 创建 `src/components/editor/NoteEditor.tsx`，集成 TipTap 扩展（StarterKit、Link、Image、Highlight、Placeholder、Markdown）
    - 实现浮动工具栏（BubbleMenu）和 /命令菜单（SlashCommand 自定义扩展）
    - 实现 Block 拖拽排序（DragHandle 自定义扩展）
    - 集成 useAutoSave Hook
    - _需求: 1.1, 1.2, 1.3, 1.4, 1.5, 2.1, 2.5_
  - [x] 11.2 实现笔记列表页
    - 创建 `src/components/notes/NoteList.tsx`，展示笔记列表（标题、创建时间、修改时间）、搜索框、标签筛选、新建/删除按钮
    - 创建 `src/components/notes/TagManager.tsx`，实现标签添加/删除 UI
    - _需求: 3.1, 3.2, 3.3, 3.4, 3.5_
  - [x] 11.3 实现回收站页面
    - 创建回收站列表视图，支持恢复和永久删除操作
    - _需求: 3.5, 3.6_

- [x] 12. UI 组件 - 知识库模块
  - [x] 12.1 实现文件上传组件
    - 创建 `src/components/knowledge/FileUploader.tsx`，支持拖拽上传和点击上传，显示上传进度、格式/大小校验提示
    - _需求: 4.1, 4.2, 4.3, 4.5_
  - [x] 12.2 实现知识库文件列表与详情页
    - 创建 `src/components/knowledge/KnowledgeList.tsx`，展示文件列表（文件名、类型、大小、上传时间、解析状态）
    - 创建知识条目详情视图，展示摘要和章节内容
    - _需求: 4.4, 5.1, 5.5, 5.6_
  - [x] 12.3 实现知识库搜索结果组件
    - 创建 `src/components/knowledge/SearchResults.tsx`，展示搜索结果列表，高亮匹配关键词，按相关度排序，点击跳转详情
    - _需求: 6.1, 6.2, 6.3, 6.4, 6.5, 6.6_

- [x] 13. 全局集成与串联
  - [x] 13.1 串联路由与页面
    - 在 `App.tsx` 中配置路由：笔记列表、笔记编辑、知识库、回收站
    - 将 NavLayout 作为根布局组件，集成全局搜索
    - _需求: 8.1, 8.2, 8.5_
  - [x] 13.2 集成数据导出/导入入口
    - 在导航栏或设置区域添加"导出数据"和"导入数据"按钮，连接 ExportService
    - _需求: 7.2, 7.3_
  - [x] 13.3 集成回收站自动清理
    - 在应用启动时调用 cleanupTrash，清理超过30天的回收站笔记
    - _需求: 3.6_

- [x] 14. 最终检查点 - 全部功能验证
  - 确保所有测试通过，如有疑问请向用户确认。

## 备注

- 标记 `*` 的任务为可选任务，可跳过以加速 MVP 交付
- 每个任务引用了具体的需求编号，确保可追溯性
- 检查点用于增量验证，确保每个阶段的正确性
- 属性测试验证通用正确性属性，单元测试验证具体示例和边界情况
