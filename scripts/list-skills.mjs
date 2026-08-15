#!/usr/bin/env node
/**
 * Prints the skill roster from `.agents/skills/` for agents that cannot discover it.
 *
 * Claude Code only auto-discovers skills under `.claude/skills/`, so the skills
 * this repo keeps in `.agents/skills/` (shared with other agent harnesses) are
 * invisible to it. CLAUDE.md instructs Claude Code to run this script at session
 * start; the output supplies the same routing information a native skill listing
 * would. Deliberately prints rather than writing into CLAUDE.md: an embedded copy
 * drifts from the frontmatter, and harnesses that read CLAUDE.md alongside
 * AGENTS.md would ingest every description twice.
 *
 *   node scripts/list-skills.mjs
 */
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { posix } from 'node:path';

const SKILLS_DIR = '.agents/skills';

/**
 * Reads YAML frontmatter well enough for SKILL.md: plain scalars, quoted
 * scalars, and folded/literal blocks (`>-`, `|`) whose continuation lines are
 * indented. Avoids a YAML dependency; a naive line grep would truncate every
 * folded description to its first line.
 *
 * @param {string} text full SKILL.md contents
 * @returns {Record<string, string>} frontmatter keys mapped to flattened values
 */
function parseFrontmatter(text) {
  const match = text.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!match) return {};

  const lines = match[1].split(/\r?\n/);
  const fields = {};
  for (let index = 0; index < lines.length; index += 1) {
    const pair = lines[index].match(/^([A-Za-z0-9_-]+):\s*(.*)$/);
    if (!pair) continue;

    const [, key, rawValue] = pair;
    let value = rawValue.trim();
    if (/^[>|][-+]?$/.test(value)) {
      const block = [];
      while (index + 1 < lines.length && /^\s+\S/.test(lines[index + 1])) {
        index += 1;
        block.push(lines[index].trim());
      }
      value = block.join(' ');
    }
    fields[key] = value.replace(/^["']|["']$/g, '').trim();
  }
  return fields;
}

/**
 * Collects every skill under `.agents/skills/` that declares a description.
 *
 * @returns {{ name: string, path: string, description: string, explicit: boolean }[]}
 */
function collectSkills() {
  return readdirSync(SKILLS_DIR, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() || entry.isSymbolicLink())
    .map((entry) => entry.name)
    .sort()
    .flatMap((directory) => {
      // posix.join keeps the paths forward-slashed so they stay clickable on Windows.
      const path = posix.join(SKILLS_DIR, directory, 'SKILL.md');
      if (!existsSync(path)) return [];

      const fields = parseFrontmatter(readFileSync(path, 'utf8'));
      if (!fields.description) {
        console.error(`warning: ${path} declares no description, skipped`);
        return [];
      }
      return [
        {
          name: fields.name || directory,
          path,
          description: fields.description,
          explicit: fields['disable-model-invocation'] === 'true',
        },
      ];
    });
}

try {
  if (!existsSync(SKILLS_DIR)) {
    throw new Error(`${SKILLS_DIR} not found: run this from the repository root`);
  }

  const skills = collectSkills();
  if (skills.length === 0) {
    throw new Error(`no skills with a description found under ${SKILLS_DIR}`);
  }

  const lines = skills.map(
    (skill) =>
      `- ${skill.name}${skill.explicit ? ' (explicit)' : ''} -> ${skill.path}\n  ${skill.description}`,
  );
  console.log(
    [
      `${skills.length} skill(s). Task matches one -> read that SKILL.md in full before writing code.`,
      '(explicit) -> invoke only when user names it.',
      '',
      ...lines,
    ].join('\n'),
  );
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
}
