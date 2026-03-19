/**
 * File parsing service — validates file format/size and routes to the correct parser.
 *
 * Validates: Requirements 4.1, 4.2, 4.5, 5.1, 5.2, 5.3, 5.4, 5.6, 5.7
 */

import type { ParsedDocument, DocumentSection } from '../types/index';

/** Supported file extensions (lowercase, with leading dot). */
const SUPPORTED_EXTENSIONS = ['.pdf', '.docx', '.pptx', '.txt', '.md'] as const;

/** Maximum file size in bytes (50 MB). */
const MAX_FILE_SIZE = 50 * 1024 * 1024;

/**
 * Returns the lowercase file extension including the dot, e.g. ".pdf".
 * Returns an empty string when no extension is found.
 */
function getExtension(filename: string): string {
  const dotIndex = filename.lastIndexOf('.');
  if (dotIndex === -1 || dotIndex === filename.length - 1) return '';
  return filename.slice(dotIndex).toLowerCase();
}

/**
 * Check whether a filename has a supported extension.
 */
export function isSupportedFormat(filename: string): boolean {
  const ext = getExtension(filename);
  return (SUPPORTED_EXTENSIONS as readonly string[]).includes(ext);
}

/**
 * Validate and parse a File, routing to the appropriate format-specific parser.
 *
 * Throws on unsupported format or file exceeding 50 MB.
 */
export async function parseFile(file: File): Promise<ParsedDocument> {
  if (!isSupportedFormat(file.name)) {
    throw new Error(
      '不支持的文件格式，请上传PDF、DOCX、PPTX、TXT或Markdown文件',
    );
  }

  if (file.size > MAX_FILE_SIZE) {
    throw new Error('文件大小超过50MB限制');
  }

  const ext = getExtension(file.name);

  switch (ext) {
    case '.pdf':
      return parsePDF(file);
    case '.docx':
      return parseDOCX(file);
    case '.pptx':
      return parsePPTX(file);
    case '.txt':
      return parseTXT(file);
    case '.md':
      return parseMarkdown(file);
    default:
      // Should never reach here because of the isSupportedFormat guard above.
      throw new Error(
        '不支持的文件格式，请上传PDF、DOCX、PPTX、TXT或Markdown文件',
      );
  }
}

// ---------------------------------------------------------------------------
// Shared helpers
// ---------------------------------------------------------------------------

const PARSE_ERROR_MSG = '该文件无法解析文本内容，建议上传含文字层的文件';

/** Generate a summary from rawText (first 500 characters). */
function makeSummary(rawText: string): string {
  return rawText.slice(0, 500);
}

/** Count words (splits on whitespace). */
function countWords(text: string): number {
  const trimmed = text.trim();
  if (trimmed.length === 0) return 0;
  return trimmed.split(/\s+/).length;
}

/** Extract title from filename (strip extension). */
function titleFromFilename(name: string): string {
  const dotIndex = name.lastIndexOf('.');
  return dotIndex > 0 ? name.slice(0, dotIndex) : name;
}

// ---------------------------------------------------------------------------
// parseTXT
// ---------------------------------------------------------------------------

/**
 * Parse a plain text file. Lines starting with `#` are treated as headings.
 */
export async function parseTXT(file: File): Promise<ParsedDocument> {
  let text: string;
  try {
    text = await file.text();
  } catch {
    throw new Error(PARSE_ERROR_MSG);
  }

  if (!text.trim()) {
    throw new Error(PARSE_ERROR_MSG);
  }

  const sections = parseTxtSections(text);

  return {
    title: titleFromFilename(file.name),
    sections,
    summary: makeSummary(text),
    rawText: text,
    metadata: {
      wordCount: countWords(text),
      parseDate: new Date().toISOString(),
    },
  };
}

