// Shared Node-only safe file exporter for board PNG / SVG / Markdown / Mermaid artifacts.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { ensureDirSync } from './fs-utils.mjs';

export const ALLOWED_EXPORT_FORMATS = new Set(['png', 'svg', 'md', 'mmd']);
export const MAX_EXPORT_BYTES = 12 * 1024 * 1024;
const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

export function resolveExportDir() {
  return process.env.OUTLINE_EXPORT_DIR || path.join(os.homedir(), 'Downloads');
}

export function sanitizeExportFilename(rawFilename, format) {
  const fmt = String(format || '').trim().toLowerCase();
  if (!ALLOWED_EXPORT_FORMATS.has(fmt)) {
    throw new Error(`Unsupported export format: ${fmt || 'empty'}`);
  }
  const base = path.basename(String(rawFilename || 'outline-board'));
  const withoutExt = base.replace(/\.[a-z0-9]{1,8}$/i, '');
  const cleanStem = withoutExt
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .replace(/\.\./g, '')
    .replace(/[\\/:*?"<>|]+/g, '-')
    .replace(/\s+/g, '-')
    .replace(/^\.+/, '')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 80);
  return `${cleanStem || 'outline-board'}.${fmt}`;
}

function resolveNonCollidingPath(exportDir, filename) {
  const resolvedDir = path.resolve(exportDir);
  const ext = path.extname(filename);
  const stem = filename.slice(0, filename.length - ext.length) || 'outline-board';
  for (let i = 1; i <= 99; i += 1) {
    const candidateName = i === 1 ? `${stem}${ext}` : `${stem}-${i}${ext}`;
    const target = path.resolve(resolvedDir, candidateName);
    if (!target.startsWith(`${resolvedDir}${path.sep}`)) {
      throw new Error('Export path escapes target directory.');
    }
    if (!fs.existsSync(target)) {
      return target;
    }
  }
  const fallback = path.resolve(resolvedDir, `${stem}-${Date.now()}${ext}`);
  if (!fallback.startsWith(`${resolvedDir}${path.sep}`)) {
    throw new Error('Export path escapes target directory.');
  }
  return fallback;
}

export function writeBoardExportFile({
  filename,
  format,
  content,
  encoding = 'utf8',
  exportDir = resolveExportDir()
} = {}) {
  const fmt = String(format || '').trim().toLowerCase();
  if (!ALLOWED_EXPORT_FORMATS.has(fmt)) {
    throw new Error(`Unsupported export format: ${fmt || 'empty'}`);
  }
  if (typeof content !== 'string' || !content.length) {
    throw new Error('Export content must be a non-empty string.');
  }
  const safeName = sanitizeExportFilename(filename, fmt);
  const enc = fmt === 'png' || encoding === 'base64' ? 'base64' : 'utf8';
  const buf = enc === 'base64' ? Buffer.from(content, 'base64') : Buffer.from(content, 'utf8');
  if (buf.length === 0) {
    throw new Error('Export payload decoded to zero bytes.');
  }
  if (buf.length > MAX_EXPORT_BYTES) {
    throw new Error(`Export payload exceeds ${MAX_EXPORT_BYTES} byte limit.`);
  }
  if (fmt === 'png') {
    if (buf.length < 8 || !buf.subarray(0, 8).equals(PNG_MAGIC)) {
      throw new Error('Invalid PNG binary signature.');
    }
  }

  ensureDirSync(exportDir);
  const target = resolveNonCollidingPath(exportDir, safeName);
  const tmp = `${target}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmp, buf);
  fs.renameSync(tmp, target);
  return {
    path: target,
    filename: path.basename(target),
    bytes: buf.length
  };
}

export function handleBoardExportAction(data) {
  if (!data || data.action !== 'export_board') return null;
  try {
    const value = writeBoardExportFile({
      filename: data.filename,
      format: data.format,
      content: data.content,
      encoding: data.encoding
    });
    return { status: 200, body: { ok: true, value } };
  } catch (err) {
    return {
      status: 400,
      body: { ok: false, error: String((err && err.message) || err || 'Export failed') }
    };
  }
}
