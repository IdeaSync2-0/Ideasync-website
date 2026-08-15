import React, { useState, useEffect } from 'react';
import { githubSync } from '../services/githubSync';

export default function GitHubSettingsModal({ isOpen, onClose, onSave, onShowToast }) {
  const [token, setToken] = useState('');
  const [owner, setOwner] = useState('');
  const [repo, setRepo] = useState('');
  const [path, setPath] = useState('ideas.json');
  const [branch, setBranch] = useState('main');
  const [isTesting, setIsTesting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      const cfg = githubSync.getConfig();
      setToken(cfg.token || '');
      setOwner(cfg.owner || '');
      setRepo(cfg.repo || '');
      setPath(cfg.path || 'ideas.json');
      setBranch(cfg.branch || 'main');
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    const updatedConfig = { token, owner, repo, path, branch };
    githubSync.saveConfig(updatedConfig);
    onSave(updatedConfig);
    onClose();
  };

  const handleTestConnection = async () => {
    setIsTesting(true);
    // Temporary save to config for testing
    const tempConfig = { token, owner, repo, path, branch };
    githubSync.saveConfig(tempConfig);

    try {
      const res = await githubSync.testConnection();
      if (res.success) {
        onShowToast(`Successfully connected to: ${res.repoName} (${res.defaultBranch})`, 'success');
      }
    } catch (err) {
      onShowToast(err.message || 'GitHub connection failed.', 'error');
    } finally {
      setIsTesting(false);
    }
  };

  return (
    <div className="modal-overlay active" id="github-modal">
      <div className="modal-card">
        <div className="modal-header">
          <h3 className="modal-title">
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M9 19c-5 1.5-5-2.5-7-3m14 6v-3.87a3.37 3.37 0 0 0-.94-2.61c3.14-.35 6.44-1.54 6.44-7A5.44 5.44 0 0 0 20 4.77 5.07 5.07 0 0 0 19.91 1S18.73.65 16 2.48a13.38 13.38 0 0 0-7 0C6.27.65 5.09 1 5.09 1A5.07 5.07 0 0 0 5 4.77a5.44 5.44 0 0 0-1.5 3.78c0 5.42 3.3 6.61 6.44 7A3.37 3.37 0 0 0 9 18.13V22" />
            </svg>
            GitHub Storage Settings
          </h3>
          <button className="modal-close" onClick={onClose}>
            <svg viewBox="0 0 24 24" width="20" height="20" stroke="currentColor" stroke-width="2">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        <form id="github-form" onSubmit={handleSubmit}>
          <div className="modal-body">
            <p className="form-hint" style={{ background: 'var(--bg-input)', borderLeft: '3px solid var(--primary-color)', padding: '0.75rem', borderRadius: '6px', color: 'var(--text-main)' }}>
              Target Repository: <strong>{(owner && repo) ? `${owner}/${repo}` : 'Not Configured'}</strong>
            </p>

            <div className="form-group">
              <label className="form-label" htmlFor="gh-token">Personal Access Token (PAT)</label>
              <input
                type="password"
                id="gh-token"
                className="form-input"
                placeholder="ghp_xxxxxxxxxxxxxxxxx or github_pat_xxxx"
                value={token}
                onChange={(e) => setToken(e.target.value)}
                required
              />
              <span className="form-hint">Requires <code>repo</code> or <code>contents: read/write</code> permissions. Token stays in your browser.</span>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
              <div className="form-group">
                <label className="form-label" htmlFor="gh-owner">Repository Owner</label>
                <input
                  type="text"
                  id="gh-owner"
                  className="form-input"
                  placeholder="e.g. username or organization"
                  value={owner}
                  onChange={(e) => setOwner(e.target.value)}
                  required
                />
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="gh-repo">Repository Name</label>
                <input
                  type="text"
                  id="gh-repo"
                  className="form-input"
                  placeholder="e.g. my-planner-repo"
                  value={repo}
                  onChange={(e) => setRepo(e.target.value)}
                  required
                />
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
              <div className="form-group">
                <label className="form-label" htmlFor="gh-path">File Path</label>
                <input
                  type="text"
                  id="gh-path"
                  className="form-input"
                  value={path}
                  onChange={(e) => setPath(e.target.value)}
                  required
                />
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="gh-branch">Branch</label>
                <input
                  type="text"
                  id="gh-branch"
                  className="form-input"
                  value={branch}
                  onChange={(e) => setBranch(e.target.value)}
                  required
                />
              </div>
            </div>
          </div>

          <div className="modal-footer" style={{ justifyContent: 'space-between' }}>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={handleTestConnection}
              disabled={isTesting}
            >
              {isTesting ? 'Testing...' : '🔌 Test Connection'}
            </button>
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
              <button type="submit" className="btn btn-primary">Save Configuration</button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
