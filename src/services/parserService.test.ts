import { describe, it, expect } from 'vitest';
import {
  isSupportedFormat,
  parseFile,
  parseTXT,
  parseMarkdown,
} from './parserService';

// Helper to create a File from text content.
function makeTextFile(name: string, content: string): File {
  return new File([content], name, { type: 'text/plain' });
}

// Helper to create a minimal File object with a given name and size.
function makeFile(name: string, sizeBytes: number = 100): File {
  const buf = new ArrayBuffer(sizeBytes);
  return new File([buf], name, { type: 'application/octet-stream' });
}

describe('ParserService', () => {
  // -------------------------------------------------------------------
  // isSupportedFormat
  // -------------------------------------------------------------------
  describe('isSupportedFormat', () => {
    it.each([
      'report.pdf',
      'doc.docx',
      'slides.pptx',
      'readme.txt',
      'notes.md',
    ])('should accept supported file: %s', (name) => {
      expect(isSupportedFormat(name)).toBe(true);
    });

    it.each([
      'REPORT.PDF',
      'Doc.DOCX',
      'Slides.Pptx',
      'README.TXT',
      'NOTES.MD',
    ])('should be case-insensitive: %s', (name) => {
      expect(isSupportedFormat(name)).toBe(true);
    });

    it.each([
      'image.png',
      'archive.zip',
      'spreadsheet.xlsx',
      'video.mp4',
      'noextension',
      '',
      'tricky.pdf.exe',
    ])('should reject unsupported file: %s', (name) => {
      expect(isSupportedFormat(name)).toBe(false);
    });

    it('should reject a filename ending with a dot', () => {
      expect(isSupportedFormat('file.')).toBe(false);
    });
  });

  // -------------------------------------------------------------------
  // parseFile — validation
  // -------------------------------------------------------------------
  describe('parseFile — validation', () => {
    it('should reject unsupported format with descriptive error', async () => {
      const file = makeFile('photo.png');
      await expect(parseFile(file)).rejects.toThrow(
        '不支持的文件格式，请上传PDF、DOCX、PPTX、TXT或Markdown文件',
      );
    });

    it('should reject file exceeding 50 MB', async () => {
      const oversize = 50 * 1024 * 1024 + 1;
      const file = makeFile('big.pdf', oversize);
      await expect(parseFile(file)).rejects.toThrow('文件大小超过50MB限制');
    });
  });

  // -------------------------------------------------------------------
  // parseTXT
  // -------------------------------------------------------------------
  describe('parseTXT', () => {
    it('should parse plain text without headings', async () => {
      const file = makeTextFile('notes.txt', 'Hello world\nSecond line');
      const result = await parseTXT(file);

      expect(result.title).toBe('notes');
      expect(result.rawText).toBe('Hello world\nSecond line');
      expect(result.summary).toBe('Hello world\nSecond line');
      expect(result.metadata.wordCount).toBe(4);
      expect(result.metadata.parseDate).toBeTruthy();
      expect(result.sections).toHaveLength(1);
      expect(result.sections[0].heading).toBe('');
      expect(result.sections[0].level).toBe(0);
    });

    it('should parse headings marked with #', async () => {
      const content = '# Title\nSome content\n## Subtitle\nMore content';
      const file = makeTextFile('doc.txt', content);
      const result = await parseTXT(file);

      expect(result.sections).toHaveLength(2);
      expect(result.sections[0].heading).toBe('Title');
      expect(result.sections[0].level).toBe(1);
      expect(result.sections[0].content).toBe('Some content');
      expect(result.sections[1].heading).toBe('Subtitle');
      expect(result.sections[1].level).toBe(2);
      expect(result.sections[1].content).toBe('More content');
    });

    it('should handle content before first heading', async () => {
      const content = 'Preamble text\n# Heading\nBody';
      const file = makeTextFile('doc.txt', content);
      const result = await parseTXT(file);

      expect(result.sections).toHaveLength(2);
      expect(result.sections[0].heading).toBe('');
      expect(result.sections[0].content).toBe('Preamble text');
      expect(result.sections[1].heading).toBe('Heading');
    });

    it('should throw on empty file', async () => {
      const file = makeTextFile('empty.txt', '');
      await expect(parseTXT(file)).rejects.toThrow(
        '该文件无法解析文本内容，建议上传含文字层的文件',
      );
    });

    it('should throw on whitespace-only file', async () => {
      const file = makeTextFile('blank.txt', '   \n  \n  ');
      await expect(parseTXT(file)).rejects.toThrow(
        '该文件无法解析文本内容，建议上传含文字层的文件',
      );
    });

    it('should generate summary ≤ 500 chars', async () => {
      const longText = 'A'.repeat(1000);
      const file = makeTextFile('long.txt', longText);
      const result = await parseTXT(file);

      expect(result.summary.length).toBeLessThanOrEqual(500);
      expect(result.summary).toBe('A'.repeat(500));
    });

    it('should handle multiple heading levels', async () => {
      const content = '# H1\nA\n## H2\nB\n### H3\nC\n#### H4\nD\n##### H5\nE\n###### H6\nF';
      const file = makeTextFile('levels.txt', content);
      const result = await parseTXT(file);

      expect(result.sections).toHaveLength(6);
      for (let i = 0; i < 6; i++) {
        expect(result.sections[i].level).toBe(i + 1);
      }
    });
  });

  // -------------------------------------------------------------------
  // parseMarkdown
  // -------------------------------------------------------------------
  describe('parseMarkdown', () => {
    it('should parse markdown with headings', async () => {
      const content = '# Introduction\nHello world\n## Details\nSome details here';
      const file = makeTextFile('readme.md', content);
      const result = await parseMarkdown(file);

      expect(result.title).toBe('readme');
      expect(result.sections).toHaveLength(2);
      expect(result.sections[0].heading).toBe('Introduction');
      expect(result.sections[0].level).toBe(1);
      expect(result.sections[0].content).toBe('Hello world');
      expect(result.sections[1].heading).toBe('Details');
      expect(result.sections[1].level).toBe(2);
      expect(result.sections[1].content).toBe('Some details here');
    });

    it('should parse markdown without headings', async () => {
      const content = 'Just some plain text\nwith multiple lines';
      const file = makeTextFile('plain.md', content);
      const result = await parseMarkdown(file);

      expect(result.sections).toHaveLength(1);
      expect(result.sections[0].heading).toBe('');
      expect(result.sections[0].level).toBe(0);
    });

    it('should preserve rawText as original content', async () => {
      const content = '# Title\nBody text with **bold** and *italic*';
      const file = makeTextFile('formatted.md', content);
      const result = await parseMarkdown(file);

      expect(result.rawText).toBe(content);
    });

    it('should throw on empty markdown file', async () => {
      const file = makeTextFile('empty.md', '');
      await expect(parseMarkdown(file)).rejects.toThrow(
        '该文件无法解析文本内容，建议上传含文字层的文件',
      );
    });

    it('should count words correctly', async () => {
      const content = 'one two three four five';
      const file = makeTextFile('words.md', content);
      const result = await parseMarkdown(file);

      expect(result.metadata.wordCount).toBe(5);
    });

    it('should generate summary ≤ 500 chars for long markdown', async () => {
      const longContent = '# Title\n' + 'word '.repeat(200);
      const file = makeTextFile('long.md', longContent);
      const result = await parseMarkdown(file);

      expect(result.summary.length).toBeLessThanOrEqual(500);
    });

    it('should set parseDate in metadata', async () => {
      const file = makeTextFile('dated.md', '# Test\nContent');
      const before = new Date().toISOString();
      const result = await parseMarkdown(file);
      const after = new Date().toISOString();

      expect(result.metadata.parseDate >= before).toBe(true);
      expect(result.metadata.parseDate <= after).toBe(true);
    });

    it('should handle content before first heading', async () => {
      const content = 'Preamble\n# Heading\nBody';
      const file = makeTextFile('pre.md', content);
      const result = await parseMarkdown(file);

      expect(result.sections).toHaveLength(2);
      expect(result.sections[0].heading).toBe('');
      expect(result.sections[0].content).toBe('Preamble');
    });
  });

  // -------------------------------------------------------------------
  // parseFile — routing (integration)
  // -------------------------------------------------------------------
  describe('parseFile — routing', () => {
    it('should route .txt to parseTXT and return valid result', async () => {
      const file = makeTextFile('readme.txt', 'Hello');
      const result = await parseFile(file);
      expect(result.title).toBe('readme');
      expect(result.rawText).toBe('Hello');
    });

    it('should route .md to parseMarkdown and return valid result', async () => {
      const file = makeTextFile('notes.md', '# Note\nContent');
      const result = await parseFile(file);
      expect(result.title).toBe('notes');
      expect(result.sections[0].heading).toBe('Note');
    });

    it('should route uppercase extensions correctly', async () => {
      const file = new File(['Some text'], 'README.TXT', { type: 'text/plain' });
      const result = await parseFile(file);
      expect(result.title).toBe('README');
    });
  });
});