/** Parse TXT content into sections. Lines starting with # are headings. */
function parseTxtSections(text: string): DocumentSection[] {
  const lines = text.split('\n');
  const sections: DocumentSection[] = [];
  let currentSection: DocumentSection | null = null;
  const contentLines: string[] = [];

  for (const line of lines) {
    const headingMatch = line.match(/^(#{1,6})\s+(.+)/);
    if (headingMatch) {
      // Flush previous content
      if (currentSection) {
        currentSection.content = contentLines.join('\n').trim();
        sections.push(currentSection);
        contentLines.length = 0;
      } else if (contentLines.length > 0) {
        // Content before any heading → unnamed section
        sections.push({
          heading: '',
          content: contentLines.join('\n').trim(),
          level: 0,
          children: [],
        });
        contentLines.length = 0;
      }
      currentSection = {
        heading: headingMatch[2].trim(),
        content: '',
        level: headingMatch[1].length,
        children: [],
      };
    } else {
      contentLines.push(line);
    }
  }

  // Flush remaining
  if (currentSection) {
    currentSection.content = contentLines.join('\n').trim();
    sections.push(currentSection);
  } else if (contentLines.length > 0) {
    sections.push({
      heading: '',
      content: contentLines.join('\n').trim(),
      level: 0,
      children: [],
    });
  }

  return sections;
}

// ---------------------------------------------------------------------------
// parseMarkdown
// ---------------------------------------------------------------------------

/**
 * Parse a Markdown file. Headings (# through ######) define sections.
 */
export async function parseMarkdown(file: File): Promise<ParsedDocument> {
  let text: string;
  try {
    text = await file.text();
  } catch {
    throw new Error(PARSE_ERROR_MSG);
  }

  if (!text.trim()) {
    throw new Error(PARSE_ERROR_MSG);
  }

  const sections = parseMarkdownSections(text);

  return {
    title: titleFromFilename(file.name),
    sections,
    summary: makeSummary(text),
    rawText: text,
    metadata: {
      wordCount: countWords(text),
      parseDate: new Date().toISOString(),
    },
  };
}

/** Parse Markdown content into sections based on ATX headings. */
function parseMarkdownSections(text: string): DocumentSection[] {
  const lines = text.split('\n');
  const sections: DocumentSection[] = [];
  let currentSection: DocumentSection | null = null;
  const contentLines: string[] = [];

  for (const line of lines) {
    const headingMatch = line.match(/^(#{1,6})\s+(.+)/);
    if (headingMatch) {
      // Flush previous content
      if (currentSection) {
        currentSection.content = contentLines.join('\n').trim();
        sections.push(currentSection);
        contentLines.length = 0;
      } else if (contentLines.length > 0) {
        sections.push({
          heading: '',
          content: contentLines.join('\n').trim(),
          level: 0,
          children: [],
        });
        contentLines.length = 0;
      }
      currentSection = {
        heading: headingMatch[2].trim(),
        content: '',
        level: headingMatch[1].length,
        children: [],
      };
    } else {
      contentLines.push(line);
    }
  }

  // Flush remaining
  if (currentSection) {
    currentSection.content = contentLines.join('\n').trim();
    sections.push(currentSection);
  } else if (contentLines.length > 0) {
    sections.push({
      heading: '',
      content: contentLines.join('\n').trim(),
      level: 0,
      children: [],
    });
  }

  return sections;
}

// ---------------------------------------------------------------------------
// parsePDF (based on pdfjs-dist)
// ---------------------------------------------------------------------------

export async function parsePDF(file: File): Promise<ParsedDocument> {
  try {
    const pdfjsLib = await import('pdfjs-dist');

    // Use the fake worker for environments without a real worker (Node/test/Vite)
    pdfjsLib.GlobalWorkerOptions.workerSrc = '';

    const arrayBuffer = await file.arrayBuffer();
    const pdf = await pdfjsLib.getDocument({
      data: new Uint8Array(arrayBuffer),
      useWorkerFetch: false,
      isEvalSupported: false,
      useSystemFonts: true,
    }).promise;

    const pageTexts: string[] = [];
    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      const content = await page.getTextContent();
      const pageText = content.items
        .filter((item: any) => 'str' in item)
        .map((item: any) => item.str)
        .join(' ');
      pageTexts.push(pageText);
    }

    const rawText = pageTexts.join('\n\n');

    if (!rawText.trim()) {
      throw new Error(PARSE_ERROR_MSG);
    }

    // Build sections: one per page
    const sections: DocumentSection[] = pageTexts
      .map((text, idx) => ({
        heading: `Page ${idx + 1}`,
        content: text.trim(),
        level: 1,
        children: [],
      }))
      .filter((s) => s.content.length > 0);

    return {
      title: titleFromFilename(file.name),
      sections,
      summary: makeSummary(rawText),
      rawText,
      metadata: {
        pageCount: pdf.numPages,
        wordCount: countWords(rawText),
        parseDate: new Date().toISOString(),
      },
    };
  } catch (err: any) {
    if (err?.message === PARSE_ERROR_MSG) throw err;
    throw new Error(PARSE_ERROR_MSG);
  }
}

// ---------------------------------------------------------------------------
// parseDOCX (based on mammoth)
// ---------------------------------------------------------------------------

export async function parseDOCX(file: File): Promise<ParsedDocument> {
  try {
    const mammoth = await import('mammoth');
    const arrayBuffer = await file.arrayBuffer();

    const result = await mammoth.convertToHtml({ arrayBuffer });
    const html = result.value;

    // Extract raw text by stripping HTML tags
    const rawText = html.replace(/<[^>]+>/g, '\n').replace(/\n{2,}/g, '\n').trim();

    if (!rawText) {
      throw new Error(PARSE_ERROR_MSG);
    }

    // Parse sections from HTML headings
    const sections = parseHtmlSections(html);

    return {
      title: titleFromFilename(file.name),
      sections,
      summary: makeSummary(rawText),
      rawText,
      metadata: {
        wordCount: countWords(rawText),
        parseDate: new Date().toISOString(),
      },
    };
  } catch (err: any) {
    if (err?.message === PARSE_ERROR_MSG) throw err;
    throw new Error(PARSE_ERROR_MSG);
  }
}

/** Parse HTML string into sections based on h1-h6 tags. */
function parseHtmlSections(html: string): DocumentSection[] {
  const sections: DocumentSection[] = [];
  // Split by heading tags
  const headingRegex = /<h([1-6])[^>]*>(.*?)<\/h[1-6]>/gi;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let currentSection: DocumentSection | null = null;

  while ((match = headingRegex.exec(html)) !== null) {
    // Content between last match and this heading
    if (currentSection) {
      const contentHtml = html.slice(lastIndex, match.index);
      currentSection.content = contentHtml.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
      sections.push(currentSection);
    } else if (lastIndex < match.index) {
      const preContent = html.slice(lastIndex, match.index).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
      if (preContent) {
        sections.push({ heading: '', content: preContent, level: 0, children: [] });
      }
    }

    currentSection = {
      heading: match[2].replace(/<[^>]+>/g, '').trim(),
      content: '',
      level: parseInt(match[1], 10),
      children: [],
    };
    lastIndex = match.index + match[0].length;
  }

  // Flush remaining
  if (currentSection) {
    const remaining = html.slice(lastIndex).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    currentSection.content = remaining;
    sections.push(currentSection);
  } else {
    const allContent = html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    if (allContent) {
      sections.push({ heading: '', content: allContent, level: 0, children: [] });
    }
  }

  return sections;
}

// ---------------------------------------------------------------------------
// parsePPTX (ZIP + XML approach using JSZip)
// ---------------------------------------------------------------------------

export async function parsePPTX(file: File): Promise<ParsedDocument> {
  try {
    const JSZip = (await import('jszip')).default;
    const arrayBuffer = await file.arrayBuffer();
    const zip = await JSZip.loadAsync(arrayBuffer);

    // PPTX slides are in ppt/slides/slide{N}.xml
    const slideFiles: { name: string; index: number }[] = [];
    zip.forEach((relativePath) => {
      const slideMatch = relativePath.match(/^ppt\/slides\/slide(\d+)\.xml$/);
      if (slideMatch) {
        slideFiles.push({ name: relativePath, index: parseInt(slideMatch[1], 10) });
      }
    });

    // Sort by slide number
    slideFiles.sort((a, b) => a.index - b.index);

    const sections: DocumentSection[] = [];
    const allTexts: string[] = [];

    for (const slideFile of slideFiles) {
      const xmlContent = await zip.file(slideFile.name)!.async('text');
      // Extract text from <a:t> tags (DrawingML text runs)
      const textMatches = xmlContent.match(/<a:t>([^<]*)<\/a:t>/g);
      const slideTexts = textMatches
        ? textMatches.map((m) => m.replace(/<\/?a:t>/g, ''))
        : [];
      const slideText = slideTexts.join(' ').trim();

      if (slideText) {
        sections.push({
          heading: `Slide ${slideFile.index}`,
          content: slideText,
          level: 1,
          children: [],
        });
        allTexts.push(slideText);
      }
    }

    const rawText = allTexts.join('\n\n');

    if (!rawText.trim()) {
      throw new Error(PARSE_ERROR_MSG);
    }

    return {
      title: titleFromFilename(file.name),
      sections,
      summary: makeSummary(rawText),
      rawText,
      metadata: {
        pageCount: slideFiles.length,
        wordCount: countWords(rawText),
        parseDate: new Date().toISOString(),
      },
    };
  } catch (err: any) {
    if (err?.message === PARSE_ERROR_MSG) throw err;
    throw new Error(PARSE_ERROR_MSG);
  }
}
