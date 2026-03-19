# 设计文档：产品经理入职Landing工具

## 概述

本设计文档描述产品经理入职Landing工具的技术架构与实现方案。该工具是一款纯前端Web应用，采用Local-first架构，核心功能包括富文本笔记编辑（类飞书文档体验）和知识库管理（资料上传、解析、模糊搜索）。所有数据存储在浏览器IndexedDB中，支持离线使用和JSON格式的数据导出/导入。

### 技术选型

| 技术领域 | 选型 | 理由 |
|---------|------|------|
| 前端框架 | React 18 + TypeScript | 组件化开发，类型安全，生态成熟 |
| 构建工具 | Vite | 快速开发体验，开箱即用的TypeScript支持 |
| 富文本编辑器 | TipTap (基于ProseMirror) | 支持Block编辑、/命令菜单、拖拽排序、浮动工具栏，高度可定制 |
| Markdown序列化 | tiptap-markdown | TipTap官方Markdown扩展，支持双向转换 |
| 本地存储 | Dexie.js (IndexedDB封装) | 简洁的API，支持索引、事务，TypeScript友好 |
| 文件解析 | pdf.js (PDF), mammoth (DOCX), pptx-parser (PPTX) | 纯前端解析，无需后端服务 |
| 模糊搜索 | Fuse.js | 轻量级模糊搜索库，支持加权评分和高亮 |
| 路由 | React Router v6 | 前端路由管理 |
| 样式方案 | Tailwind CSS | 快速UI开发，一致的设计系统 |
| 测试框架 | Vitest + fast-check | 单元测试 + 属性测试 |

## 架构

### 整体架构

采用分层架构，自上而下分为：展示层 → 业务逻辑层 → 数据访问层 → 存储层。

```mermaid
graph TB
    subgraph 展示层
        A[全局导航 NavLayout]
        B[笔记编辑器 NoteEditor]
        C[笔记列表 NoteList]
        D[知识库 KnowledgeBase]
        E[文件上传 FileUploader]
        F[搜索组件 SearchBar]
    end

    subgraph 业务逻辑层
        G[笔记服务 NoteService]
        H[知识库服务 KBService]
        I[文件解析服务 ParserService]
        J[搜索服务 SearchService]
        K[导出导入服务 ExportService]
    end

    subgraph 数据访问层
        L[Dexie Database]
    end

    subgraph 存储层
        M[(IndexedDB)]
    end

    A --> B & C & D & E & F
    B --> G
    C --> G
    D --> H
    E --> I
    F --> J
    G & H --> K
    G & H & I & J & K --> L
    L --> M
```

### 模块划分

```
src/
├── components/          # UI组件
│   ├── layout/          # 布局组件（导航栏、侧边栏）
│   ├── editor/          # 编辑器组件（TipTap编辑器、工具栏、命令菜单）
│   ├── notes/           # 笔记相关组件（列表、标签管理）
│   ├── knowledge/       # 知识库组件（文件列表、搜索结果）
│   └── common/          # 通用组件（搜索框、确认对话框、Toast）
├── services/            # 业务逻辑服务
│   ├── noteService.ts   # 笔记CRUD、自动保存、Markdown序列化
│   ├── kbService.ts     # 知识库管理、索引构建
│   ├── parserService.ts # 文件解析（PDF/DOCX/PPTX/TXT/MD）
│   ├── searchService.ts # 模糊搜索（Fuse.js封装）
│   └── exportService.ts # 数据导出/导入
├── db/                  # 数据访问层
│   └── database.ts      # Dexie数据库定义与初始化
├── types/               # TypeScript类型定义
│   └── index.ts
├── hooks/               # 自定义React Hooks
│   ├── useAutoSave.ts   # 自动保存Hook
│   └── useSearch.ts     # 搜索防抖Hook
├── App.tsx
└── main.tsx
```


## 组件与接口

### 1. 笔记编辑器组件 (NoteEditor)

基于TipTap构建，提供类飞书文档的编辑体验。

