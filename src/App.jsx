import React, { useState, useEffect, useRef } from 'react';
import { githubSync } from './services/githubSync';
import EditIdeaModal from './components/EditIdeaModal';
import GitHubSettingsModal from './components/GitHubSettingsModal';
import SchedulePlanView from './components/SchedulePlanView';

const DEFAULT_DATA = {
  appName: "IdeaSync",
  version: "1.0",
  lastSynced: new Date().toISOString(),
  ideas: [
    {
      id: "f2a91d45",
      title: "AI Crime Detection",
      description: "Detect suspicious human movement using AI and immediately notify the nearest police station.",
      status: "In Progress",
      createdAt: "2026-08-06T10:30:00Z",
      updatedAt: "2026-08-06T11:15:00Z"
    },
    {
      id: "a83c72ef",
      title: "Expense Tracker",
      description: "Create a mobile application that scans bills and tracks expenses automatically.",
      status: "New",
      createdAt: "2026-08-05T16:45:00Z",
      updatedAt: "2026-08-05T16:45:00Z"
    }
  ]
};

export default function App() {
  // App Core State
  const [ideas, setIdeas] = useState([]);
  const [lastSynced, setLastSynced] = useState('');
  const [isUnsynced, setIsUnsynced] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [currentView, setCurrentView] = useState('grid'); // 'grid' | 'kanban' | 'json'
  const [activeFilterTab, setActiveFilterTab] = useState('all-newest');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState('updated'); // 'updated' | 'created' | 'title'
  const [theme, setTheme] = useState('light-grey');
  const [lightboxImage, setLightboxImage] = useState(null);
  const [imageSrcCache, setImageSrcCache] = useState({});
  // Modal / Toast States
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [activeEditIdea, setActiveEditIdea] = useState(null);
  const [isGithubModalOpen, setIsGithubModalOpen] = useState(false);
  const [toasts, setToasts] = useState([]);
  // Load state on start
  useEffect(() => {
    // Register global lightbox handler
    window.openLightbox = (image, altStr = '') => {
      if (typeof image === 'object' && image !== null) {
        setLightboxImage(image);
      } else {
        setLightboxImage({ src: image, alt: altStr });
      }
    };

    // Theme load
    const savedTheme = localStorage.getItem('ideasync_theme') || 'light-grey';
    setTheme(savedTheme);
    document.body.setAttribute('data-theme', savedTheme);
    // Ideas data load
    const raw = localStorage.getItem('ideasync_local_data');
    if (!raw) {
      localStorage.setItem('ideasync_local_data', JSON.stringify(DEFAULT_DATA));
      setIdeas(DEFAULT_DATA.ideas);
      setLastSynced(DEFAULT_DATA.lastSynced);
    } else {
      try {
        const parsed = JSON.parse(raw);
        setIdeas(parsed.ideas || []);
        setLastSynced(parsed.lastSynced || '');
      } catch (e) {
        setIdeas(DEFAULT_DATA.ideas);
        setLastSynced(DEFAULT_DATA.lastSynced);
      }
    }

    // Auto pull on mount if configured
    if (githubSync.isConfigured()) {
      handleSyncPull();
    }
  }, []);

  const autoSyncTimerRef = useRef(null);

  // Auto-sync payload to GitHub helper
  const triggerAutoSync = (updatedIdeas) => {
    if (!githubSync.isConfigured()) return;
    if (autoSyncTimerRef.current) {
      clearTimeout(autoSyncTimerRef.current);
    }
    autoSyncTimerRef.current = setTimeout(async () => {
      setIsSyncing(true);
      try {
        const nowStr = new Date().toISOString();
        const payload = {
          appName: "IdeaSync",
          version: "1.0",
          lastSynced: nowStr,
          ideas: updatedIdeas
        };
        const result = await githubSync.pushToGitHub(payload);
        setIsUnsynced(false);
        setLastSynced(result.lastSynced || nowStr);
        localStorage.setItem('ideasync_local_data', JSON.stringify(payload));
        showToast('Auto-synced to GitHub ⚡', 'success');
      } catch (err) {
        console.warn('Auto-sync to GitHub failed:', err);
      } finally {
        setIsSyncing(false);
      }
    }, 600);
  };

  // Save updates helper
  const saveState = (updatedIdeas, markUnsynced = true) => {
    setIdeas(updatedIdeas);
    const payload = {
      appName: "IdeaSync",
      version: "1.0",
      lastSynced: lastSynced,
      ideas: updatedIdeas
    };
    localStorage.setItem('ideasync_local_data', JSON.stringify(payload));
    if (markUnsynced) {
      setIsUnsynced(true);
    }
    // Automatically push changes to GitHub repository
    triggerAutoSync(updatedIdeas);
  };

  // Toast notifier
  const showToast = (message, type = 'success') => {
    const newToast = { id: Date.now() + Math.random(), message, type };
    setToasts(prev => [...prev, newToast]);
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== newToast.id));
    }, 3000);
  };

  // Theme changer
  const handleThemeChange = (newTheme) => {
    setTheme(newTheme);
    document.body.setAttribute('data-theme', newTheme);
    localStorage.setItem('ideasync_theme', newTheme);
  };

  // relative date helper
  const formatDate = (isoString) => {
    if (!isoString) return 'N/A';
    try {
      const date = new Date(isoString);
      const now = new Date();
      const diffSeconds = Math.floor((now - date) / 1000);

      if (diffSeconds < 60) return 'Just now';
      if (diffSeconds < 3600) return `${Math.floor(diffSeconds / 60)}m ago`;
      if (diffSeconds < 86400) return `${Math.floor(diffSeconds / 3600)}h ago`;
      if (diffSeconds < 604800) return `${Math.floor(diffSeconds / 86400)}d ago`;

      return date.toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
        year: date.getFullYear() !== now.getFullYear() ? 'numeric' : undefined
      });
    } catch (e) {
      return isoString;
    }
  };

  // GitHub operations
  const handleSyncPull = async () => {
    if (!githubSync.isConfigured()) {
      setIsGithubModalOpen(true);
      showToast('Please configure GitHub storage settings first.', 'error');
      return;
    }
    setIsSyncing(true);
    try {
      const pullRes = await githubSync.pullFromGitHub();
      if (pullRes.exists && pullRes.data) {
        setIdeas(pullRes.data.ideas || []);
        setLastSynced(pullRes.data.lastSynced || new Date().toISOString());
        setIsUnsynced(false);
        const payload = {
          appName: "IdeaSync",
          version: "1.0",
          lastSynced: pullRes.data.lastSynced || new Date().toISOString(),
          ideas: pullRes.data.ideas || []
        };
        localStorage.setItem('ideasync_local_data', JSON.stringify(payload));
        showToast('Pulled latest ideas from GitHub repository!', 'success');
      } else {
        // Init initial push if empty on GitHub
        const result = await githubSync.pushToGitHub({ appName: "IdeaSync", version: "1.0", ideas });
        setIsUnsynced(false);
        setLastSynced(result.lastSynced);
        showToast('Created ideas.json in your GitHub repository!', 'success');
      }
    } catch (err) {
      showToast(err.message || 'Failed to sync with GitHub.', 'error');
    } finally {
      setIsSyncing(false);
    }
  };

  const handleSyncNow = async () => {
    if (!githubSync.isConfigured()) {
      setIsGithubModalOpen(true);
      showToast('Please configure GitHub storage settings first.', 'error');
      return;
    }
    setIsSyncing(true);
    try {
      const payload = {
        appName: "IdeaSync",
        version: "1.0",
        lastSynced: new Date().toISOString(),
        ideas
      };
      const result = await githubSync.pushToGitHub(payload);
      setIsUnsynced(false);
      setLastSynced(result.lastSynced);
      localStorage.setItem('ideasync_local_data', JSON.stringify(payload));
      showToast('Successfully synced to GitHub repository!', 'success');
    } catch (err) {
      showToast(err.message || 'Failed to sync with GitHub.', 'error');
    } finally {
      setIsSyncing(false);
    }
  };

  // Push Full Project Code to Repo
  const handlePushFullProject = async () => {
    if (!githubSync.isConfigured()) {
      showToast('Please enter your GitHub Personal Access Token first.', 'error');
      return;
    }
    showToast('Pushing full project to repository...', 'success');
    try {
      // Build package or read current local files
      const files = [
        { path: 'index.html', fetchUrl: '/index.html' },
        { path: 'src/index.css', fetchUrl: '/src/index.css' },
        { path: 'src/main.jsx', fetchUrl: '/src/main.jsx' },
        { path: 'src/App.jsx', fetchUrl: '/src/App.jsx' },
        { path: 'src/services/githubSync.js', fetchUrl: '/src/services/githubSync.js' },
        { path: 'src/components/EditIdeaModal.jsx', fetchUrl: '/src/components/EditIdeaModal.jsx' },
        { path: 'src/components/GitHubSettingsModal.jsx', fetchUrl: '/src/components/GitHubSettingsModal.jsx' },
        { path: 'package.json', fetchUrl: '/package.json' },
        { path: 'README.md', fetchUrl: '/README.md' }
      ];

      for (const item of files) {
        const res = await fetch(item.fetchUrl);
        const text = await res.text();
        await githubSync.pushSingleFile(item.path, text, `Commit ${item.path} via React IdeaSync App`);
      }
      showToast('🎉 Successfully pushed full project code to GitHub!', 'success');
    } catch (err) {
      showToast(err.message || 'Failed to push project code.', 'error');
    }
  };
  // Idea action: Save
  const handleSaveIdea = (title, description, status, starred, dueDate = '', overrideId = null) => {
    const now = new Date().toISOString();
    let updatedIdeas;
    const targetId = overrideId || (activeEditIdea ? activeEditIdea.id : null);
    if (targetId) {
      // Edit mode
      updatedIdeas = ideas.map(item =>
        item.id === targetId
          ? { ...item, title, description, status, starred, dueDate: dueDate !== undefined ? dueDate : (item.dueDate || ''), updatedAt: now }
          : item
      );
      showToast('Task updated successfully!', 'success');
    } else {
      // Add mode
      const newIdea = {
        id: Math.floor(Math.random() * 0xffffffff).toString(16).padStart(8, '0'),
        title,
        description,
        status,
        starred,
        dueDate: dueDate || '',
        createdAt: now,
        updatedAt: now
      };
      updatedIdeas = [newIdea, ...ideas];
      showToast('New task saved!', 'success');
    }
    saveState(updatedIdeas);
    setIsEditModalOpen(false);
    setActiveEditIdea(null);
  };
  // Replace broken image string in ideas with new URL/Base64
  const handleReplaceImage = (oldSrc, newUrl) => {
    if (!oldSrc || !newUrl) return;
    const updatedIdeas = ideas.map(idea => {
      if (idea.description && idea.description.includes(oldSrc)) {
        return {
          ...idea,
          description: idea.description.replaceAll(oldSrc, newUrl),
          updatedAt: new Date().toISOString()
        };
      }
      return idea;
    });
    saveState(updatedIdeas);
    showToast('Image replaced & saved! 📸', 'success');
  };

  // Idea action: Delete
  const handleDeleteIdea = (id) => {
    const item = ideas.find(i => i.id === id);
    if (!item) return;
    if (confirm(`Are you sure you want to delete "${item.title}"?`)) {
      const updatedIdeas = ideas.filter(i => i.id !== id);
      saveState(updatedIdeas);
      showToast('Idea deleted.', 'success');
    }
  };

  // Interactive Checklist checkbox toggle helper
  const handleToggleCheckbox = (ideaId, lineIndex) => {
    const updatedIdeas = ideas.map(idea => {
      if (idea.id !== ideaId) return idea;
      const lines = idea.description.split('\n');
      const checkboxRegex = /^- \[([ xX])\] (.*)$/;
      const m = lines[lineIndex].match(checkboxRegex);
      if (!m) return idea;

      const isChecked = m[1].toLowerCase() === 'x';
      lines[lineIndex] = isChecked ? `- [ ] ${m[2]}` : `- [x] ${m[2]}`;
      return {
        ...idea,
        description: lines.join('\n'),
        updatedAt: new Date().toISOString()
      };
    });
    saveState(updatedIdeas);
  };

  // Copy text helper
  const handleCopyText = (text) => {
    navigator.clipboard.writeText(text).then(() => {
      showToast('Copied to clipboard!', 'success');
    }).catch(() => {
      showToast('Failed to copy text.', 'error');
    });
  };

  // Download json data file helper
  const handleDownloadJson = () => {
    const payload = { appName: "IdeaSync", version: "1.0", lastSynced, ideas };
    const jsonStr = JSON.stringify(payload, null, 2);
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'ideas.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  // Drag and Drop handlers for Kanban Board
  const handleDragStart = (e, id) => {
    e.dataTransfer.setData('text/plain', id);
  };

  const handleDrop = (e, targetStatus) => {
    e.preventDefault();
    const ideaId = e.dataTransfer.getData('text/plain');
    if (!ideaId) return;
    const item = ideas.find(i => i.id === ideaId);
    if (item && item.status !== targetStatus) {
      const updatedIdeas = ideas.map(i =>
        i.id === ideaId
          ? { ...i, status: targetStatus, updatedAt: new Date().toISOString() }
          : i
      );
      saveState(updatedIdeas);
    }
  };

  const getFilteredIdeas = () => {
    return ideas.filter(idea => {
      // 1. Search Query Filter
      if (searchQuery) {
        const q = searchQuery.toLowerCase();
        const matchTitle = idea.title.toLowerCase().includes(q);
        const matchDesc = idea.description.toLowerCase().includes(q);
        if (!matchTitle && !matchDesc) return false;
      }

      // 2. Tab Filter
      if (activeFilterTab === 'favourites') {
        return idea.starred;
      }
      if (['New', 'In Progress', 'Completed', 'On Hold', 'Archived'].includes(activeFilterTab)) {
        return idea.status === activeFilterTab;
      }
      // 'all-newest', 'all-oldest', 'recently-edited' show all
      return true;
    }).sort((a, b) => {
      // 3. Sorting
      if (activeFilterTab === 'all-oldest') {
        return new Date(a.createdAt) - new Date(b.createdAt);
      }
      if (activeFilterTab === 'all-newest') {
        return new Date(b.createdAt) - new Date(a.createdAt);
      }
      if (activeFilterTab === 'recently-edited') {
        return new Date(b.updatedAt) - new Date(a.updatedAt);
      }
      // Fallback
      if (sortBy === 'updated') {
        return new Date(b.updatedAt) - new Date(a.updatedAt);
      } else if (sortBy === 'created') {
        return new Date(b.createdAt) - new Date(a.createdAt);
      } else if (sortBy === 'title') {
        return a.title.localeCompare(b.title);
      }
      return 0;
    });
  };

  const filteredIdeas = getFilteredIdeas();

  // Stats Counters
  const totalCount = ideas.length;
  const newCount = ideas.filter(i => i.status === 'New').length;
  const progressCount = ideas.filter(i => i.status === 'In Progress').length;
  const completedCount = ideas.filter(i => i.status === 'Completed').length;

  // JSON syntax highlight helper
  const syntaxHighlightJson = (jsonString) => {
    // Escape HTML
    const escaped = jsonString
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
    return escaped.replace(/("(\\u[a-zA-Z0-9]{4}|\\[^u]|[^\\"])*"(\s*:)?|\b(true|false|null)\b|-?\d+(?:\.\d*)?(?:[eE][+\-]?\d+)?)/g, function (match) {
      if (/^"/.test(match)) {
        if (/:$/.test(match)) {
          return `<span style="color:#93c5fd; font-weight:600;">${match}</span>`;
        } else {
          return `<span style="color:#86efac;">${match}</span>`;
        }
      } else if (/true|false/.test(match)) {
        return `<span style="color:#fde047;">${match}</span>`;
      } else if (/null/.test(match)) {
        return `<span style="color:#f87171;">${match}</span>`;
      }
      return `<span style="color:#f472b6;">${match}</span>`;
    });
  };

  // Card Description Checklist Parser
  function CardDescription({ desc, ideaId }) {
    if (!desc) return null;
    const resolveImageUrl = (url) => {
      if (!url) return '';
      const trimmed = url.trim();
      if (trimmed.startsWith('data:') || trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
        return trimmed;
      }
      const cfg = githubSync.getConfig();
      const owner = cfg.owner || 'Danvikas09';
      const repo = cfg.repo || 'Ideasync';
      const branch = cfg.branch || 'main';
      const cleanPath = trimmed.replace(/^\.\//, '').replace(/^\//, '');
      return `https://raw.githubusercontent.com/${owner}/${repo}/${branch}/${cleanPath}`;
    };

    const renderInlineContent = (text) => {
      if (!text) return null;
      let html = text
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/!\[(.*?)\]\((.*?)\)/g, (match, altText, srcUrl) => {
          const resolved = resolveImageUrl(srcUrl);
          const cleanLabel = (altText && altText.trim()) ? altText.trim() : 'Image';
          return `<button type="button" class="card-image-chip" data-raw-src="${srcUrl}" data-resolved-src="${resolved}" data-alt-text="${cleanLabel}" onclick="if(window.openLightbox)window.openLightbox(this.getAttribute('data-resolved-src')||this.getAttribute('data-raw-src'), this.getAttribute('data-alt-text')); if(event)event.stopPropagation();" title="Click to view image full screen">
            <span class="chip-icon">🖼️</span>
            <span class="chip-label">${cleanLabel}</span>
          </button>`;
        })
        .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
        .replace(/\*(.+?)\*/g, '<em>$1</em>')
        .replace(/~~(.+?)~~/g, '<s>$1</s>')
        .replace(/`([^`]+)`/g, '<code style="background:var(--bg-input);padding:1px 5px;border-radius:4px;font-family:monospace;font-size:0.82em;">$1</code>');
      return <span dangerouslySetInnerHTML={{ __html: html.replace(/\n/g, '<br />') }} />;
    };

    const handleCardImgClick = (e) => {
      const chip = e.target.closest('.card-image-chip');
      if (chip) {
        e.stopPropagation();
        const rawSrc = chip.getAttribute('data-raw-src') || '';
        const resolvedSrc = chip.getAttribute('data-resolved-src') || resolveImageUrl(rawSrc);
        const altText = chip.getAttribute('data-alt-text') || 'Image';
        if (window.openLightbox) {
          window.openLightbox(resolvedSrc || rawSrc, altText);
        }
        return;
      }
      const target = e.target;
      if (target && target.tagName === 'IMG') {
        e.stopPropagation();
        const rawSrc = target.getAttribute('data-raw-src') || target.src;
        if (window.openLightbox) {
          window.openLightbox(resolveImageUrl(rawSrc), target.alt || '');
        }
      }
    };

    const lines = desc.split('\n');
    const checkboxRegex = /^- \[([ xX])\] (.*)$/;
    const hasChecklist = lines.some(l => checkboxRegex.test(l));

    if (!hasChecklist) {
      return (
        <span className="plain-desc" onClick={handleCardImgClick}>
          {renderInlineContent(desc)}
        </span>
      );
    }

    const checkItems = lines.filter(l => checkboxRegex.test(l));
    const doneItems  = checkItems.filter(l => /^- \[[xX]\]/.test(l));
    const pct = checkItems.length > 0 ? Math.round((doneItems.length / checkItems.length) * 100) : 0;
    const plainLines = lines.filter(l => !checkboxRegex.test(l) && l.trim() !== '');

    return (
      <div onClick={handleCardImgClick}>
        {checkItems.length > 0 && (
          <div className="checklist-progress">
            <div className="checklist-progress-bar">
              <div className="checklist-progress-fill" style={{ width: `${pct}%` }}></div>
            </div>
            <span className="checklist-progress-label">{doneItems.length}/{checkItems.length}</span>
          </div>
        )}
        {plainLines.length > 0 && (
          <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', margin: '0 0 0.4rem' }}>
            {renderInlineContent(plainLines.join('\n'))}
          </p>
        )}
        <ul className="checklist">
          {lines.map((line, idx) => {
            const m = line.match(checkboxRegex);
            if (!m) return null;
            const isChecked = m[1].toLowerCase() === 'x';
            const label = m[2];
            return (
              <li
                key={idx}
                className={`checklist-item ${isChecked ? 'checked' : ''}`}
                onClick={(e) => {
                  e.stopPropagation();
                  handleToggleCheckbox(ideaId, idx);
                }}
              >
                <input
                  type="checkbox"
                  checked={isChecked}
                  onChange={(e) => {
                    e.stopPropagation();
                    handleToggleCheckbox(ideaId, idx);
                  }}
                />
                <span className="checklist-label">{renderInlineContent(label)}</span>
              </li>
            );
          })}
        </ul>
      </div>
    );
  }

  return (
    <>
      {/* Header */}
      <header className="app-header">
        <div className="header-container">
          <a href="#" className="logo-area" onClick={(e) => e.preventDefault()}>
            <div className="logo-icon">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M9.66 16.03a5 5 0 1 1 4.68-2.63M12 18v2m0 0a2 2 0 1 0 0 4 2 2 0 0 0 0-4z"></path>
                <path d="M12 2v2"></path>
              </svg>
            </div>
            <div className="brand-text">
              <span className="brand-name">IdeaSync</span>
              <span className="brand-tag">GitHub Storage</span>
            </div>
          </a>

          {/* Sync status pill */}
          <div
            className="sync-status-pill"
            onClick={() => setIsGithubModalOpen(true)}
            title="Click to view GitHub Storage configuration"
          >
            <span className={`sync-dot ${isSyncing ? 'syncing' : isUnsynced ? 'unsynced' : 'synced'}`} id="sync-dot"></span>
            <span id="sync-text">
              {isSyncing ? 'Syncing...' : isUnsynced ? 'Unsynced Local Changes' : `Synced (${formatDate(lastSynced)})`}
            </span>
          </div>

          {/* Actions */}
          <div className="header-actions">
            <select
              id="theme-selector"
              className="select-filter"
              style={{ padding: '0.45rem 0.75rem', fontWeight: 600, fontSize: '0.8rem' }}
              value={theme}
              onChange={(e) => handleThemeChange(e.target.value)}
            >
              <option value="light-grey">🎨 Light Grey</option>
              <option value="slate-grey">🌙 Slate Grey</option>
              <option value="bright-white">☀️ Bright White</option>
            </select>

            <button className="btn btn-secondary" onClick={handleSyncNow} title="Sync with GitHub Repository">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <polyline points="23 4 23 10 17 10"></polyline>
                <polyline points="1 20 1 14 7 14"></polyline>
                <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"></path>
              </svg>
              <span className="btn-text-hide">Sync Now</span>
            </button>

            <button className="btn btn-secondary btn-icon" onClick={() => setIsGithubModalOpen(true)} title="GitHub Connection Settings">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M9 19c-5 1.5-5-2.5-7-3m14 6v-3.87a3.37 3.37 0 0 0-.94-2.61c3.14-.35 6.44-1.54 6.44-7A5.44 5.44 0 0 0 20 4.77 5.07 5.07 0 0 0 19.91 1S18.73.65 16 2.48a13.38 13.38 0 0 0-7 0C6.27.65 5.09 1 5.09 1A5.07 5.07 0 0 0 5 4.77a5.44 5.44 0 0 0-1.5 3.78c0 5.42 3.3 6.61 6.44 7A3.37 3.37 0 0 0 9 18.13V22"></path>
              </svg>
            </button>

            <button className="btn btn-primary" onClick={() => { setActiveEditIdea(null); setIsEditModalOpen(true); }}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <line x1="12" y1="5" x2="12" y2="19"></line>
                <line x1="5" y1="12" x2="19" y2="12"></line>
              </svg>
              <span>New Idea</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="main-wrapper">
        <section className="toolbar-section">
          <div className="toolbar-header">
            {/* Stats */}
            <div className="stats-group">
              <div className="stat-chip">Total Ideas: <span className="stat-value">{totalCount}</span></div>
              <div className="stat-chip">New: <span className="stat-value">{newCount}</span></div>
              <div className="stat-chip">In Progress: <span className="stat-value">{progressCount}</span></div>
              <div className="stat-chip">Completed: <span className="stat-value">{completedCount}</span></div>
            </div>

            {/* View Switcher */}
            <div className="view-toggle">
              <button className={`view-btn ${currentView === 'grid' ? 'active' : ''}`} onClick={() => setCurrentView('grid')}>
                <svg viewBox="0 0 24 24" width="14" height="14" stroke="currentColor" stroke-width="2" fill="none"><rect x="3" y="3" width="7" height="7"></rect><rect x="14" y="3" width="7" height="7"></rect><rect x="14" y="14" width="7" height="7"></rect><rect x="3" y="14" width="7" height="7"></rect></svg>
                Cards
              </button>
              <button className={`view-btn ${currentView === 'kanban' ? 'active' : ''}`} onClick={() => setCurrentView('kanban')}>
                <svg viewBox="0 0 24 24" width="14" height="14" stroke="currentColor" stroke-width="2" fill="none"><rect x="3" y="3" width="5" height="18" rx="1"></rect><rect x="12" y="3" width="5" height="12" rx="1"></rect><rect x="21" y="3" width="5" height="8" rx="1"></rect></svg>
                Kanban
              </button>
              <button className={`view-btn ${currentView === 'schedule' ? 'active' : ''}`} onClick={() => setCurrentView('schedule')}>
                <svg viewBox="0 0 24 24" width="14" height="14" stroke="currentColor" stroke-width="2" fill="none"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line><line x1="3" y1="10" x2="21" y2="10"></line></svg>
                Schedule Plan
              </button>
              <button className={`view-btn ${currentView === 'json' ? 'active' : ''}`} onClick={() => setCurrentView('json')}>
                <svg viewBox="0 0 24 24" width="14" height="14" stroke="currentColor" stroke-width="2" fill="none"><polyline points="16 18 22 12 16 6"></polyline><polyline points="8 6 2 12 8 18"></polyline></svg>
                JSON Code
              </button>
            </div>
          </div>

          <div className="filter-row">
            <div className="search-box">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
              <input
                type="text"
                className="search-input"
                placeholder="Search ideas by title or description..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>

            <select
              className="select-filter"
              value={activeFilterTab}
              onChange={(e) => setActiveFilterTab(e.target.value)}
            >
              <option value="all-newest">All Newest</option>
              <option value="all-oldest">All Oldest</option>
              <option value="recently-edited">Recently Edited</option>
              <option value="favourites">⭐ Favourites</option>
              <option value="New">Status: New</option>
              <option value="In Progress">Status: In Progress</option>
              <option value="Completed">Status: Completed</option>
              <option value="On Hold">Status: On Hold</option>
              <option value="Archived">Status: Archived</option>
            </select>
          </div>
        </section>
        {/* View container */}
        <section id="view-container">
          {currentView === 'grid' && (
            filteredIdeas.length === 0 ? (
              <div className="empty-state">
                <div className="empty-icon">
                  <svg viewBox="0 0 24 24" width="32" height="32" stroke="currentColor" stroke-width="2" fill="none">
                    <path d="M9.66 16.03a5 5 0 1 1 4.68-2.63M12 18v2m0 0a2 2 0 1 0 0 4 2 2 0 0 0 0-4z"></path>
                  </svg>
                </div>
                <h3 class="empty-title">No Ideas Found</h3>
                <p class="empty-desc">Capture your thoughts or project ideas before they slip away! Click below to create your first idea.</p>
                <button className="btn btn-primary" onClick={() => { setActiveEditIdea(null); setIsEditModalOpen(true); }}>
                  <svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" stroke-width="2" fill="none"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
                  Add New Idea
                </button>
              </div>
            ) : (
              <div className="ideas-grid">
                {filteredIdeas.map(idea => {
                  const statusClass = idea.status.toLowerCase().replace(/\s+/g, '-');
                  return (
                    <div
                      key={idea.id}
                      className="idea-card"
                      data-id={idea.id}
                      data-status={idea.status}
                      onClick={() => { setActiveEditIdea(idea); setIsEditModalOpen(true); }}
                    >
                      <div className="card-header">
                        <h3 className="idea-title">
                          {idea.starred && <span style={{ color: '#fbbf24', marginRight: '6px' }}>★</span>}
                          {idea.title}
                        </h3>
                        <span className={`status-badge status-${statusClass}`}>{idea.status}</span>
                      </div>
                      <div className="card-desc-area">
                        <CardDescription desc={idea.description} ideaId={idea.id} />
                      </div>
                      <div className="card-footer">
                        <span className="card-time" title={`Updated: ${idea.updatedAt}`}>
                          <svg viewBox="0 0 24 24" width="14" height="14" stroke="currentColor" stroke-width="2" fill="none"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg>
                          {formatDate(idea.updatedAt)}
                        </span>
                        {idea.dueDate && (
                          <span className="due-date-pill" title={`Target Date: ${idea.dueDate}`}>
                            📅 {idea.dueDate}
                          </span>
                        )}
                        <div className="card-actions">
                          <button
                            className="action-btn"
                            title="Copy JSON ID"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleCopyText(idea.id);
                            }}
                          >
                            <svg viewBox="0 0 24 24" width="14" height="14" stroke="currentColor" stroke-width="2" fill="none"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path></svg>
                          </button>
                          <button
                            className="action-btn"
                            title="Edit Idea"
                            onClick={(e) => {
                              e.stopPropagation();
                              setActiveEditIdea(idea);
                              setIsEditModalOpen(true);
                            }}
                          >
                            <svg viewBox="0 0 24 24" width="14" height="14" stroke="currentColor" stroke-width="2" fill="none"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>
                          </button>
                          <button
                            className="action-btn delete-btn"
                            title="Delete Idea"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDeleteIdea(idea.id);
                            }}
                          >
                            <svg viewBox="0 0 24 24" width="14" height="14" stroke="currentColor" stroke-width="2" fill="none"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )
          )}

          {currentView === 'kanban' && (
            <div className="kanban-board">
              {[
                { id: 'New', title: 'New', color: '#38bdf8' },
                { id: 'In Progress', title: 'In Progress', color: '#818cf8' },
                { id: 'Completed', title: 'Completed', color: '#34d399' },
                { id: 'On Hold', title: 'On Hold', color: '#fbbf24' }
              ].map(col => {
                const colIdeas = ideas.filter(i => i.status === col.id);
                return (
                  <div
                    key={col.id}
                    className="kanban-column"
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => handleDrop(e, col.id)}
                  >
                    <div className="kanban-header">
                      <div className="kanban-title">
                        <span style={{ width: '10px', height: '10px', borderRadius: '50%', background: col.color, display: 'inline-block', marginRight: '6px' }}></span>
                        {col.title}
                      </div>
                      <span className="kanban-count">{colIdeas.length}</span>
                    </div>
                    <div className="kanban-cards">
                      {colIdeas.length === 0 ? (
                        <div style={{ fontSize: '0.8rem', color: 'var(--text-dim)', textAlign: 'center', padding: '1rem' }}>Drop items here</div>
                      ) : (
                        colIdeas.map(idea => (
                          <div
                            key={idea.id}
                            className="idea-card"
                            data-id={idea.id}
                            data-status={idea.status}
                            draggable
                            onDragStart={(e) => handleDragStart(e, idea.id)}
                            onClick={() => { setActiveEditIdea(idea); setIsEditModalOpen(true); }}
                          >
                            <div className="card-header">
                              <h4 className="idea-title" style={{ fontSize: '0.95rem' }}>
                                {idea.starred && <span style={{ color: '#fbbf24', marginRight: '4px' }}>★</span>}
                                {idea.title}
                              </h4>
                            </div>
                            <div className="card-desc-area" style={{ fontSize: '0.82rem', maxHeight: '200px', overflowY: 'auto' }}>
                              <CardDescription desc={idea.description} ideaId={idea.id} />
                            </div>
                            <div className="card-footer">
                              <span className="card-time">{formatDate(idea.updatedAt)}</span>
                              {idea.dueDate && (
                                <span className="due-date-pill" title={`Target Date: ${idea.dueDate}`}>
                                  📅 {idea.dueDate}
                                </span>
                              )}
                              <div className="card-actions">
                                <button
                                  className="action-btn"
                                  title="Edit"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setActiveEditIdea(idea);
                                    setIsEditModalOpen(true);
                                  }}
                                >
                                  <svg viewBox="0 0 24 24" width="13" height="13" stroke="currentColor" stroke-width="2" fill="none"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>
                                </button>
                              </div>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {currentView === 'schedule' && (
            <SchedulePlanView
              ideas={ideas}
              onSaveIdea={handleSaveIdea}
              onOpenEditModal={(task) => {
                setActiveEditIdea(task && task.id ? task : { ...task, title: '', description: '', status: 'New' });
                setIsEditModalOpen(true);
              }}
              onDeleteIdea={handleDeleteIdea}
            />
          )}

          {currentView === 'json' && (
            <div className="json-view-container">
              <div className="json-actions">
                <button className="btn btn-secondary" onClick={() => handleCopyText(JSON.stringify({ appName: "IdeaSync", version: "1.0", lastSynced, ideas }, null, 2))}>
                  <svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" stroke-width="2" fill="none"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path></svg>
                  Copy JSON Payload
                </button>
                <button className="btn btn-secondary" onClick={handleDownloadJson}>
                  <svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" stroke-width="2" fill="none"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line></svg>
                  Download file
                </button>
              </div>
              <pre className="json-code">
                <code dangerouslySetInnerHTML={{ __html: syntaxHighlightJson(JSON.stringify({ appName: "IdeaSync", version: "1.0", lastSynced, ideas }, null, 2)) }} />
              </pre>
            </div>
          )}
        </section>
      </main>

      {/* Floating Action Button */}
      <button className="fab-btn" onClick={() => { setActiveEditIdea(null); setIsEditModalOpen(true); }} title="Add New Idea">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
      </button>

      {/* Edit Idea Modal */}
      <EditIdeaModal
        isOpen={isEditModalOpen}
        onClose={() => { setIsEditModalOpen(false); setActiveEditIdea(null); }}
        idea={activeEditIdea}
        onSave={handleSaveIdea}
      />

      {/* GitHub Settings Modal */}
      <GitHubSettingsModal
        isOpen={isGithubModalOpen}
        onClose={() => setIsGithubModalOpen(false)}
        onSave={(cfg) => {
          showToast('GitHub configuration saved!', 'success');
          // Optionally trigger immediate full sync after configuration
          handleSyncNow();
        }}
        onShowToast={showToast}
      />

      {/* Toast Notification Container */}
      <div className="toast-container" id="toast-container">
        {toasts.map(toast => (
          <div key={toast.id} className={`toast ${toast.type}`}>
            {toast.type === 'success' ? (
              <svg viewBox="0 0 24 24" width="18" height="18" stroke="#16a34a" stroke-width="2" fill="none"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path><polyline points="22 4 12 14.01 9 11.01"></polyline></svg>
            ) : (
              <svg viewBox="0 0 24 24" width="18" height="18" stroke="#dc2626" stroke-width="2" fill="none"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line></svg>
            )}
            <span>{toast.message}</span>
          </div>
        ))}
      </div>

      {/* Fullscreen Lightbox Preview */}
      {lightboxImage && (
        <LightboxModal
          image={lightboxImage}
          onClose={() => setLightboxImage(null)}
          onReplaceImage={handleReplaceImage}
        />
      )}
    </>
  );
}

// Lightbox Modal Component with Image Error Fallback & Replace Button
function LightboxModal({ image, onClose, onReplaceImage }) {
  const [hasError, setHasError] = useState(false);
  const rawSrc = typeof image === 'string' ? image : (image?.src || '');
  const alt = typeof image === 'string' ? 'Fullscreen Preview' : (image?.alt || 'Fullscreen Preview');
  const fileInputRef = useRef(null);

  // Automatic GitHub raw URL resolution for relative paths
  const getInitialSrc = (url) => {
    if (!url) return '';
    const trimmed = url.trim();
    if (trimmed.startsWith('data:') || trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
      return trimmed;
    }
    const cfg = githubSync.getConfig();
    const owner = cfg.owner || 'Danvikas09';
    const repo = cfg.repo || 'Ideasync';
    const branch = cfg.branch || 'main';
    const cleanPath = trimmed.replace(/^\.\//, '').replace(/^\//, '');
    return `https://raw.githubusercontent.com/${owner}/${repo}/${branch}/${cleanPath}`;
  };

  const [currentSrc, setCurrentSrc] = useState(() => getInitialSrc(rawSrc));

  useEffect(() => {
    setHasError(false);
    setCurrentSrc(getInitialSrc(rawSrc));
  }, [rawSrc]);

  const handleImgError = () => {
    if (currentSrc && currentSrc.includes('/main/')) {
      // Fallback from main to master branch
      setCurrentSrc(currentSrc.replace('/main/', '/master/'));
    } else {
      setHasError(true);
    }
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const resultData = event.target?.result;
      if (!resultData) return;

      const img = new Image();
      img.onload = () => {
        const maxDim = 800;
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
        if (ctx) {
          ctx.drawImage(img, 0, 0, width, height);
          const compressed = canvas.toDataURL('image/jpeg', 0.7);
          if (onReplaceImage) {
            onReplaceImage(rawSrc, compressed);
          }
          onClose();
        }
      };
      img.src = resultData;
    };
    reader.readAsDataURL(file);
  };

  return (
    <div
      className="lightbox-overlay"
      onClick={onClose}
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        width: '100vw',
        height: '100vh',
        background: 'rgba(0, 0, 0, 0.88)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 3000,
        cursor: 'zoom-out',
        backdropFilter: 'blur(10px)',
        animation: 'fadeIn 0.2s ease',
        padding: '1.5rem'
      }}
    >
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileChange}
        style={{ display: 'none' }}
        accept="image/*"
      />

      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          position: 'relative',
          maxWidth: '90vw',
          maxHeight: '90vh',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center'
        }}
      >
        {hasError || !currentSrc ? (
          <div
            style={{
              background: 'var(--bg-card, #1e293b)',
              border: '1.5px solid var(--border-color, #334155)',
              borderRadius: '16px',
              padding: '2rem 2.5rem',
              color: '#fff',
              textAlign: 'center',
              maxWidth: '460px',
              boxShadow: '0 20px 50px rgba(0,0,0,0.6)',
              animation: 'zoomIn 0.2s ease'
            }}
          >
            <div style={{ fontSize: '3rem', marginBottom: '0.75rem' }}>🖼️</div>
            <h3 style={{ margin: '0 0 0.5rem', fontSize: '1.15rem', color: '#f87171' }}>Image Unavailable</h3>
            <p style={{ margin: '0 0 0.8rem', fontSize: '0.85rem', color: '#94a3b8', lineHeight: 1.5 }}>
              The image path <strong>"{rawSrc}"</strong> could not be found locally or on GitHub.
            </p>
            <div
              style={{
                fontSize: '0.75rem',
                fontFamily: 'monospace',
                background: 'rgba(0,0,0,0.3)',
                padding: '0.5rem 0.75rem',
                borderRadius: '8px',
                wordBreak: 'break-all',
                color: '#cbd5e1',
                marginBottom: '1.25rem',
                maxHeight: '70px',
                overflowY: 'auto'
              }}
            >
              {rawSrc}
            </div>

            <div style={{ display: 'flex', gap: '0.6rem', justifyContent: 'center' }}>
              <button
                onClick={() => fileInputRef.current?.click()}
                style={{
                  padding: '0.6rem 1.2rem',
                  background: 'var(--primary-color, #6366f1)',
                  border: 'none',
                  borderRadius: '10px',
                  color: '#fff',
                  fontWeight: 700,
                  fontSize: '0.85rem',
                  cursor: 'pointer'
                }}
              >
                📷 Replace Image
              </button>
              <button
                onClick={onClose}
                style={{
                  padding: '0.6rem 1.2rem',
                  background: 'rgba(255,255,255,0.1)',
                  border: '1px solid rgba(255,255,255,0.2)',
                  borderRadius: '10px',
                  color: '#fff',
                  fontWeight: 600,
                  fontSize: '0.85rem',
                  cursor: 'pointer'
                }}
              >
                Close
              </button>
            </div>
          </div>
        ) : (
          <img
            src={currentSrc}
            alt={alt}
            onError={handleImgError}
            style={{
              maxWidth: '90vw',
              maxHeight: '85vh',
              objectFit: 'contain',
              borderRadius: '10px',
              boxShadow: '0 12px 40px rgba(0, 0, 0, 0.6)',
              animation: 'zoomIn 0.2s cubic-bezier(0.34, 1.56, 0.64, 1)'
            }}
          />
        )}
      </div>

      <button
        onClick={onClose}
        title="Close (Esc)"
        style={{
          position: 'absolute',
          top: '24px',
          right: '24px',
          background: 'rgba(255, 255, 255, 0.2)',
          border: 'none',
          color: '#fff',
          width: '42px',
          height: '42px',
          borderRadius: '50%',
          fontSize: '1.4rem',
          cursor: 'pointer',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          backdropFilter: 'blur(4px)',
          transition: 'all 0.2s'
        }}
      >
        ✕
      </button>
    </div>
  );
}
