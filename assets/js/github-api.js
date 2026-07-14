/**
 * GitHubCMS — a tiny, dependency-free wrapper around the GitHub Contents API.
 *
 * This module is intentionally generic: it knows nothing about "portfolios"
 * or "content.json". It just reads and writes files in a GitHub repo. Drop
 * this one file into any other static site to get the same admin-panel
 * pattern (owner/repo/branch/token -> get/put file).
 *
 * Usage:
 *   const cms = new GitHubCMS({ owner, repo, branch, token });
 *   const { data, sha } = await cms.getJSON('data/content.json');
 *   await cms.putJSON('data/content.json', data, sha, 'Update content');
 *   await cms.putFile('assets/images/photo.jpg', base64String, null, 'Add photo');
 */
class GitHubCMS {
  /**
   * @param {Object} opts
   * @param {string} opts.owner  - GitHub username or org
   * @param {string} opts.repo   - repository name
   * @param {string} opts.branch - branch to read/write (default: "main")
   * @param {string} opts.token  - a GitHub Personal Access Token with repo access
   */
  constructor({ owner, repo, branch = "main", token }) {
    this.owner = owner;
    this.repo = repo;
    this.branch = branch;
    this.token = token;
    this.apiBase = "https://api.github.com";
  }

  _headers() {
    return {
      Authorization: `Bearer ${this.token}`,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
    };
  }

  _contentsUrl(path) {
    return `${this.apiBase}/repos/${this.owner}/${this.repo}/contents/${path}`;
  }

  /** Verifies the token/owner/repo combination actually works. */
  async verify() {
    const res = await fetch(`${this.apiBase}/repos/${this.owner}/${this.repo}`, {
      headers: this._headers(),
    });
    if (!res.ok) {
      throw new Error(await this._describeError(res));
    }
    return res.json();
  }

  /** Fetches a raw file's text + sha (sha is required to update it later). */
  async getFile(path) {
    const res = await fetch(`${this._contentsUrl(path)}?ref=${this.branch}`, {
      headers: this._headers(),
    });
    if (res.status === 404) return { content: null, sha: null };
    if (!res.ok) throw new Error(await this._describeError(res));
    const json = await res.json();
    const content = decodeURIComponent(
      escape(atob(json.content.replace(/\n/g, "")))
    );
    return { content, sha: json.sha };
  }

  /** Convenience: fetches and JSON-parses a file. */
  async getJSON(path) {
    const { content, sha } = await this.getFile(path);
    return { data: content ? JSON.parse(content) : null, sha };
  }

  /**
   * Creates or updates a text file.
   * @param {string} path
   * @param {string} content - raw text content
   * @param {string|null} sha - previous sha if updating, null if creating
   * @param {string} message - commit message
   */
  async putText(path, content, sha, message) {
    const body = {
      message,
      content: btoa(unescape(encodeURIComponent(content))),
      branch: this.branch,
    };
    if (sha) body.sha = sha;
    const res = await fetch(this._contentsUrl(path), {
      method: "PUT",
      headers: { ...this._headers(), "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!res.ok) throw new Error(await this._describeError(res));
    return res.json();
  }

  /** Convenience: JSON.stringify + putText. */
  async putJSON(path, data, sha, message) {
    return this.putText(path, JSON.stringify(data, null, 2), sha, message);
  }

  /**
   * Uploads a binary file (e.g. an image) given its base64 payload
   * (without the "data:image/...;base64," prefix).
   */
  async putBase64(path, base64Content, sha, message) {
    const body = { message, content: base64Content, branch: this.branch };
    if (sha) body.sha = sha;
    const res = await fetch(this._contentsUrl(path), {
      method: "PUT",
      headers: { ...this._headers(), "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!res.ok) throw new Error(await this._describeError(res));
    return res.json();
  }

  async _describeError(res) {
    let detail = "";
    try {
      const json = await res.json();
      detail = json.message || "";
    } catch (_) {}
    if (res.status === 401) return "Invalid token — check the Personal Access Token and try again.";
    if (res.status === 404) return "Repo, branch or file not found — check owner/repo/branch spelling.";
    if (res.status === 403) return `Access denied. ${detail}`;
    return `GitHub API error (${res.status}): ${detail}`;
  }
}