```typescript
// 编辑器配置
interface NoteEditorProps {
  noteId: string;
  initialContent?: string; // Markdown格式
  onSave: (markdown: string) => Promise<void>;
}

// TipTap扩展配置
const editorExtensions = [
  StarterKit,           // 基础格式（标题、加粗、斜体、列表、代码块、引用、分割线）
  Link,                 // 超链接
  Image,                // 图片插入
  Highlight,            // 高亮
  Placeholder,          // 占位提示
  SlashCommand,         // /命令菜单（自定义扩展）
  DragHandle,           // Block拖拽排序（自定义扩展）
  BubbleMenuExtension,  // 浮动工具栏
  Markdown,             // Markdown序列化/反序列化
];
```

### 2. 笔记服务 (NoteService)

```typescript
interface NoteService {
  // 笔记CRUD
  createNote(): Promise<Note>;
  getNote(id: string): Promise<Note | undefined>;
  updateNote(id: string, updates: Partial<Note>): Promise<void>;
  deleteNote(id: string): Promise<void>;  // 移入回收站
  permanentDelete(id: string): Promise<void>;
  restoreNote(id: string): Promise<void>;

  // 笔记列表与搜索
  listNotes(filter?: NoteFilter): Promise<Note[]>;
  searchNotes(keyword: string): Promise<Note[]>;

  // 标签管理
  addTag(noteId: string, tag: string): Promise<void>;
  removeTag(noteId: string, tag: string): Promise<void>;

  // Markdown序列化
  serializeToMarkdown(editorContent: JSONContent): string;
  deserializeFromMarkdown(markdown: string): JSONContent;

  // 导出
  exportAsMarkdownFile(noteId: string): Promise<void>;

  // 回收站清理
  cleanupTrash(): Promise<void>;  // 删除超过30天的回收站笔记
}
```

### 3. 文件解析服务 (ParserService)

```typescript
interface ParserService {
  parseFile(file: File): Promise<ParsedDocument>;
  parsePDF(file: File): Promise<ParsedDocument>;
  parseDOCX(file: File): Promise<ParsedDocument>;
  parsePPTX(file: File): Promise<ParsedDocument>;
  parseTXT(file: File): Promise<ParsedDocument>;
  parseMarkdown(file: File): Promise<ParsedDocument>;
  isSupportedFormat(filename: string): boolean;
}

interface ParsedDocument {
  title: string;
  sections: DocumentSection[];
  summary: string;        // 自动生成摘要，不超过500字
  rawText: string;         // 全文纯文本，用于搜索索引
  metadata: {
    pageCount?: number;
    wordCount: number;
    parseDate: string;
  };
}

interface DocumentSection {
  heading: string;
  content: string;
  level: number;           // 标题层级 1-6
  children: DocumentSection[];
}
```

### 4. 知识库服务 (KBService)

```typescript
interface KBService {
  // 资料管理
  addDocument(file: File): Promise<KnowledgeEntry>;
  getDocument(id: string): Promise<KnowledgeEntry | undefined>;
  listDocuments(): Promise<KnowledgeEntry[]>;
  deleteDocument(id: string): Promise<void>;

  // 索引构建
  buildIndex(entry: KnowledgeEntry): Promise<void>;
  rebuildAllIndexes(): Promise<void>;

  // 序列化
  serializeEntry(entry: KnowledgeEntry): string;   // JSON序列化
  deserializeEntry(json: string): KnowledgeEntry;   // JSON反序列化
}
```

### 5. 搜索服务 (SearchService)

```typescript
interface SearchService {
  // 知识库搜索
  searchKnowledge(keyword: string): Promise<SearchResult[]>;

  // 全局搜索（笔记 + 知识库）
  globalSearch(keyword: string): Promise<GlobalSearchResult[]>;
}

interface SearchResult {
  entryId: string;
  title: string;
  matchedText: string;     // 匹配的文本片段
  highlights: HighlightRange[];  // 高亮位置
  score: number;           // 相关度评分
}

interface GlobalSearchResult extends SearchResult {
  source: 'note' | 'knowledge';
}
```

