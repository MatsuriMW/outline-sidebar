import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const PREFIX = 'antigravity-multi-conversation-layout-v3-';
const UUID = /^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i;

function storagePath() {
  if (process.env.OUTLINE_AGY_APP_STORAGE) return process.env.OUTLINE_AGY_APP_STORAGE;
  const home = os.homedir();
  const dir = process.platform === 'darwin' ? path.join(home, 'Library', 'Application Support')
    : process.platform === 'win32' ? process.env.APPDATA || path.join(home, 'AppData', 'Roaming')
    : process.env.XDG_CONFIG_HOME || path.join(home, '.config');
  return path.join(dir, 'Antigravity', 'app_storage.json');
}

// The host retains old layout trees. Only the index identifies live groups.
export function readAgySplitLayout(conversationId, sidebar = false) {
  if (!conversationId && !sidebar) return null;
  let indexed = false;
  const unavailable = { ids: [], focusedId: '' };
  try {
    const storage = JSON.parse(fs.readFileSync(storagePath(), 'utf8'));
    const index = JSON.parse(storage[PREFIX + 'index']);
    if (!Array.isArray(index) || !index.every(Array.isArray)) return null;
    const matches = conversationId ? index.filter(group => group.includes(conversationId)) : index;
    if (!matches.length) return null;
    indexed = true;
    if (matches.length !== 1) return unavailable;
    const group = matches[0];
    const members = group.filter(id => id !== '_new');
    if (members.length < 2 || new Set(members).size !== members.length ||
        !members.every(id => typeof id === 'string' && UUID.test(id))) return unavailable;

    const key = PREFIX + [...group].sort().join('+');
    const { rootNode, focusedPaneId } = JSON.parse(storage[key]);
    const ids = [];
    let focusedId = '';
    function visit(node) {
      if (node.type === 'split' && Array.isArray(node.children)) return node.children.every(visit);
      if (node.type !== 'pane') return false;
      if (node.cascadeId === '_new') return true;
      ids.push(node.cascadeId);
      if (node.id && node.id === focusedPaneId) focusedId = node.cascadeId;
      return true;
    }
    if (!visit(rootNode) || ids.length !== members.length || !members.every(id => ids.includes(id))) return unavailable;
    if (!focusedId && !conversationId) return unavailable;
    return { ids, focusedId: focusedId || conversationId };
  } catch {
    return indexed ? unavailable : null;
  }
}
