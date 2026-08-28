type ContentTextBlock = {
  id: string;
  type: 'paragraph' | 'heading' | 'quote' | 'list';
  text: string;
};

type ContentImageBlock = {
  id: string;
  type: 'image';
  url: string;
  alt: string;
  caption: string;
  width: 'small' | 'medium' | 'full';
  alignment: 'left' | 'center' | 'right';
};

type ContentBlock = ContentTextBlock | ContentImageBlock;
type ContentDocument = { version: 1; blocks: ContentBlock[] };
type RichContentDocument = { version: 2; html: string };

const safeTextColor = /^(?:#[\da-f]{3,8}|rgba?\([\d\s.,%]+\)|hsla?\([\d\s.,%deg]+\)|[a-z]+)$/i;
const safeFontFamily = /^[a-z\d\s,'"-]+$/i;

const newContentBlock = (type: ContentTextBlock['type'] = 'paragraph'): ContentTextBlock => ({
  id: crypto.randomUUID(),
  type,
  text: '',
});

function parseContentDocument(value?: string | null): ContentBlock[] {
  if (!value?.trim()) return [newContentBlock()];
  try {
    const parsed = JSON.parse(value) as Partial<ContentDocument>;
    if (parsed.version === 1 && Array.isArray(parsed.blocks)) return parsed.blocks as ContentBlock[];
  } catch {
    // Existing posts used plain text; each paragraph becomes an editable block.
  }
  return value.split(/\n\s*\n/).map((text) => ({ ...newContentBlock(), text }));
}

function blocksToHtml(blocks: ContentBlock[]) {
  const escape = (value: string) => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
  return blocks.map((block) => {
    if (block.type === 'image') {
      if (!block.url) return '';
      return `<figure class="contentImage ${block.width} ${block.alignment}"><img src="${escape(block.url)}" alt="${escape(block.alt)}">${block.caption ? `<figcaption>${escape(block.caption)}</figcaption>` : ''}</figure>`;
    }
    const text = escape(block.text).replaceAll('\n', '<br>');
    if (block.type === 'heading') return `<h2>${text}</h2>`;
    if (block.type === 'quote') return `<blockquote>${text}</blockquote>`;
    if (block.type === 'list') return `<ul>${block.text.split('\n').filter(Boolean).map((item) => `<li>${escape(item)}</li>`).join('')}</ul>`;
    return `<p>${text}</p>`;
  }).join('');
}

export function sanitizeRichHtml(value: string) {
  if (typeof DOMParser === 'undefined') return value;
  const document = new DOMParser().parseFromString(value, 'text/html');
  const allowedTags = new Set(['P', 'BR', 'H2', 'H3', 'BLOCKQUOTE', 'UL', 'OL', 'LI', 'STRONG', 'B', 'EM', 'I', 'U', 'A', 'FIGURE', 'IMG', 'FIGCAPTION', 'DIV', 'SPAN']);
  document.body.querySelectorAll('*').forEach((element) => {
    if (!allowedTags.has(element.tagName)) {
      element.replaceWith(...Array.from(element.childNodes));
      return;
    }
    const alignment = (element as HTMLElement).style?.textAlign;
    if (['left', 'center', 'right'].includes(alignment)) element.classList.add(`align-${alignment}`);
    if (element.tagName === 'SPAN') {
      const span = element as HTMLElement;
      const styles: string[] = [];
      const color = span.style.color.trim();
      const fontFamily = span.style.fontFamily.trim();
      if (color && safeTextColor.test(color)) styles.push(`color: ${color}`);
      if (fontFamily && safeFontFamily.test(fontFamily)) styles.push(`font-family: ${fontFamily}`);
      if (styles.length) element.setAttribute('style', styles.join('; '));
      else element.removeAttribute('style');
    }
    Array.from(element.attributes).forEach((attribute) => {
      const allowed = (element.tagName === 'A' && ['href', 'target', 'rel'].includes(attribute.name))
        || (element.tagName === 'IMG' && ['src', 'alt'].includes(attribute.name))
        || (element.tagName === 'SPAN' && attribute.name === 'style')
        || (attribute.name === 'class' && Array.from(element.classList).every((name) => ['align-left', 'align-center', 'align-right', 'contentImage', 'editor-image', 'small', 'medium', 'full', 'left', 'center', 'right'].includes(name)));
      if (!allowed) element.removeAttribute(attribute.name);
    });
    if (element.tagName === 'A') {
      const href = element.getAttribute('href') ?? '';
      if (!/^https?:\/\//i.test(href)) element.removeAttribute('href');
      element.setAttribute('target', '_blank');
      element.setAttribute('rel', 'noreferrer noopener');
    }
    if (element.tagName === 'IMG' && !/^(https?:\/\/|\/uploads\/)/i.test(element.getAttribute('src') ?? '')) element.remove();
  });
  return document.body.innerHTML;
}

export function parseRichContent(value?: string | null) {
  if (!value?.trim()) return '<p><br></p>';
  try {
    const parsed = JSON.parse(value) as { version?: number; html?: unknown; blocks?: unknown };
    if (parsed.version === 2 && typeof parsed.html === 'string') return sanitizeRichHtml(parsed.html);
    if (parsed.version === 1 && Array.isArray(parsed.blocks)) return blocksToHtml(parsed.blocks as ContentBlock[]);
  } catch {
    // Legacy plain text is converted into paragraphs below.
  }
  return blocksToHtml(parseContentDocument(value));
}

export function serializeRichContent(html: string) {
  return JSON.stringify({ version: 2, html: sanitizeRichHtml(html) } satisfies RichContentDocument);
}

export function richContentText(value?: string | null) {
  const html = parseRichContent(value);
  if (typeof DOMParser === 'undefined') return html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  return new DOMParser().parseFromString(html, 'text/html').body.textContent?.replace(/\s+/g, ' ').trim() ?? '';
}