### 6. 导出导入服务 (ExportService)

```typescript
interface ExportService {
  exportAll(): Promise<Blob>;           // 导出全部数据为JSON
  importAll(file: File): Promise<void>; // 从JSON文件导入数据
  validateImportData(data: unknown): data is ExportData;
}

interface ExportData {
  version: string;
  exportDate: string;
  notes: Note[];
  knowledgeEntries: KnowledgeEntry[];
}
```

## 数据模型

### IndexedDB 数据库结构 (Dexie)

```typescript
class AppDatabase extends Dexie {
  notes!: Table<Note>;
  knowledgeEntries!: Table<KnowledgeEntry>;
  files!: Table<StoredFile>;

  constructor() {
    super('PMOnboardingTool');
    this.version(1).stores({
      notes: '++id, title, *tags, createdAt, updatedAt, isDeleted, deletedAt',
      knowledgeEntries: '++id, title, sourceFileId, createdAt',
      files: '++id, name, type, size, uploadedAt',
    });
  }
}
```

### 核心数据类型

```typescript
interface Note {
  id: string;
  title: string;
  content: string;          // Markdown格式存储
  tags: string[];           // 最多10个标签
  createdAt: string;        // ISO 8601
  updatedAt: string;        // ISO 8601
  isDeleted: boolean;       // 是否在回收站
  deletedAt?: string;       // 删除时间，用于30天自动清理
}

interface KnowledgeEntry {
  id: string;
  title: string;
  sourceFileId: string;     // 关联的原始文件ID
  sections: DocumentSection[];
  summary: string;
  rawText: string;
  createdAt: string;
  metadata: {
    pageCount?: number;
    wordCount: number;
    parseDate: string;
  };
}

interface StoredFile {
  id: string;
  name: string;
  type: string;             // MIME type
  size: number;             // 字节
  data: ArrayBuffer;        // 文件二进制数据
  uploadedAt: string;
  parseStatus: 'pending' | 'parsing' | 'completed' | 'failed';
  parseError?: string;
}

interface NoteFilter {
  keyword?: string;
  tags?: string[];
  includeDeleted?: boolean;
}

interface HighlightRange {
  start: number;
  end: number;
}
```

### 数据关系

```mermaid
erDiagram
    Note {
        string id PK
        string title
        string content
        string[] tags
        string createdAt
        string updatedAt
        boolean isDeleted
        string deletedAt
    }

    StoredFile {
        string id PK
        string name
        string type
        number size
        ArrayBuffer data
        string uploadedAt
        string parseStatus
    }

    KnowledgeEntry {
        string id PK
        string title
        string sourceFileId FK
        string summary
        string rawText
        string createdAt
    }

    StoredFile ||--o| KnowledgeEntry : "解析生成"
```


## 正确性属性 (Correctness Properties)

*属性（Property）是指在系统所有有效执行中都应成立的特征或行为——本质上是对系统应做什么的形式化陈述。属性是人类可读规格说明与机器可验证正确性保证之间的桥梁。*

### Property 1: Markdown 往返一致性

*For any* 有效的笔记编辑器内容，将其序列化为Markdown格式再反序列化为编辑器内容后，应产生与原始内容语义等价的结果。

**Validates: Requirements 2.4**

### Property 2: 笔记搜索返回关键词匹配结果

*For any* 关键词和笔记集合，搜索返回的每条笔记的标题或内容中都应包含该关键词。

**Validates: Requirements 3.2**

### Property 3: 标签数量上限约束

*For any* 笔记，其标签数量不应超过10个。当笔记已有10个标签时，添加新标签的操作应被拒绝，且标签列表保持不变。

**Validates: Requirements 3.3**

### Property 4: 标签筛选正确性

*For any* 标签和笔记集合，按该标签筛选后返回的每条笔记都应包含该标签，且所有包含该标签的笔记都应出现在结果中。

