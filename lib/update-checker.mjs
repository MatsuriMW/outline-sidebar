import { execFile } from 'node:child_process';
import path from 'node:path';
import { readJsonSafe, writeJsonAtomic } from './fs-utils.mjs';

export const RELEASES_API_URL =
  'https://api.github.com/repos/MatsuriMW/outline-sidebar/releases/latest';
export const RELEASES_LATEST_URL =
  'https://github.com/MatsuriMW/outline-sidebar/releases/latest';
export const DEFAULT_TTL_MS = 12 * 60 * 60 * 1000;
export const DEFAULT_ERROR_TTL_MS = 60 * 60 * 1000;

const SAFE_RELEASE_URL_RE =
  /^https:\/\/github\.com\/MatsuriMW\/outline-sidebar\/releases(?:\/(?:latest|tag\/v?[0-9A-Za-z._-]+))?$/;

const SEMVER_RE = /^v?(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?(?:\+[0-9A-Za-z.-]+)?$/;
const ASSET_PATTERNS = {
  agy: /^outline-sidebar-antigravity-v?(\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?)\.zip$/i,
  codex: /^outline-sidebar-codex-v?(\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?)\.zip$/i,
  workbuddy: /^outline-sidebar-workbuddy-v?(\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?)\.zip$/i,
  dsh: /^dsh-plugin-outline-sidebar-v?(\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?)\.tgz$/i
};
const TEXT_PATTERNS = {
  agy: /(?:Google\s+)?Antigravity[^0-9\n]{0,20}v?(\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?)/i,
  codex: /Codex(?:\s+Desktop)?[^0-9\n]{0,20}v?(\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?)/i,
  workbuddy: /WorkBuddy(?:\s+(?:Desktop|AI))?[^0-9\n]{0,20}v?(\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?)/i,
  dsh: /(?:DeepSeek\s+Harness|dsh)[^0-9\n]{0,20}v?(\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?)/i
};

function parseSemver(raw) {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  const m = trimmed.match(SEMVER_RE);
  if (!m) return null;
  return {
    major: Number(m[1]),
    minor: Number(m[2]),
    patch: Number(m[3]),
    prerelease: m[4] ? m[4].split('.') : []
  };
}

function comparePrerelease(aParts, bParts) {
  if (aParts.length === 0 && bParts.length === 0) return 0;
  if (aParts.length === 0) return 1;
  if (bParts.length === 0) return -1;
  const len = Math.max(aParts.length, bParts.length);
  for (let i = 0; i < len; i += 1) {
    if (i >= aParts.length) return -1;
    if (i >= bParts.length) return 1;
    const a = aParts[i];
    const b = bParts[i];
    if (a === b) continue;
    const aNum = /^\d+$/.test(a);
    const bNum = /^\d+$/.test(b);
    if (aNum && bNum) return Number(a) < Number(b) ? -1 : 1;
    if (aNum) return -1;
    if (bNum) return 1;
    return a < b ? -1 : 1;
  }
  return 0;
}

export function compareSemver(a, b) {
  const pa = parseSemver(a);
  const pb = parseSemver(b);
  if (!pa || !pb) return null;
  if (pa.major !== pb.major) return pa.major < pb.major ? -1 : 1;
  if (pa.minor !== pb.minor) return pa.minor < pb.minor ? -1 : 1;
  if (pa.patch !== pb.patch) return pa.patch < pb.patch ? -1 : 1;
  return comparePrerelease(pa.prerelease, pb.prerelease);
}

export function isNewerVersion(latest, current) {
  return compareSemver(latest, current) === 1;
}

export function sanitizeReleaseUrl(rawUrl) {
  const s = typeof rawUrl === 'string' ? rawUrl.trim() : '';
  return SAFE_RELEASE_URL_RE.test(s) ? s : RELEASES_LATEST_URL;
}

export function parseReleaseVersions(releaseJson) {
  if (!releaseJson || typeof releaseJson !== 'object') return null;
  if (releaseJson.draft === true || releaseJson.prerelease === true) return null;

  const versions = { agy: '', codex: '', workbuddy: '', dsh: '' };
  const assets = Array.isArray(releaseJson.assets) ? releaseJson.assets : [];
  for (const asset of assets) {
    const name = asset && typeof asset.name === 'string' ? asset.name.trim() : '';
    if (!name) continue;
    for (const key of ['agy', 'codex', 'workbuddy', 'dsh']) {
      if (versions[key]) continue;
      const m = name.match(ASSET_PATTERNS[key]);
      if (m && parseSemver(m[1])) versions[key] = m[1];
    }
  }

  const metaText = `${releaseJson.name || ''}\n${releaseJson.body || ''}`;
  for (const key of ['agy', 'codex', 'workbuddy', 'dsh']) {
    if (versions[key]) continue;
    const m = metaText.match(TEXT_PATTERNS[key]);
    if (m && parseSemver(m[1])) versions[key] = m[1];
  }

  const rawTag = typeof releaseJson.tag_name === 'string' ? releaseJson.tag_name.trim() : '';
  if (!versions.agy && parseSemver(rawTag)) {
    versions.agy = rawTag.replace(/^v/i, '');
  }

  const releaseUrl = sanitizeReleaseUrl(releaseJson.html_url);
  const publishedAt = typeof releaseJson.published_at === 'string' ? releaseJson.published_at : '';
  return {
    releaseTag: rawTag,
    releaseUrl,
    publishedAt,
    versions
  };
}

export function buildUpgradePrompts(platform, { currentVersion, latestVersion, releaseUrl } = {}) {
  const cur = String(currentVersion || '').trim();
  const next = String(latestVersion || '').trim();
  const url = sanitizeReleaseUrl(releaseUrl);

  if (platform === 'agy') {
    return {
      upgradePromptZh: `请帮我将 Google Antigravity 的 Outline Sidebar 插件从 v${cur} 升级到 v${next}（发布页：${url}）。\n1. 下载并解压 outline-sidebar-antigravity-v${next}.zip。\n2. 保留 ~/.gemini/plugin-data/outline-sidebar/ 里的已有数据，不要删除。\n3. 先运行 agy plugin validate --strict ./outline-sidebar，再运行 agy plugin install ./outline-sidebar。\n4. 用 agy plugin list 确认版本已更新为 ${next} 并告诉我结果。`,
      upgradePromptEn: `Please upgrade the Outline Sidebar plugin for Google Antigravity from v${cur} to v${next} (release: ${url}).\n1. Download and unzip outline-sidebar-antigravity-v${next}.zip.\n2. Keep all existing data in ~/.gemini/plugin-data/outline-sidebar/.\n3. Run agy plugin validate --strict ./outline-sidebar && agy plugin install ./outline-sidebar.\n4. Confirm version ${next} with agy plugin list and report the result.`
    };
  }
  if (platform === 'codex') {
    return {
      upgradePromptZh: `请帮我将 OpenAI Codex Desktop 的 Outline Sidebar 插件从 v${cur} 升级到 v${next}（发布页：${url}）。\n1. 先备份 ~/.codex/config.toml 和 ~/.codex/hooks.json，并保留 ~/.codex/plugin-data/outline-sidebar/ 数据。\n2. 在本地 outline-sidebar 仓库执行 git pull --ff-only && npm run sync:codex（或下载 outline-sidebar-codex-v${next}.zip 覆盖到 ~/.codex/local-marketplaces/outline-sidebar/plugins/outline-sidebar）。\n3. 确认插件版本已更新为 ${next}，并提醒我重启一次 Codex Desktop。`,
      upgradePromptEn: `Please upgrade the Outline Sidebar plugin for OpenAI Codex Desktop from v${cur} to v${next} (release: ${url}).\n1. Back up ~/.codex/config.toml and ~/.codex/hooks.json, and keep ~/.codex/plugin-data/outline-sidebar/.\n2. Pull the local outline-sidebar repo and run npm run sync:codex (or unzip outline-sidebar-codex-v${next}.zip into ~/.codex/local-marketplaces/outline-sidebar/plugins/outline-sidebar).\n3. Confirm version ${next} and remind me to restart Codex Desktop.`
    };
  }
  if (platform === 'workbuddy') {
    return {
      upgradePromptZh: `请帮我将 WorkBuddy 的 Outline Sidebar 插件从 v${cur} 升级到 v${next}（发布页：${url}）。\n1. 先备份 ~/.workbuddy/mcp.json、settings.json 与 plugins/ 配置，并保留 ~/.workbuddy/plugin-data/outline-sidebar/ 数据。\n2. 在本地 outline-sidebar 仓库执行 git pull --ff-only && npm run sync:workbuddy（或下载 outline-sidebar-workbuddy-v${next}.zip 覆盖到 ~/.workbuddy/local-marketplaces/outline-sidebar/plugins/outline-sidebar）。\n3. 确认插件版本已更新为 ${next}，并提醒我重启一次 WorkBuddy。`,
      upgradePromptEn: `Please upgrade the Outline Sidebar plugin for WorkBuddy from v${cur} to v${next} (release: ${url}).\n1. Back up ~/.workbuddy/mcp.json, settings.json, and plugins/ configs, and keep ~/.workbuddy/plugin-data/outline-sidebar/.\n2. Pull the local outline-sidebar repo and run npm run sync:workbuddy (or unzip outline-sidebar-workbuddy-v${next}.zip into ~/.workbuddy/local-marketplaces/outline-sidebar/plugins/outline-sidebar).\n3. Confirm version ${next} and remind me to restart WorkBuddy.`
    };
  }
  return {
    upgradePromptZh: `请帮我将 DeepSeek Harness (dsh) 的 Outline Sidebar 插件从 v${cur} 升级到 v${next}（发布页：${url}）。\n1. 下载 dsh-plugin-outline-sidebar-${next}.tgz，保留 ~/.dsh/plugin-data/outline-sidebar/ 数据。\n2. 桌面端：先备份 ~/.dsh/profiles/desktop/package.json，再通过「插件 → 添加插件」或更新 file: 路径安装 v${next} 并提醒我重启桌面端。\n3. Web 端：拉取最新仓库后确认链接版本为 ${next}。`,
    upgradePromptEn: `Please upgrade the Outline Sidebar plugin for DeepSeek Harness (dsh) from v${cur} to v${next} (release: ${url}).\n1. Download dsh-plugin-outline-sidebar-${next}.tgz and keep existing data in ~/.dsh/plugin-data/outline-sidebar/.\n2. Desktop: back up ~/.dsh/profiles/desktop/package.json, install v${next} via Plugins → Add plugin (or update the file: path), and remind me to restart Desktop.\n3. Web: pull the latest repo and confirm version ${next}.`
  };
}

function isTestOrNoLaunchEnv() {
  const flag = String(process.env.OUTLINE_UPDATE_CHECK || '').trim().toLowerCase();
  if (flag === '0' || flag === 'false' || flag === 'off' || flag === 'no') return true;
  return (
    process.env.NODE_ENV === 'test' ||
    process.env.OUTLINE_SIDECAR_NO_LISTEN === '1' ||
    process.env.OUTLINE_CODEX_NO_LISTEN === '1' ||
    process.env.OUTLINE_WORKBUDDY_NO_LISTEN === '1'
  );
}

export function openValidatedReleaseUrl(rawUrl) {
  const input = typeof rawUrl === 'string' ? rawUrl.trim() : '';
  let url = RELEASES_LATEST_URL;
  if (input) {
    if (!SAFE_RELEASE_URL_RE.test(input)) {
      throw new Error('Blocked unsafe release URL.');
    }
    url = input;
  }
  if (isTestOrNoLaunchEnv()) {
    return { ok: true, url, simulated: true };
  }
  try {
    let child;
    if (process.platform === 'darwin') {
      child = execFile('open', [url], { timeout: 5000 }, () => {});
    } else if (process.platform === 'win32') {
      child = execFile('cmd', ['/c', 'start', '', url], { timeout: 5000, windowsHide: true }, () => {});
    } else {
      child = execFile('xdg-open', [url], { timeout: 5000 }, () => {});
    }
    if (child && typeof child.unref === 'function') child.unref();
  } catch {
    // Non-fatal
  }
  return { ok: true, url, simulated: false };
}

function isNetworkDisabled(forceEnable) {
  if (forceEnable === true) return false;
  return isTestOrNoLaunchEnv();
}

export function createUpdateChecker({
  platform,
  currentVersion,
  getStoreDir,
  fetchFn = typeof globalThis.fetch === 'function' ? globalThis.fetch.bind(globalThis) : null,
  ttlMs = DEFAULT_TTL_MS,
  errorTtlMs = DEFAULT_ERROR_TTL_MS,
  forceEnable = false
} = {}) {
  let cache = null;
  let cachePathLoaded = '';
  let inFlight = null;

  function resolveCachePath() {
    try {
      const dir = typeof getStoreDir === 'function' ? getStoreDir() : '';
      return dir ? path.join(dir, 'update-check.json') : '';
    } catch {
      return '';
    }
  }

  function loadCache() {
    const filePath = resolveCachePath();
    if (!filePath) return cache || {};
    if (cache && cachePathLoaded === filePath) return cache;
    const raw = readJsonSafe(filePath, {});
    cache = raw && typeof raw === 'object' && !Array.isArray(raw) ? { ...raw } : {};
    cachePathLoaded = filePath;
    return cache;
  }

  function saveCache(next) {
    cache = { ...next };
    const filePath = resolveCachePath();
    if (!filePath) return;
    cachePathLoaded = filePath;
    try {
      writeJsonAtomic(filePath, cache);
    } catch {
      // Non-fatal
    }
  }

  function buildInfoFromCache(entry) {
    if (!entry || typeof entry !== 'object') return null;
    const versions = entry.versions && typeof entry.versions === 'object' ? entry.versions : null;
    const latestVersion = versions && typeof versions[platform] === 'string' ? versions[platform].trim() : '';
    if (!latestVersion || !isNewerVersion(latestVersion, currentVersion)) return null;
    if (entry.dismissedVersion && entry.dismissedVersion === latestVersion) return null;
    const releaseUrl = sanitizeReleaseUrl(entry.releaseUrl);
    return {
      platform,
      currentVersion,
      latestVersion,
      releaseTag: typeof entry.releaseTag === 'string' ? entry.releaseTag : '',
      releaseUrl,
      publishedAt: typeof entry.publishedAt === 'string' ? entry.publishedAt : '',
      ...buildUpgradePrompts(platform, {
        currentVersion,
        latestVersion,
        releaseUrl
      })
    };
  }

  function isDue(entry, now) {
    const checkedAt = Number(entry && entry.checkedAt) || 0;
    const lastErrorAt = Number(entry && entry.lastErrorAt) || 0;
    if (checkedAt > 0 && now - checkedAt < ttlMs) return false;
    if (lastErrorAt > 0 && now - lastErrorAt < errorTtlMs) return false;
    return true;
  }

  function refreshNow() {
    if (inFlight) return inFlight;
    if (isNetworkDisabled(forceEnable) || typeof fetchFn !== 'function') {
      return Promise.resolve(buildInfoFromCache(loadCache()));
    }
    const entry = loadCache();
    const headers = {
      Accept: 'application/vnd.github+json',
      'User-Agent': `outline-sidebar/${currentVersion || '0.0.0'}`
    };
    if (entry.etag && typeof entry.etag === 'string') {
      headers['If-None-Match'] = entry.etag;
    }

    const opts = { method: 'GET', headers };
    if (typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function') {
      opts.signal = AbortSignal.timeout(4000);
    }

    inFlight = Promise.resolve()
      .then(() => fetchFn(RELEASES_API_URL, opts))
      .then(async (res) => {
        const now = Date.now();
        const cur = loadCache();
        if (!res) {
          saveCache({ ...cur, lastErrorAt: now });
          return buildInfoFromCache(cache);
        }
        if (res.status === 304) {
          saveCache({ ...cur, checkedAt: now, lastErrorAt: 0 });
          return buildInfoFromCache(cache);
        }
        if (!res.ok) {
          saveCache({ ...cur, lastErrorAt: now });
          return buildInfoFromCache(cache);
        }
        const json = await res.json();
        const parsed = parseReleaseVersions(json);
        if (!parsed) {
          saveCache({ ...cur, checkedAt: now, lastErrorAt: 0 });
          return buildInfoFromCache(cache);
        }
        const etag =
          res.headers && typeof res.headers.get === 'function'
            ? String(res.headers.get('etag') || '').trim()
            : cur.etag || '';
        saveCache({
          ...cur,
          checkedAt: now,
          lastErrorAt: 0,
          etag,
          releaseTag: parsed.releaseTag,
          releaseUrl: parsed.releaseUrl,
          publishedAt: parsed.publishedAt,
          versions: parsed.versions
        });
        return buildInfoFromCache(cache);
      })
      .catch(() => {
        const cur = loadCache();
        saveCache({ ...cur, lastErrorAt: Date.now() });
        return buildInfoFromCache(cache);
      })
      .finally(() => {
        inFlight = null;
      });

    return inFlight;
  }

  function getUpdateInfo() {
    const entry = loadCache();
    if (!inFlight && !isNetworkDisabled(forceEnable) && typeof fetchFn === 'function' && isDue(entry, Date.now())) {
      void refreshNow();
    }
    return buildInfoFromCache(entry);
  }

  function dismissVersion(version) {
    const clean = String(version || '').trim();
    const cur = loadCache();
    const target = clean || (buildInfoFromCache(cur) && buildInfoFromCache(cur).latestVersion) || '';
    if (!target) return false;
    saveCache({ ...cur, dismissedVersion: target });
    return true;
  }

  return {
    getUpdateInfo,
    dismissVersion,
    refreshNow
  };
}
