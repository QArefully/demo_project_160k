#!/usr/bin/env node
/**
 * Links .claude/skills to .agents/skills so Claude Code loads the shared skills.
 * Uses a junction on Windows (no admin or Developer Mode needed), a relative symlink elsewhere.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const source = path.join(root, '.agents', 'skills');
const link = path.join(root, '.claude', 'skills');
const isWindows = process.platform === 'win32';

function existingEntry(target) {
  try {
    return fs.lstatSync(target);
  } catch {
    return undefined;
  }
}

if (!fs.existsSync(source)) {
  console.log('link-agent-skills: .agents/skills missing, skipped');
} else {
  const entry = existingEntry(link);
  if (entry?.isDirectory()) {
    console.warn('link-agent-skills: .claude/skills is a real directory, left untouched');
  } else if (entry?.isSymbolicLink() && fs.realpathSync(link) === fs.realpathSync(source)) {
    console.log('link-agent-skills: .claude/skills already linked');
  } else {
    if (entry) fs.unlinkSync(link);
    fs.mkdirSync(path.dirname(link), { recursive: true });
    const target = isWindows ? source : path.relative(path.dirname(link), source);
    fs.symlinkSync(target, link, isWindows ? 'junction' : 'dir');
    console.log('link-agent-skills: linked .claude/skills -> .agents/skills');
  }
}
