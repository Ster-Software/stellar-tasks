import { execFile } from 'node:child_process';
import fs from 'node:fs';

let cached = null;
let expires = 0;

// GitHub CLI uses its own authenticated session; no token is read or saved by this extension.
// If GitHub is unavailable, tasks and comments still work and the author stays unknown.
export function taskAuthor() {
  if (cached && Date.now() < expires) return cached;
  expires = Date.now() + 300_000;
  cached = new Promise((resolve) => {
    const gh = ['/opt/homebrew/bin/gh', '/usr/local/bin/gh'].find((file) => fs.existsSync(file)) || 'gh';
    execFile(gh, ['api', 'user'], { timeout: 4000, maxBuffer: 128 * 1024, windowsHide: true }, (error, stdout) => {
      if (error) return resolve(null);
      try {
        const user = JSON.parse(stdout);
        if (typeof user.login !== 'string' || !user.login) return resolve(null);
        resolve({ source: 'github', login: user.login, name: user.name || user.login,
          avatarUrl: /^https:\/\/avatars\.githubusercontent\.com\//.test(user.avatar_url || '') ? user.avatar_url : null });
      } catch { resolve(null); }
    });
  });
  return cached;
}
