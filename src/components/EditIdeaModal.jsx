import React, { useState, useEffect, useRef } from 'react';
import { githubSync } from '../services/githubSync';

export default function EditIdeaModal({ isOpen, onClose, idea, onSave }) {
  const [title, setTitle] = useState('');
  const [status, setStatus] = useState('New');
  const [description, setDescription] = useState('');
  const [starred, setStarred] = useState(false);
  const [dueDate, setDueDate] = useState('');
  const [activeTab, setActiveTab] = useState('write'); // 'write' | 'preview'
  const textareaRef = useRef(null);
  const fileInputRef = useRef(null);
  useEffect(() => {
    if (isOpen) {
      if (idea) {
        setTitle(idea.title || '');
        setStatus(idea.status || 'New');
        setDescription(idea.description || '');
        setStarred(idea.starred || false);
        setDueDate(idea.dueDate || '');
        setActiveTab('preview');
      } else {
        setTitle('');
        setStatus('New');
        setDescription('');
        setStarred(false);
        setDueDate('');
        setActiveTab('write');
      }
    }
  }, [isOpen, idea]);
  if (!isOpen) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!title.trim()) return;
    onSave(title.trim(), description, status, starred, dueDate);
  };
  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const rawUrl = event.target?.result;
      if (!rawUrl) return;

      const img = new Image();
      img.onload = async () => {
        const maxDim = 800; // Downscale to maximum 800px width/height
        let width = img.width;
        let height = img.height;

        if (width > maxDim || height > maxDim) {
          if (width > height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;

        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.drawImage(img, 0, 0, width, height);

        // Compress image to JPEG at 0.7 quality
        const compressedBase64 = canvas.toDataURL('image/jpeg', 0.7);
        const base64Data = compressedBase64.split(',')[1];

        const ta = textareaRef.current;
        if (!ta) return;

        const start = ta.selectionStart;
        const end = ta.selectionEnd;
        const selected = ta.value.slice(start, end);
        const before = ta.value.slice(0, start);
        const after = ta.value.slice(end);

        const ext = file.name.split('.').pop() || 'jpg';
        const uniqueFilename = `image_${Date.now()}_${Math.floor(Math.random() * 1000)}.${ext}`;

        let finalUrl = compressedBase64;

        if (githubSync.isConfigured()) {
          const uploadingPlaceholder = `![Uploading ${file.name}...](Uploading...)`;
          const updatedTextWithPlaceholder = before + uploadingPlaceholder + after;
          setDescription(updatedTextWithPlaceholder);

          try {
            const githubRawUrl = await githubSync.pushImageFile(uniqueFilename, base64Data);
            const realInsertion = `![${selected || file.name}](${githubRawUrl})`;
            setDescription(prevText => prevText.replace(uploadingPlaceholder, realInsertion));

            setTimeout(() => {
              ta.focus();
              const newCursor = start + realInsertion.length;
              ta.setSelectionRange(newCursor, newCursor);
              ta.scrollTop = ta.scrollHeight;
            }, 0);

            e.target.value = '';
            return;
          } catch (err) {
            alert(`Failed to upload image to GitHub: ${err.message}. Saving image locally instead.`);
          }
        }

        const insertion = `![${selected || file.name}](${finalUrl})`;
        const updatedText = before + insertion + after;
        setDescription(updatedText);

        e.target.value = '';

        setTimeout(() => {
          ta.focus();
          const newCursor = start + insertion.length;
          ta.setSelectionRange(newCursor, newCursor);
          ta.scrollTop = ta.scrollHeight;
        }, 0);
      };
      img.src = rawUrl;
    };
    reader.readAsDataURL(file);
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter') {
      const ta = e.target;
      const start = ta.selectionStart;
      const end = ta.selectionEnd;
      const text = ta.value;

      // Find the current line text up to the cursor
      const textBeforeCursor = text.slice(0, start);
      const linesBefore = textBeforeCursor.split('\n');
      const currentLine = linesBefore[linesBefore.length - 1];

      // Check checklist match
      const checklistMatch = currentLine.match(/^- \[[ xX]\]\s*(.*)$/);
      if (checklistMatch) {
        e.preventDefault(); // Stop default Enter behavior

        const contentAfterCheckbox = checklistMatch[1].trim();

        if (contentAfterCheckbox === '') {
          // Empty checklist item -> Exit checklist mode
          const lineStartIdx = start - currentLine.length;
          const beforeLine = text.slice(0, lineStartIdx);
          const afterCursor = text.slice(end);

          const updatedText = beforeLine + '\n' + afterCursor;
          setDescription(updatedText);

          setTimeout(() => {
            ta.focus();
            const newCursor = lineStartIdx + 1; // past the newline
            ta.setSelectionRange(newCursor, newCursor);
            ta.scrollTop = ta.scrollHeight;
          }, 0);
        } else {
          // Populated checklist item -> Insert a new checkbox line
          const beforeCursor = text.slice(0, start);
          const afterCursor = text.slice(end);
          const insertion = '\n- [ ] ';
          const updatedText = beforeCursor + insertion + afterCursor;
          setDescription(updatedText);

          setTimeout(() => {
            ta.focus();
            const newCursor = start + insertion.length;
            ta.setSelectionRange(newCursor, newCursor);
            ta.scrollTop = ta.scrollHeight;
          }, 0);
        }
        return;
      }

      // Check bullet list match (- item, but NOT checklist)
      const bulletMatch = currentLine.match(/^(- )(.*)$/);
      if (bulletMatch && !currentLine.match(/^- \[/)) {
        e.preventDefault();
        const content = bulletMatch[2].trim();
        const lineStartIdx = start - currentLine.length;
        if (content === '') {
          // Empty bullet -> exit list
          const beforeLine = text.slice(0, lineStartIdx);
          const afterCursor = text.slice(end);
          setDescription(beforeLine + '\n' + afterCursor);
          setTimeout(() => {
            ta.focus();
            ta.setSelectionRange(lineStartIdx + 1, lineStartIdx + 1);
            ta.scrollTop = ta.scrollHeight;
          }, 0);
        } else {
          // Continue bullet list
          const beforeCursor = text.slice(0, start);
          const afterCursor = text.slice(end);
          const insertion = '\n- ';
          setDescription(beforeCursor + insertion + afterCursor);
          setTimeout(() => {
            ta.focus();
            ta.setSelectionRange(start + insertion.length, start + insertion.length);
            ta.scrollTop = ta.scrollHeight;
          }, 0);
        }
        return;
      }

      // Check numbered list match (1. item, 2. item, etc.)
      const numberedMatch = currentLine.match(/^(\d+)\. (.*)$/);
      if (numberedMatch) {
        e.preventDefault();
        const currentNum = parseInt(numberedMatch[1], 10);
        const content = numberedMatch[2].trim();
        const lineStartIdx = start - currentLine.length;
        if (content === '') {
          // Empty numbered item -> exit list
          const beforeLine = text.slice(0, lineStartIdx);
          const afterCursor = text.slice(end);
          setDescription(beforeLine + '\n' + afterCursor);
          setTimeout(() => {
            ta.focus();
            ta.setSelectionRange(lineStartIdx + 1, lineStartIdx + 1);
            ta.scrollTop = ta.scrollHeight;
          }, 0);
        } else {
          // Continue numbered list with next number
          const nextNum = currentNum + 1;
          const beforeCursor = text.slice(0, start);
          const afterCursor = text.slice(end);
          const insertion = `\n${nextNum}. `;
          setDescription(beforeCursor + insertion + afterCursor);
          setTimeout(() => {
            ta.focus();
            ta.setSelectionRange(start + insertion.length, start + insertion.length);
            ta.scrollTop = ta.scrollHeight;
          }, 0);
        }
        return;
      }
    }
  };

  const insertFormat = (type) => {
    const ta = textareaRef.current;
    if (!ta) return;

    const start = ta.selectionStart;
    const end = ta.selectionEnd;
    const selected = ta.value.slice(start, end);
    const before = ta.value.slice(0, start);
    const after = ta.value.slice(end);
    const needsNewline = before.length > 0 && !before.endsWith('\n');

    let insertion = '';
    let cursorOffset = 0;

    switch (type) {
      case 'bold':
        insertion = `**${selected || 'bold text'}**`;
        cursorOffset = selected ? insertion.length : 2;
        break;
      case 'italic':
        insertion = `*${selected || 'italic text'}*`;
        cursorOffset = selected ? insertion.length : 1;
        break;
      case 'strike':
        insertion = `~~${selected || 'strikethrough'}~~`;
        cursorOffset = selected ? insertion.length : 2;
        break;
      case 'heading': {
        const nl = needsNewline ? '\n' : '';
        insertion = `${nl}## ${selected || 'Heading'}`;
        cursorOffset = insertion.length;
        break;
      }
      case 'ul': {
        const nl = needsNewline ? '\n' : '';
        insertion = `${nl}- ${selected || 'List item'}`;
        cursorOffset = insertion.length;
        break;
      }
      case 'ol': {
        const nl = needsNewline ? '\n' : '';
        insertion = `${nl}1. ${selected || 'List item'}`;
        cursorOffset = insertion.length;
        break;
      }
      case 'checklist': {
        const nl = needsNewline ? '\n' : '';
        insertion = `${nl}- [ ] ${selected || ''}`;
        cursorOffset = insertion.length;
        break;
      }
      case 'quote': {
        const nl = needsNewline ? '\n' : '';
        insertion = `${nl}> ${selected || 'Quote'}`;
        cursorOffset = insertion.length;
        break;
      }
      case 'code': {
        const nl = needsNewline ? '\n' : '';
        insertion = `${nl}\`\`\`\n${selected || 'code here'}\n\`\`\``;
        cursorOffset = insertion.length;
        break;
      }
      case 'image': {
        fileInputRef.current?.click();
        return;
      }
      default:
        return;
    }

    const updatedText = before + insertion + after;
    setDescription(updatedText);

    // Reset selection after rendering
    setTimeout(() => {
      ta.focus();
      const newCursor = start + cursorOffset;
      ta.setSelectionRange(newCursor, newCursor);
      ta.scrollTop = ta.scrollHeight;
    }, 0);
  };

  const renderMarkdownPreview = (text) => {
    if (!text || !text.trim()) {
      return '<p style="color:var(--text-dim);font-style:italic;font-size:0.88rem;">Nothing to preview yet.</p>';
    }
    const lines = text.split('\n');
    let html = '';
    let inCode = false;
    let inOl = false;
    let inUl = false;

    const closeOpenLists = () => {
      if (inOl) { html += '</ol>'; inOl = false; }
      if (inUl) { html += '</ul>'; inUl = false; }
    };

    const escapeHtml = (str) => {
      if (!str) return '';
      return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
    };

    const inlineFormat = (s) => {
      s = s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
      s = s.replace(/!\[(.*?)\]\((.*?)\)/g, (match, altText, srcUrl) => {
        const cleanLabel = (altText && altText.trim()) ? altText.trim() : 'Image';
        return `<button type="button" class="card-image-chip" data-raw-src="${srcUrl}" data-alt-text="${cleanLabel}" onclick="if(window.openLightbox)window.openLightbox(this.getAttribute('data-raw-src'), this.getAttribute('data-alt-text')); if(event)event.stopPropagation();" title="Click to view image full screen">
          <span class="chip-icon">🖼️</span>
          <span class="chip-label">${cleanLabel}</span>
        </button>`;
      });
      s = s.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
      s = s.replace(/\*(.+?)\*/g, '<em>$1</em>');
      s = s.replace(/~~(.+?)~~/g, '<s>$1</s>');
      s = s.replace(/`([^`]+)`/g, '<code style="background:var(--bg-input);padding:1px 5px;border-radius:4px;font-family:monospace;font-size:0.82em;">$1</code>');
      return s;
    };

    lines.forEach(line => {
      if (line.startsWith('```')) {
        closeOpenLists();
        if (!inCode) {
          html += '<pre style="background:var(--bg-input);border-radius:8px;padding:0.75rem 1rem;overflow-x:auto;font-family:monospace;font-size:0.82em;color:var(--text-muted);margin:0.5rem 0;">';
          inCode = true;
        } else {
          html += '</pre>';
          inCode = false;
        }
        return;
      }
      if (inCode) { html += escapeHtml(line) + '\n'; return; }

      const clMatch = line.match(/^- \[([ xX])\] (.*)$/);
      if (clMatch) {
        closeOpenLists();
        const checked = clMatch[1].toLowerCase() === 'x';
        html += `<div style="display:flex;align-items:center;gap:0.5rem;margin:0.2rem 0;">
          <span style="width:15px;height:15px;min-width:15px;border-radius:4px;border:1.5px solid ${checked ? 'var(--primary-color)' : 'var(--border-color)'};background:${checked ? 'var(--primary-color)' : 'var(--bg-input)'};display:inline-flex;align-items:center;justify-content:center;">
            ${checked ? '<svg viewBox="0 0 24 24" width="10" height="10" stroke="white" stroke-width="3" fill="none"><polyline points="20 6 9 17 4 12"></polyline></svg>' : ''}
          </span>
          <span style="${checked ? 'text-decoration:line-through;color:var(--text-dim);' : 'color:var(--text-muted);'}font-size:0.85rem;">${inlineFormat(clMatch[2])}</span>
        </div>`;
        return;
      }

      const hMatch = line.match(/^(#{1,3}) (.+)$/);
      if (hMatch) {
        closeOpenLists();
        const lvl = Math.min(hMatch[1].length, 3);
        const sizes = ['1.1rem','1rem','0.92rem'];
        html += `<div style="font-size:${sizes[lvl-1]};font-weight:700;color:var(--text-main);margin:0.6rem 0 0.25rem;">${inlineFormat(hMatch[2])}</div>`;
        return;
      }

      if (line.startsWith('> ')) {
        closeOpenLists();
        html += `<div style="border-left:3px solid var(--primary-color);padding:0.3rem 0.75rem;color:var(--text-dim);font-style:italic;font-size:0.85rem;margin:0.3rem 0;">${inlineFormat(line.slice(2))}</div>`;
        return;
      }

      const olMatch = line.match(/^(\d+)\. (.+)$/);
      if (olMatch) {
        if (inUl) { html += '</ul>'; inUl = false; }
        if (!inOl) { html += '<ol style="padding-left:1.4rem;margin:0.3rem 0;color:var(--text-muted);font-size:0.85rem;">'; inOl = true; }
        html += `<li style="margin:0.15rem 0;">${inlineFormat(olMatch[2])}</li>`;
        return;
      }

      if (line.match(/^[-*] /)) {
        if (inOl) { html += '</ol>'; inOl = false; }
        if (!inUl) { html += '<ul style="padding-left:1.4rem;margin:0.3rem 0;color:var(--text-muted);font-size:0.85rem;">'; inUl = true; }
        html += `<li style="margin:0.15rem 0;">${inlineFormat(line.slice(2))}</li>`;
        return;
      }

      closeOpenLists();
      if (!line.trim()) {
        html += '<div style="height:0.4rem;"></div>';
        return;
      }
      html += `<p style="margin:0.2rem 0;font-size:0.88rem;color:var(--text-muted);">${inlineFormat(line)}</p>`;
    });

    closeOpenLists();
    if (inCode) html += '</pre>';
    return html;
  };

  return (
    <div className="modal-overlay active">
      <div className="em-dialog">
        <div className="em-header">
          <div className="em-header-left">
            <div className="em-header-icon">
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.5">
                <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
              </svg>
            </div>

            <h2 className="em-title" id="idea-modal-title">
              {idea ? 'Edit Idea' : 'Add New Idea'}
            </h2>
            <button
              type="button"
              className={`em-star-btn ${starred ? 'starred' : ''}`}
              onClick={() => setStarred(!starred)}
              title={starred ? "Mark as normal" : "Mark as important"}
              style={{
                background: 'none',
                border: 'none',
                cursor: 'pointer',
                fontSize: '1.3rem',
                lineHeight: 1,
                padding: '0 4px',
                marginLeft: '8px',
                transition: 'transform 0.15s ease',
                userSelect: 'none'
              }}
            >
              {starred ? '⭐️' : '☆'}
            </button>
          </div>
          <button className="em-close" type="button" onClick={onClose} aria-label="Close">
            <svg viewBox="0 0 24 24" width="20" height="20" stroke="currentColor" stroke-width="2.5" fill="none">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        <form id="idea-form" onSubmit={handleSubmit}>
          <div className="em-body">
            {/* Title */}
            <div className="em-field">
              <label className="em-label" htmlFor="idea-title-input">Idea Title</label>
              <input
                id="idea-title-input"
                type="text"
                className="em-input"
                placeholder="What's the idea?"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
                autoComplete="off"
              />
            </div>

            {/* Status chips */}
            <div class="em-field">
              <label class="em-label">Status</label>
              <div class="em-chips">
                {['New', 'In Progress', 'Completed', 'On Hold', 'Archived'].map((statusOption) => {
                  const classMap = {
                    'New': 'new',
                    'In Progress': 'progress',
                    'Completed': 'done',
                    'On Hold': 'hold',
                    'Archived': 'archive'
                  };
                  const activeClass = status === statusOption ? 'active' : '';
                  return (
                    <button
                      key={statusOption}
                      type="button"
                      className={`em-chip em-chip--${classMap[statusOption]} ${activeClass}`}
                      onClick={() => setStatus(statusOption)}
                    >
                      {statusOption === 'New' && '🆕 '}
                      {statusOption === 'In Progress' && '⚡ '}
                      {statusOption === 'Completed' && '✅ '}
                      {statusOption === 'On Hold' && '⏸ '}
                      {statusOption === 'Archived' && '🗃 '}
                      {statusOption}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Scheduled / Completion Date */}
            <div className="em-field">
              <label className="em-label" htmlFor="idea-duedate-input">Target / Schedule Date 📅</label>
              <input
                id="idea-duedate-input"
                type="date"
                className="em-input"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                style={{ colorScheme: 'dark light' }}
              />
            </div>

            <div className="em-seg-row">
              <div className="em-seg">
                <button
                  type="button"
                  className={`em-seg-btn ${activeTab === 'preview' ? 'active' : ''}`}
                  onClick={() => setActiveTab('preview')}
                >
                  👁&nbsp; Preview
                </button>
                <button
                  type="button"
                  className={`em-seg-btn ${activeTab === 'write' ? 'active' : ''}`}
                  onClick={() => setActiveTab('write')}
                >
                  ✏️&nbsp; Write
                </button>
              </div>
            </div>

            {/* Formatting toolbar */}
            {activeTab === 'write' && (
              <div className="em-toolbar">
                <button type="button" className="em-tb" onClick={() => insertFormat('bold')} title="Bold">
                  <b>B</b><span>Bold</span>
                </button>
                <button type="button" className="em-tb em-tb-i" onClick={() => insertFormat('italic')} title="Italic">
                  <em>I</em><span>Italic</span>
                </button>
                <button type="button" className="em-tb em-tb-s" onClick={() => insertFormat('strike')} title="Strikethrough">
                  <s>S</s><span>Strike</span>
                </button>
                <div className="em-tb-div"></div>
                <button type="button" className="em-tb" onClick={() => insertFormat('heading')} title="Heading">
                  H₁<span>Heading</span>
                </button>
                <div className="em-tb-div"></div>
                <button type="button" className="em-tb" onClick={() => insertFormat('ul')} title="Bullet List">
                  &#9679;<span>Bullet</span>
                </button>
                <button type="button" className="em-tb" onClick={() => insertFormat('ol')} title="Numbered List">
                  1&#46;<span>Number</span>
                </button>
                <button type="button" className="em-tb em-tb-green" onClick={() => insertFormat('checklist')} title="Checklist">
                  &#9745;<span>Checklist</span>
                </button>
                <div className="em-tb-div"></div>
                <button type="button" className="em-tb em-tb-purple" onClick={() => insertFormat('quote')} title="Blockquote">
                  &#10077;<span>Quote</span>
                </button>
                <button type="button" className="em-tb em-tb-amber" onClick={() => insertFormat('code')} title="Code Block">
                  &lt;/&gt;<span>Code</span>
                </button>
                <button type="button" className="em-tb em-tb-blue" onClick={() => insertFormat('image')} title="Insert Image">
                  🖼️<span>Image</span>
                </button>
              </div>
            )}

            {/* Editor Input / Preview panes */}
            {activeTab === 'write' ? (
              <div id="editor-write-pane">
                <textarea
                  ref={textareaRef}
                  id="idea-desc-input"
                  className="em-textarea"
                  placeholder="Describe your idea… Use the toolbar to add bold, checklists, headings and more."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  onKeyDown={handleKeyDown}
                />
              </div>
            ) : (
              <div id="editor-preview-pane">
                <div
                  id="editor-preview-content"
                  className="em-preview"
                  onClick={(e) => {
                    const chip = e.target.closest('.card-image-chip');
                    if (chip) {
                      e.stopPropagation();
                      const rawSrc = chip.getAttribute('data-raw-src') || '';
                      const altText = chip.getAttribute('data-alt-text') || 'Image';
                      if (window.openLightbox) {
                        window.openLightbox(rawSrc, altText);
                      }
                      return;
                    }
                    const target = e.target;
                    if (target && target.tagName === 'IMG') {
                      e.stopPropagation();
                      const rawSrc = target.getAttribute('data-raw-src') || target.src;
                      if (window.openLightbox) {
                        window.openLightbox(rawSrc, target.alt || '');
                      }
                    }
                  }}
                  dangerouslySetInnerHTML={{ __html: renderMarkdownPreview(description) }}
                />
              </div>
            )}
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileChange}
              style={{ display: 'none' }}
              accept="image/*"
            />
          </div>

          <div className="em-footer">
            <button type="button" className="em-btn-cancel" onClick={onClose}>Cancel</button>
            <button type="submit" className="em-btn-save">
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.5">
                <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z" />
                <polyline points="17 21 17 13 7 13 7 21" />
                <polyline points="7 3 7 8 15 8" />
              </svg>
              Save Idea
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
