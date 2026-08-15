#!/usr/bin/env python3
"""
IdeaSync - Direct GitHub Repository Uploader Script
Pushes all project files directly to https://github.com/Danvikas09/Ideasync via GitHub REST API.
"""

import os
import sys
import base64
import json
import urllib.request
import urllib.error

REPO_OWNER = "Danvikas09"
REPO_NAME = "Ideasync"
BRANCH = "master"

FILES_TO_PUSH = [
    "index.html",
    "src/index.css",
    "src/main.jsx",
    "src/App.jsx",
    "src/services/githubSync.js",
    "src/components/EditIdeaModal.jsx",
    "src/components/GitHubSettingsModal.jsx",
    "src/components/SchedulePlanView.jsx",
    "vite.config.js",
    "vercel.json",
    "package.json",
    "package-lock.json",
    "README.md",
    ".gitignore",
    "push_to_github.py"
]

def get_file_sha(filepath, token):
    url = f"https://api.github.com/repos/{REPO_OWNER}/{REPO_NAME}/contents/{filepath}?ref={BRANCH}"
    req = urllib.request.Request(url, headers={
        "Authorization": f"Bearer {token}",
        "Accept": "application/vnd.github.v3+json"
    })
    try:
        with urllib.request.urlopen(req) as resp:
            data = json.loads(resp.read().decode('utf-8'))
            return data.get('sha')
    except urllib.error.HTTPError as e:
        if e.code == 404:
            return None
        raise e

def push_file(filepath, token):
    if not os.path.exists(filepath):
        print(f"❌ File not found: {filepath}")
        return False

    with open(filepath, "rb") as f:
        content_bytes = f.read()

    base64_content = base64.b64encode(content_bytes).decode('utf-8')
    sha = get_file_sha(filepath, token)

    url = f"https://api.github.com/repos/{REPO_OWNER}/{REPO_NAME}/contents/{filepath}"
    payload = {
        "message": f"Push {filepath} via IdeaSync Uploader",
        "content": base64_content,
        "branch": BRANCH
    }
    if sha:
        payload["sha"] = sha

    req = urllib.request.Request(url, data=json.dumps(payload).encode('utf-8'), headers={
        "Authorization": f"Bearer {token}",
        "Accept": "application/vnd.github.v3+json",
        "Content-Type": "application/json"
    }, method="PUT")

    try:
        with urllib.request.urlopen(req) as resp:
            print(f"✅ Pushed {filepath}")
            return True
    except urllib.error.HTTPError as e:
        err_msg = e.read().decode('utf-8')
        print(f"❌ Failed pushing {filepath} ({e.code}): {err_msg}")
        return False

def main():
    if len(sys.argv) > 1:
        token = sys.argv[1].strip()
    else:
        token = os.environ.get("GITHUB_TOKEN", "").strip()

    if not token:
        print("Please provide your GitHub Personal Access Token (PAT).")
        print("Usage: python3 push_to_github.py YOUR_GITHUB_PAT")
        sys.exit(1)

    print(f"🚀 Pushing project files to https://github.com/{REPO_OWNER}/{REPO_NAME}...")
    success_count = 0
    for file_path in FILES_TO_PUSH:
        if push_file(file_path, token):
            success_count += 1

    print(f"\n🎉 Finished! Successfully pushed {success_count}/{len(FILES_TO_PUSH)} files to repository https://github.com/{REPO_OWNER}/{REPO_NAME}")

if __name__ == "__main__":
    main()
