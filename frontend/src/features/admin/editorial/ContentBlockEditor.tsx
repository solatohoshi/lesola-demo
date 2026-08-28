import { useEffect, useRef, useState, type ClipboardEvent } from 'react';
import { X } from 'lucide-react';
import { API_BASE } from '../../application/api';
import { sanitizeRichHtml } from '../../../utils/rich-content';

export function ContentBlockEditor({ token, html, onChange, mode, onModeChange, onMessage, uploadPath = '/api/admin/news/assets', editorLabel = 'Article' }: {
  token: string;
  html: string;
  onChange: (html: string) => void;
  mode: 'write' | 'preview';
  onModeChange: (mode: 'write' | 'preview') => void;
  onMessage: (message: string) => void;
  uploadPath?: string;
  editorLabel?: string;
}) {
  const editorRef = useRef<HTMLDivElement>(null);
  const savedSelectionRef = useRef<Range | null>(null);
  const editingLinkRef = useRef<HTMLAnchorElement | null>(null);
  const [uploading, setUploading] = useState(false);
  const [selectedImage, setSelectedImage] = useState<HTMLImageElement | null>(null);
  const [imageAlt, setImageAlt] = useState('');
  const [imageLink, setImageLink] = useState('');
  const [pasteMode, setPasteMode] = useState<'formatted' | 'plain'>('formatted');
  const [textColor, setTextColor] = useState('#28211d');
  const [linkEditorOpen, setLinkEditorOpen] = useState(false);
  const [linkUrl, setLinkUrl] = useState('');

  useEffect(() => {
    if (editorRef.current && editorRef.current.innerHTML !== html) editorRef.current.innerHTML = html;
  }, [html, mode]);

  function runEditorCommand(command: string, value?: string) {
    captureEditorSelection();
    restoreEditorSelection();
    document.execCommand('styleWithCSS', false, 'true');
    document.execCommand(command, false, value);
    if (editorRef.current) onChange(editorRef.current.innerHTML);
  }

  function captureEditorSelection() {
    const editor = editorRef.current;
    const selection = window.getSelection();
    if (!editor || !selection?.rangeCount) return null;
    const range = selection.getRangeAt(0);
    if (!editor.contains(range.commonAncestorContainer)) return null;
    savedSelectionRef.current = range.cloneRange();
    return savedSelectionRef.current;
  }

  function restoreEditorSelection() {
    const editor = editorRef.current;
    if (!editor) return;
    editor.focus();
    const range = savedSelectionRef.current;
    if (!range) return;
    const selection = window.getSelection();
    selection?.removeAllRanges();
    selection?.addRange(range);
  }

  function anchorFromNode(node: Node | null) {
    const element = node instanceof Element ? node : node?.parentElement;
    const anchor = element?.closest('a');
    return anchor instanceof HTMLAnchorElement && editorRef.current?.contains(anchor) ? anchor : null;
  }

  function openLinkEditor(anchor?: HTMLAnchorElement | null) {
    const range = captureEditorSelection();
    const selection = window.getSelection();
    const currentAnchor = anchor ?? anchorFromNode(selection?.anchorNode ?? range?.commonAncestorContainer ?? null);
    editingLinkRef.current = currentAnchor;
    setLinkUrl(currentAnchor?.getAttribute('href') ?? '');
    setLinkEditorOpen(true);
    setSelectedImage(null);
  }

  function closeLinkEditor() {
    setLinkEditorOpen(false);
    setLinkUrl('');
    editingLinkRef.current = null;
  }

  function normalizedLinkUrl(value: string) {
    const candidate = value.trim();
    if (!candidate) return '';
    try {
      const url = new URL(/^[a-z][a-z\d+.-]*:/i.test(candidate) ? candidate : `https://${candidate}`);
      return ['http:', 'https:'].includes(url.protocol) ? url.toString() : '';
    } catch {
      return '';
    }
  }

  function applyLink() {
    const normalized = normalizedLinkUrl(linkUrl);
    if (!normalized) {
      onMessage('Enter a valid http:// or https:// link.');
      return;
    }
    const existingLink = editingLinkRef.current;
    if (existingLink?.isConnected) {
      existingLink.href = normalized;
      existingLink.target = '_blank';
      existingLink.rel = 'noreferrer noopener';
    } else {
      restoreEditorSelection();
      const range = savedSelectionRef.current;
      if (!range || range.collapsed) {
        const label = normalized.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
        document.execCommand('insertHTML', false, `<a href="${label}" target="_blank" rel="noreferrer noopener">${label}</a>`);
      } else {
        document.execCommand('createLink', false, normalized);
      }
      editorRef.current?.querySelectorAll('a').forEach((anchor) => {
        anchor.target = '_blank';
        anchor.rel = 'noreferrer noopener';
      });
    }
    syncEditor();
    closeLinkEditor();
    onMessage('Link updated.');
  }

  function removeLink() {
    const existingLink = editingLinkRef.current;
    if (existingLink?.isConnected) existingLink.replaceWith(...Array.from(existingLink.childNodes));
    else {
      restoreEditorSelection();
      document.execCommand('unlink');
    }
    syncEditor();
    closeLinkEditor();
  }

  function handlePaste(event: ClipboardEvent<HTMLDivElement>) {
    event.preventDefault();
    captureEditorSelection();
    const plainText = event.clipboardData.getData('text/plain');
    const formattedHtml = event.clipboardData.getData('text/html');
    restoreEditorSelection();
    if (pasteMode === 'formatted' && formattedHtml) {
      const safeHtml = sanitizeRichHtml(formattedHtml);
      const pastedDocument = new DOMParser().parseFromString(safeHtml, 'text/html');
      const existingImageCount = editorRef.current?.querySelectorAll('img').length ?? 0;
      if (existingImageCount + pastedDocument.querySelectorAll('img').length > 20) {
        onMessage('Articles and discussions may contain at most 20 images.');
        return;
      }
      document.execCommand('insertHTML', false, safeHtml);
    } else {
      document.execCommand('insertText', false, plainText);
    }
    syncEditor();
  }

  function insertImage(url: string) {
    const editor = editorRef.current;
    if (!editor) return;
    if (editor.querySelectorAll('img').length >= 20) {
      onMessage('Articles and discussions may contain at most 20 images.');
      return;
    }
    editor.focus();
    const image = document.createElement('img');
    image.src = url;
    image.alt = '';
    image.loading = 'lazy';
    image.className = 'editor-image full align-center';
    editor.append(document.createElement('p'), image, document.createElement('p'));
    selectImage(image);
    onChange(editor.innerHTML);
  }

  function selectImage(image: HTMLImageElement) {
    setSelectedImage(image);
    setImageAlt(image.alt);
    setImageLink(image.closest('a')?.getAttribute('href') ?? '');
  }

  function syncEditor() {
    if (editorRef.current) onChange(editorRef.current.innerHTML);
  }

  function setImageSize(size: 'small' | 'medium' | 'full') {
    if (!selectedImage) return;
    selectedImage.classList.remove('small', 'medium', 'full');
    selectedImage.classList.add('editor-image', size);
    syncEditor();
  }

  function setImageAnchor(alignment: 'align-left' | 'align-center' | 'align-right') {
    if (!selectedImage) return;
    selectedImage.classList.remove('align-left', 'align-center', 'align-right');
    selectedImage.classList.add('editor-image', alignment);
    syncEditor();
  }

  function saveImageDetails() {
    if (!selectedImage) return;
    selectedImage.alt = imageAlt.trim();
    const existingAnchor = selectedImage.closest('a');
    const nextLink = imageLink.trim();
    if (nextLink && !/^https?:\/\//i.test(nextLink)) {
      onMessage('Image links must start with http:// or https://.');
      return;
    }
    if (nextLink) {
      const anchor = existingAnchor ?? document.createElement('a');
      anchor.href = nextLink;
      anchor.target = '_blank';
      anchor.rel = 'noreferrer noopener';
      if (!existingAnchor) {
        selectedImage.replaceWith(anchor);
        anchor.append(selectedImage);
      }
    } else if (existingAnchor) {
      existingAnchor.replaceWith(selectedImage);
    }
    syncEditor();
    onMessage('Image settings updated.');
  }

  function addImageUrl() {
    const url = prompt('Paste the image URL');
    if (url?.trim()) insertImage(url.trim());
  }

  async function uploadImage(file?: File) {
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      onMessage('Images must be 5 MB or smaller.');
      return;
    }
    setUploading(true);
    onMessage('');
    try {
      const response = await fetch(`${API_BASE}${uploadPath}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': file.type },
        body: file,
      });
      const responseText = await response.text();
      let data: { url?: string; error?: string } = {};
      try {
        data = responseText ? JSON.parse(responseText) as typeof data : {};
      } catch {
        throw new Error(response.ok ? 'The upload returned an invalid response.' : `Image upload failed (${response.status}).`);
      }
      if (!response.ok || !data.url) throw new Error(data.error ?? 'Image upload failed');
      insertImage(data.url);
      onMessage('Image uploaded.');
    } catch (error) {
      onMessage(String(error));
    } finally {
      setUploading(false);
    }
  }

  const tool = (label: string, title: string, command: string, value?: string) => (
    <button type="button" title={title} aria-label={title} onMouseDown={(event) => event.preventDefault()} onClick={() => runEditorCommand(command, value)}>{label}</button>
  );

  return (
    <div className="wideField wysiwygField">
      <div className="contentEditorHeader">
        <strong>{editorLabel}</strong>
        <div className="segmented" aria-label="Editor mode">
          <button type="button" className={mode === 'write' ? 'segment active' : 'segment'} onClick={() => { setSelectedImage(null); onModeChange('write'); }}>Write</button>
          <button type="button" className={mode === 'preview' ? 'segment active' : 'segment'} onClick={() => { setSelectedImage(null); onModeChange('preview'); }}>Preview</button>
        </div>
      </div>
      {mode === 'preview' ? (
        <article className="wysiwygPreview" dangerouslySetInnerHTML={{ __html: sanitizeRichHtml(html) }} />
      ) : (
        <div className="wysiwygShell">
          <div className="wysiwygToolbar" role="toolbar" aria-label="Text formatting">
            {tool('B', 'Bold', 'bold')}
            {tool('I', 'Italic', 'italic')}
            {tool('U', 'Underline', 'underline')}
            <span className="toolbarDivider" />
            <label className="wysiwygTool toolbarSelect" title="Block format">
              <span className="visuallyHidden">Block format</span>
              <select
                aria-label="Block format"
                value=""
                onMouseDown={captureEditorSelection}
                onChange={(event) => {
                  if (event.target.value) runEditorCommand('formatBlock', event.target.value);
                }}
              >
                <option value="">Format</option>
                <option value="p">Normal text</option>
                <option value="h2">Heading 2</option>
                <option value="h3">Heading 3</option>
                <option value="blockquote">Quote</option>
              </select>
            </label>
            <label className="wysiwygTool toolbarSelect" title="Font family">
              <span className="visuallyHidden">Font family</span>
              <select
                aria-label="Font family"
                value=""
                onMouseDown={captureEditorSelection}
                onChange={(event) => {
                  if (event.target.value) runEditorCommand('fontName', event.target.value);
                }}
              >
                <option value="">Font</option>
                <option value="inherit">Default</option>
                <option value="Arial, Helvetica, sans-serif">Sans serif</option>
                <option value="Georgia, Times New Roman, serif">Serif</option>
                <option value="Trebuchet MS, Arial, sans-serif">Trebuchet</option>
                <option value="Courier New, Courier, monospace">Monospace</option>
              </select>
            </label>
            <label className="wysiwygTool colorTool" title="Text color">
              <span>Color</span>
              <input
                type="color"
                aria-label="Text color"
                value={textColor}
                onMouseDown={captureEditorSelection}
                onChange={(event) => {
                  setTextColor(event.target.value);
                  runEditorCommand('foreColor', event.target.value);
                }}
              />
            </label>
            {tool('Clear', 'Clear formatting', 'removeFormat')}
            <span className="toolbarDivider" />
            {tool('• List', 'Bulleted list', 'insertUnorderedList')}
            {tool('1. List', 'Numbered list', 'insertOrderedList')}
            {tool('←', 'Align left', 'justifyLeft')}
            {tool('↔', 'Align center', 'justifyCenter')}
            {tool('→', 'Align right', 'justifyRight')}
            <span className="toolbarDivider" />
            <button type="button" title="Add or edit link" onMouseDown={(event) => event.preventDefault()} onClick={() => openLinkEditor()}>Link</button>
            <label className="wysiwygTool fileButton" title="Upload image">
              {uploading ? 'Uploading…' : 'Image'}
              <input type="file" accept="image/jpeg,image/png,image/webp,image/gif" disabled={uploading} onChange={(event) => void uploadImage(event.target.files?.[0])} />
            </label>
            <button type="button" title="Image from URL" onMouseDown={(event) => event.preventDefault()} onClick={addImageUrl}>Image URL</button>
            <label className="wysiwygTool toolbarSelect pasteModeSelect" title="Choose how pasted content is inserted">
              <span className="visuallyHidden">Paste behavior</span>
              <select aria-label="Paste behavior" value={pasteMode} onChange={(event) => setPasteMode(event.target.value as 'formatted' | 'plain')}>
                <option value="formatted">Paste with formatting</option>
                <option value="plain">Paste as plain text</option>
              </select>
            </label>
            {tool('↶', 'Undo', 'undo')}
            {tool('↷', 'Redo', 'redo')}
          </div>
          {linkEditorOpen && (
            <div className="linkInspector" role="group" aria-label="Link settings">
              <label>
                <span>Link URL</span>
                <input
                  type="url"
                  value={linkUrl}
                  onChange={(event) => setLinkUrl(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') { event.preventDefault(); applyLink(); }
                    if (event.key === 'Escape') closeLinkEditor();
                  }}
                  placeholder="https://example.com"
                  autoFocus
                />
              </label>
              <button type="button" onClick={applyLink}>Apply link</button>
              {editingLinkRef.current && <button className="secondaryButton" type="button" onClick={removeLink}>Remove link</button>}
              <button className="iconButton" type="button" onClick={closeLinkEditor} aria-label="Close link settings"><X size={14} /></button>
            </div>
          )}
          {selectedImage && (
            <div className="imageInspector">
              <span><strong>Image</strong> <small>Size</small></span>
              <div className="buttonRow imageChoiceGroup">
                <button type="button" className={selectedImage.classList.contains('small') ? 'active' : ''} onClick={() => setImageSize('small')}>Small</button>
                <button type="button" className={selectedImage.classList.contains('medium') ? 'active' : ''} onClick={() => setImageSize('medium')}>Medium</button>
                <button type="button" className={selectedImage.classList.contains('full') ? 'active' : ''} onClick={() => setImageSize('full')}>Full</button>
              </div>
              <span><small>Anchor</small></span>
              <div className="buttonRow imageChoiceGroup">
                <button type="button" className={selectedImage.classList.contains('align-left') ? 'active' : ''} onClick={() => setImageAnchor('align-left')}>Left</button>
                <button type="button" className={selectedImage.classList.contains('align-center') ? 'active' : ''} onClick={() => setImageAnchor('align-center')}>Center</button>
                <button type="button" className={selectedImage.classList.contains('align-right') ? 'active' : ''} onClick={() => setImageAnchor('align-right')}>Right</button>
              </div>
              <input value={imageAlt} onChange={(event) => setImageAlt(event.target.value)} placeholder="Alt text" aria-label="Image alt text" />
              <input value={imageLink} onChange={(event) => setImageLink(event.target.value)} placeholder="Link URL (optional)" aria-label="Image link URL" />
              <button type="button" onClick={saveImageDetails}>Apply</button>
              <button className="iconButton" type="button" onClick={() => setSelectedImage(null)} aria-label="Close image settings"><X size={14} /></button>
            </div>
          )}
          <div
            ref={editorRef}
            className="wysiwygCanvas"
            contentEditable
            suppressContentEditableWarning
            onInput={(event) => onChange(event.currentTarget.innerHTML)}
            onPaste={handlePaste}
            onClick={(event) => {
              const target = event.target;
              if (target instanceof HTMLImageElement) selectImage(target);
              else {
                const anchor = target instanceof Element ? target.closest('a') : null;
                if (anchor instanceof HTMLAnchorElement) {
                  event.preventDefault();
                  const range = document.createRange();
                  range.selectNodeContents(anchor);
                  const selection = window.getSelection();
                  selection?.removeAllRanges();
                  selection?.addRange(range);
                  openLinkEditor(anchor);
                }
                setSelectedImage(null);
              }
            }}
            data-placeholder={`Start writing ${editorLabel.toLowerCase()}…`}
          />
        </div>
      )}
    </div>
  );
}