**Validates: Requirements 3.4**

### Property 5: 删除操作移入回收站

*For any* 笔记，执行删除操作后，该笔记的 `isDeleted` 应为 `true`，`deletedAt` 应被设置，且该笔记不应出现在正常笔记列表中，但应出现在回收站列表中。

**Validates: Requirements 3.5**

### Property 6: 回收站30天自动清理

*For any* 回收站中的笔记，若其 `deletedAt` 距今超过30天，执行清理操作后该笔记应被永久删除；若不足30天，该笔记应被保留。

**Validates: Requirements 3.6**

### Property 7: 文件上传验证

*For any* 文件，若其扩展名属于支持列表（PDF、DOCX、PPTX、TXT、Markdown）且大小不超过50MB，系统应接受该文件；否则应拒绝并返回相应错误信息。

**Validates: Requirements 4.1, 4.2**

### Property 8: 笔记列表元数据完整性

*For any* 笔记，在笔记列表中展示时应包含标题、创建时间和最后修改时间三个字段，且这些字段均不为空。

**Validates: Requirements 3.1**

### Property 9: 上传文件元数据完整性

*For any* 已上传的文件，在文件列表中应包含文件名、文件类型、文件大小和上传时间四个字段，且这些字段均不为空。

**Validates: Requirements 4.4**

### Property 10: 解析索引覆盖所有章节

*For any* 成功解析的文档，知识库索引应包含该文档所有章节的条目，索引条目数量应大于等于文档章节数量。

**Validates: Requirements 5.5**

### Property 11: 摘要长度约束

*For any* 成功解析的文档，生成的摘要长度不应超过500个字符。

**Validates: Requirements 5.6**

### Property 12: 知识条目 JSON 往返一致性

*For any* 有效的知识条目（KnowledgeEntry），将其序列化为JSON再反序列化后，应产生与原始知识条目等价的对象。

**Validates: Requirements 5.10**

### Property 13: 模糊搜索召回率

*For any* 关键词，若知识库中存在内容包含该关键词精确子串的条目，则搜索结果中应包含该条目。

**Validates: Requirements 6.2**

### Property 14: 搜索结果正确性（高亮与排序）

*For any* 搜索查询和结果列表，每条结果的高亮范围应对应实际匹配的关键词位置，且结果列表应按相关度评分降序排列。

**Validates: Requirements 6.3, 6.4**

### Property 15: 数据导出/导入往返一致性

*For any* 有效的系统数据（包含笔记和知识库条目），导出为JSON文件再导入后，应产生与原始数据等价的系统状态。

**Validates: Requirements 7.4**

### Property 16: 全局搜索来源标注

*For any* 全局搜索结果，每条结果应标注其来源模块（'note' 或 'knowledge'），且来源标注应与实际数据来源一致。

**Validates: Requirements 8.5**


## 错误处理

### 错误分类与处理策略

| 错误场景 | 处理策略 | 用户反馈 |
|---------|---------|---------|
| 笔记自动保存失败 | 5秒后自动重试，最多重试3次 | 底部显示"保存失败，正在重试" |
| 文件格式不支持 | 拒绝上传，不存储文件 | 提示"不支持的文件格式，请上传PDF、DOCX、PPTX、TXT或Markdown文件" |
| 文件超过50MB | 拒绝上传 | 提示"文件大小超过50MB限制" |
| 文件解析失败 | 标记parseStatus为'failed'，保留原始文件 | 提示"该文件无法解析文本内容，建议上传含文字层的文件" |
| IndexedDB存储空间不足 | 捕获QuotaExceededError | 提示"存储空间不足，请清理回收站或导出数据后删除部分内容" |
| JSON导入数据格式无效 | 验证失败，不执行导入 | 提示"导入文件格式无效，请确认是本工具导出的备份文件" |
| 搜索无结果 | 返回空列表 | 提示"未找到相关内容，请尝试其他关键词" |
| 标签数量超限 | 拒绝添加 | 提示"每条笔记最多添加10个标签" |

### 错误处理原则

1. 所有错误不应导致数据丢失或应用崩溃
2. 错误提示使用用户友好的中文描述
3. 可恢复的错误（如保存失败）自动重试
4. 不可恢复的错误（如格式不支持）给出明确的操作建议
5. 所有错误在控制台记录详细日志，便于调试

## 测试策略

### 双重测试方法

本项目采用单元测试与属性测试相结合的策略，确保全面的正确性覆盖。

#### 单元测试 (Vitest)

单元测试聚焦于具体示例、边界情况和错误条件：

- 编辑器打开空白页面（需求1.1）
- 自动保存触发时机（需求2.1）
- 保存失败重试逻辑（需求2.6）
- Markdown文件导出（需求2.7）
- 不支持的文件格式拒绝（需求4.5）
- 文件解析失败处理（需求5.7）
- 搜索无结果提示（需求6.6）
- 导航栏渲染正确入口（需求8.1）
- 全局搜索框渲染（需求8.4）

#### 属性测试 (fast-check)

属性测试验证在所有有效输入上成立的通用属性。每个属性测试对应设计文档中的一个正确性属性。

配置要求：
- 每个属性测试至少运行 100 次迭代
- 每个测试必须以注释标注对应的设计属性
- 标注格式：`Feature: pm-onboarding-tool, Property {number}: {property_text}`

属性测试覆盖：

| 属性编号 | 属性名称 | 测试文件 |
|---------|---------|---------|
| Property 1 | Markdown往返一致性 | `noteService.property.test.ts` |
| Property 2 | 笔记搜索关键词匹配 | `searchService.property.test.ts` |
| Property 3 | 标签数量上限约束 | `noteService.property.test.ts` |
| Property 4 | 标签筛选正确性 | `noteService.property.test.ts` |
| Property 5 | 删除移入回收站 | `noteService.property.test.ts` |
| Property 6 | 回收站30天清理 | `noteService.property.test.ts` |
| Property 7 | 文件上传验证 | `parserService.property.test.ts` |
| Property 8 | 笔记列表元数据完整性 | `noteService.property.test.ts` |
| Property 9 | 上传文件元数据完整性 | `kbService.property.test.ts` |
| Property 10 | 解析索引覆盖章节 | `kbService.property.test.ts` |
| Property 11 | 摘要长度约束 | `kbService.property.test.ts` |
| Property 12 | 知识条目JSON往返一致性 | `kbService.property.test.ts` |
| Property 13 | 模糊搜索召回率 | `searchService.property.test.ts` |
| Property 14 | 搜索结果高亮与排序 | `searchService.property.test.ts` |
| Property 15 | 数据导出/导入往返一致性 | `exportService.property.test.ts` |
| Property 16 | 全局搜索来源标注 | `searchService.property.test.ts` |

### 属性测试库

- 使用 `fast-check` 作为属性测试库
- 不从零实现属性测试框架
- 每个正确性属性由单个属性测试实现

### 测试示例

```typescript
// Feature: pm-onboarding-tool, Property 1: Markdown往返一致性
import { fc } from 'fast-check';

test('Markdown round-trip preserves content', () => {
  fc.assert(
    fc.property(
      validEditorContentArbitrary(),
      (content) => {
        const markdown = serializeToMarkdown(content);
        const restored = deserializeFromMarkdown(markdown);
        expect(restored).toEqual(content);
      }
    ),
    { numRuns: 100 }
  );
});

// Feature: pm-onboarding-tool, Property 12: 知识条目JSON往返一致性
test('KnowledgeEntry JSON round-trip', () => {
  fc.assert(
    fc.property(
      knowledgeEntryArbitrary(),
      (entry) => {
        const json = serializeEntry(entry);
        const restored = deserializeEntry(json);
        expect(restored).toEqual(entry);
      }
    ),
    { numRuns: 100 }
  );
});
```
