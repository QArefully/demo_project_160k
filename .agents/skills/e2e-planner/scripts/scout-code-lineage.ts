import { promises as fs } from 'node:fs';
import path from 'node:path';
import ts from 'typescript';

type PackageInfo = {
  name: string;
  directory: string;
  exports?: unknown;
};

type EvidenceKind = 'explicit-target' | 'symbol' | 'route' | 'path' | 'body';

type Seed = {
  path: string;
  score: number;
  source: 'explicit' | 'term';
  evidence: EvidenceKind[];
  terms: string[];
};

type RelatedTest = {
  path: string;
  kind: 'integration' | 'unit' | 'e2e';
  score: number;
  relevance: 'strong' | 'medium' | 'weak';
  matchedTerms: string[];
  evidence: TestEvidence[];
};

type TestEvidence =
  | {
      kind: 'import';
      seed: string;
      distance: number;
      path: string[];
    }
  | {
      kind: 'path' | 'body';
      terms: string[];
    };

type ParsedFile = {
  path: string;
  relativePath: string;
  contents: string;
  compactPath: string;
  imports: ImportSpecifier[];
  symbols: string[];
  normalizedSymbols: Set<string>;
  stringLiterals: string[];
};

type ImportSpecifier = {
  specifier: string;
};

type Candidate = Seed & {
  parsed: ParsedFile;
  lane: 'api' | 'web' | 'contract' | 'other';
};

type Truncation = {
  collection: string;
  returned: number;
  omitted: number;
};

const sourceExtensions = new Set(['.ts', '.tsx', '.mts', '.cts', '.js', '.jsx']);
const ignoredDirectories = new Set([
  '.git',
  '.agents/temp',
  'node_modules',
  'dist',
  'coverage',
  'playwright-report',
  'test-results',
]);
const limits = {
  seeds: 12,
  seedsPerLane: 4,
  nodes: 72,
  edges: 120,
  tests: 24,
  testsPerKind: 8,
  diagnostics: 20,
  perSeedDependencies: 12,
  perSeedCallers: 8,
} as const;

function printUsage(): never {
  console.error(
    [
      'Usage: scout-code-lineage.ts --root <repo-root> --target <path> [options]',
      '',
      'Options:',
      '  --target <path>   Exact source seed or directory to rank; repeatable and required',
      '  --term <text>     Feature term to rank production and test files; repeatable',
      '  --depth <number>  Production lineage depth (default: 2)',
      '  --output <path>   JSON output path (default: stdout)',
      '',
      'Directory targets discover ranked seeds; they never seed every file.',
      '',
    ].join('\n'),
  );
  process.exit(2);
}

function parseArguments(argv: string[]) {
  const targets: string[] = [];
  const terms: string[] = [];
  let root = process.cwd();
  let output: string | undefined;
  let depth = 2;

  for (let index = 0; index < argv.length; index += 1) {
    const option = argv[index];
    const value = argv[index + 1];
    if (!option || option === '--help') printUsage();
    if (value === undefined) printUsage();

    switch (option) {
      case '--root':
        root = value;
        break;
      case '--target':
        targets.push(value);
        break;
      case '--term':
        terms.push(value);
        break;
      case '--output':
        output = value;
        break;
      case '--depth':
        depth = Number.parseInt(value, 10);
        if (!Number.isSafeInteger(depth) || depth < 0 || depth > 4) {
          throw new Error(`Invalid --depth value: ${value} (expected 0-4)`);
        }
        break;
      default:
        throw new Error(`Unknown option: ${option}`);
    }
    index += 1;
  }

  if (targets.length === 0) printUsage();
  return {
    root: path.resolve(root),
    targets,
    terms,
    output: output === undefined ? undefined : path.resolve(root, output),
    depth,
  };
}

function toPosix(value: string): string {
  return value.split(path.sep).join('/');
}

function relativePath(root: string, filePath: string): string {
  return toPosix(path.relative(root, filePath));
}

function normalizeText(value: string): string {
  return value
    .replace(/([a-z\d])([A-Z])/g, '$1 $2')
    .toLowerCase()
    .replace(/[^a-z\d]+/g, '');
}

function isIgnoredDirectory(root: string, directory: string): boolean {
  const relative = relativePath(root, directory);
  const segments = relative.split('/');
  return [...ignoredDirectories].some((ignored) => {
    const ignoredSegments = ignored.split('/');
    return ignoredSegments.every((segment, index) => segments[index] === segment);
  });
}

async function pathExists(filePath: string): Promise<boolean> {
  try {
    await fs.access(filePath);
    return true;
  } catch {
    return false;
  }
}

async function collectFiles(root: string, directory: string): Promise<string[]> {
  const files: string[] = [];
  const entries = await fs.readdir(directory, { withFileTypes: true });
  entries.sort((left, right) => left.name.localeCompare(right.name));

  for (const entry of entries) {
    const entryPath = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      if (!isIgnoredDirectory(root, entryPath))
        files.push(...(await collectFiles(root, entryPath)));
      continue;
    }
    if (entry.isFile() && sourceExtensions.has(path.extname(entry.name))) files.push(entryPath);
  }
  return files;
}

async function loadPackages(root: string): Promise<PackageInfo[]> {
  const packages: PackageInfo[] = [];
  for (const packageRoot of ['apps', 'packages']) {
    const directory = path.join(root, packageRoot);
    if (!(await pathExists(directory))) continue;
    const entries = await fs.readdir(directory, { withFileTypes: true });
    for (const entry of entries.sort((left, right) => left.name.localeCompare(right.name))) {
      if (!entry.isDirectory()) continue;
      const packageDirectory = path.join(directory, entry.name);
      const packagePath = path.join(packageDirectory, 'package.json');
      if (!(await pathExists(packagePath))) continue;
      const manifest = JSON.parse(await fs.readFile(packagePath, 'utf8')) as {
        name?: string;
        exports?: unknown;
      };
      if (manifest.name) {
        packages.push({
          name: manifest.name,
          directory: packageDirectory,
          exports: manifest.exports,
        });
      }
    }
  }
  return packages;
}

function firstExportTarget(value: unknown): string | undefined {
  if (typeof value === 'string') return value;
  if (!value || typeof value !== 'object') return undefined;
  const record = value as Record<string, unknown>;
  for (const condition of ['types', 'import', 'default']) {
    const target = firstExportTarget(record[condition]);
    if (target) return target;
  }
  return undefined;
}

function exportTargetFor(exportsValue: unknown, subpath: string): string | undefined {
  if (typeof exportsValue === 'string') return subpath === '' ? exportsValue : undefined;
  if (!exportsValue || typeof exportsValue !== 'object') return undefined;
  const exportsRecord = exportsValue as Record<string, unknown>;
  const key = subpath === '' ? '.' : `./${subpath}`;
  if (key in exportsRecord) return firstExportTarget(exportsRecord[key]);
  for (const [pattern, target] of Object.entries(exportsRecord).sort(([left], [right]) =>
    left.localeCompare(right),
  )) {
    if (!pattern.includes('*')) continue;
    const [prefix, suffix] = pattern.split('*');
    if (prefix === undefined || suffix === undefined) continue;
    if (!key.startsWith(prefix) || !key.endsWith(suffix)) continue;
    const replacement = key.slice(prefix.length, key.length - suffix.length);
    return firstExportTarget(target)?.replace('*', replacement);
  }
  return undefined;
}

async function resolveCandidate(candidate: string): Promise<string | undefined> {
  const candidates = [
    candidate,
    `${candidate}.ts`,
    `${candidate}.tsx`,
    `${candidate}.mts`,
    `${candidate}.cts`,
    `${candidate}.js`,
    `${candidate}.jsx`,
    path.join(candidate, 'index.ts'),
    path.join(candidate, 'index.tsx'),
    path.join(candidate, 'index.mts'),
    path.join(candidate, 'index.cts'),
    path.join(candidate, 'index.js'),
  ];
  for (const current of candidates) {
    try {
      const stat = await fs.stat(current);
      if (stat.isFile() && sourceExtensions.has(path.extname(current)))
        return path.resolve(current);
    } catch {
      // Try the next TypeScript/JavaScript module shape.
    }
  }
  return undefined;
}

async function resolveImport(
  importer: string,
  specifier: string,
  root: string,
  packages: PackageInfo[],
): Promise<string | undefined> {
  if (specifier.startsWith('@/')) {
    return resolveCandidate(path.join(root, 'apps', 'web', 'src', specifier.slice(2)));
  }
  if (specifier.startsWith('.')) {
    let base = path.resolve(path.dirname(importer), specifier);
    if (/\.[cm]?js$/.test(base)) base = base.slice(0, -path.extname(base).length);
    return resolveCandidate(base);
  }
  const packageInfo = packages.find(
    (candidate) => specifier === candidate.name || specifier.startsWith(`${candidate.name}/`),
  );
  if (!packageInfo) return undefined;
  const subpath =
    specifier === packageInfo.name ? '' : specifier.slice(packageInfo.name.length + 1);
  const exportTarget = exportTargetFor(packageInfo.exports, subpath);
  if (exportTarget) {
    const sourceTarget = exportTarget
      .replace(/^\.\/dist\//, './src/')
      .replace(/\.d\.ts$/, '.ts')
      .replace(/\.[cm]?js$/, '.ts');
    const resolved = await resolveCandidate(path.resolve(packageInfo.directory, sourceTarget));
    if (resolved) return resolved;
  }
  return resolveCandidate(path.join(packageInfo.directory, 'src', subpath));
}

function parseFile(filePath: string, relative: string, contents: string): ParsedFile {
  const sourceFile = ts.createSourceFile(
    filePath,
    contents,
    ts.ScriptTarget.Latest,
    true,
    path.extname(filePath).toLowerCase() === '.tsx' ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  );
  const imports = new Set<string>();
  const symbols = new Set<string>();
  const stringLiterals = new Set<string>();

  const addName = (name: ts.BindingName | ts.PropertyName | undefined): void => {
    if (name && ts.isIdentifier(name)) symbols.add(name.text);
  };

  const visit = (node: ts.Node): void => {
    if (
      (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) &&
      node.moduleSpecifier &&
      ts.isStringLiteralLike(node.moduleSpecifier)
    ) {
      imports.add(node.moduleSpecifier.text);
    } else if (
      ts.isCallExpression(node) &&
      (node.expression.kind === ts.SyntaxKind.ImportKeyword ||
        (ts.isIdentifier(node.expression) && node.expression.text === 'require')) &&
      node.arguments[0] &&
      ts.isStringLiteralLike(node.arguments[0])
    ) {
      imports.add(node.arguments[0].text);
    }
    if (
      ts.isFunctionDeclaration(node) ||
      ts.isClassDeclaration(node) ||
      ts.isInterfaceDeclaration(node) ||
      ts.isTypeAliasDeclaration(node) ||
      ts.isEnumDeclaration(node)
    ) {
      addName(node.name);
    } else if (ts.isVariableDeclaration(node)) {
      addName(node.name);
    } else if (ts.isMethodDeclaration(node) || ts.isPropertyDeclaration(node)) {
      addName(node.name);
    }
    if (ts.isStringLiteralLike(node) && node.text.length <= 180) stringLiterals.add(node.text);
    ts.forEachChild(node, visit);
  };
  visit(sourceFile);

  const symbolList = [...symbols].sort();
  return {
    path: filePath,
    relativePath: relative,
    contents,
    compactPath: normalizeText(relative),
    imports: [...imports].sort().map((specifier) => ({ specifier })),
    symbols: symbolList,
    normalizedSymbols: new Set(symbolList.map(normalizeText)),
    stringLiterals: [...stringLiterals].sort(),
  };
}

function isTestFile(filePath: string): boolean {
  return /(?:\.test|\.spec)\.[cm]?[jt]sx?$/.test(toPosix(filePath));
}

function isTestSupportFile(filePath: string): boolean {
  const normalized = toPosix(filePath).toLowerCase();
  return (
    normalized.includes('.test-fixtures.') ||
    normalized.includes('/test/fixtures/') ||
    normalized.includes('/test/support/')
  );
}

function testKind(filePath: string): RelatedTest['kind'] {
  const normalized = toPosix(filePath).toLowerCase();
  if (normalized.includes('/e2e/')) return 'e2e';
  if (normalized.includes('integration.test') || normalized.includes('.integration.spec')) {
    return 'integration';
  }
  return 'unit';
}

function candidateLane(filePath: string): Candidate['lane'] {
  if (filePath.startsWith('apps/api/')) return 'api';
  if (filePath.startsWith('apps/web/')) return 'web';
  if (filePath.startsWith('packages/')) return 'contract';
  return 'other';
}

function matchesTerm(parsed: ParsedFile, term: string): EvidenceKind[] {
  const evidence = new Set<EvidenceKind>();
  const compactTerm = normalizeText(term);
  if (!compactTerm) return [];
  if (parsed.compactPath.includes(compactTerm)) evidence.add('path');
  if (parsed.normalizedSymbols.has(compactTerm)) evidence.add('symbol');
  if (
    parsed.stringLiterals.some(
      (literal) => literal.startsWith('/') && normalizeText(literal).includes(compactTerm),
    )
  ) {
    evidence.add('route');
  }
  if (normalizeText(parsed.contents).includes(compactTerm)) evidence.add('body');
  return [...evidence];
}

function candidateScore(evidence: EvidenceKind[]): number {
  let score = 0;
  if (evidence.includes('route')) score += 40;
  if (evidence.includes('symbol')) score += 35;
  if (evidence.includes('path')) score += 25;
  if (evidence.includes('body')) score += Math.min(5, score === 0 ? 5 : 3);
  return score;
}

function compareSeeds(left: Candidate, right: Candidate): number {
  return (
    right.score - left.score ||
    right.terms.length - left.terms.length ||
    left.path.localeCompare(right.path)
  );
}

function reverseGraph(graph: Map<string, Set<string>>): Map<string, Set<string>> {
  const reverse = new Map<string, Set<string>>();
  for (const [source, targets] of graph) {
    for (const target of targets) {
      const callers = reverse.get(target) ?? new Set<string>();
      callers.add(source);
      reverse.set(target, callers);
    }
  }
  return reverse;
}

function shortestPath(
  start: string,
  graph: Map<string, Set<string>>,
  destinations: Set<string>,
  maximumDepth: number,
): string[] | undefined {
  const queue: string[][] = [[start]];
  const visited = new Set<string>([start]);
  for (let index = 0; index < queue.length; index += 1) {
    const currentPath = queue[index];
    if (!currentPath) continue;
    const current = currentPath[currentPath.length - 1];
    if (!current) continue;
    if (currentPath.length - 1 >= maximumDepth) continue;
    for (const next of [...(graph.get(current) ?? [])].sort()) {
      if (visited.has(next)) continue;
      const nextPath = [...currentPath, next];
      if (destinations.has(next)) return nextPath;
      visited.add(next);
      queue.push(nextPath);
    }
  }
  return undefined;
}

function walkedNeighbors(
  seed: string,
  graph: Map<string, Set<string>>,
  depth: number,
  cap: number,
): Map<string, number> {
  const distances = new Map<string, number>();
  const queue = [{ file: seed, depth: 0 }];
  const visited = new Set<string>([seed]);
  for (let index = 0; index < queue.length && distances.size < cap; index += 1) {
    const current = queue[index];
    if (!current || current.depth >= depth) continue;
    for (const next of [...(graph.get(current.file) ?? [])].sort()) {
      if (visited.has(next)) continue;
      visited.add(next);
      distances.set(next, current.depth + 1);
      if (distances.size >= cap) break;
      queue.push({ file: next, depth: current.depth + 1 });
    }
  }
  return distances;
}

function truncate<T>(values: T[], limit: number): { returned: T[]; omitted: number } {
  return { returned: values.slice(0, limit), omitted: Math.max(0, values.length - limit) };
}

async function main(): Promise<void> {
  const options = parseArguments(process.argv.slice(2));
  const allFiles = (await collectFiles(options.root, options.root)).map((file) =>
    path.resolve(file),
  );
  const fileSet = new Set(allFiles);
  const packages = await loadPackages(options.root);
  const parseFailures: Array<{ path: string; message: string }> = [];
  const parsedFiles = new Map<string, ParsedFile>();

  for (const file of allFiles) {
    try {
      parsedFiles.set(
        file,
        parseFile(file, relativePath(options.root, file), await fs.readFile(file, 'utf8')),
      );
    } catch (error: unknown) {
      parseFailures.push({
        path: relativePath(options.root, file),
        message: error instanceof Error ? error.message : String(error),
      });
    }
  }

  const graph = new Map<string, Set<string>>();
  const unresolvedImports: Array<{ source: string; specifier: string }> = [];
  for (const [file, parsed] of parsedFiles) {
    const dependencies = new Set<string>();
    for (const imported of parsed.imports) {
      const resolved = await resolveImport(file, imported.specifier, options.root, packages);
      if (resolved && fileSet.has(resolved)) dependencies.add(resolved);
      else if (
        imported.specifier.startsWith('.') ||
        imported.specifier.startsWith('@/') ||
        packages.some(
          (workspacePackage) =>
            imported.specifier === workspacePackage.name ||
            imported.specifier.startsWith(`${workspacePackage.name}/`),
        )
      ) {
        unresolvedImports.push({
          source: parsed.relativePath,
          specifier: imported.specifier,
        });
      }
    }
    graph.set(file, dependencies);
  }

  const explicitSeeds = new Set<string>();
  const directoryTargets: Array<{ input: string; absolute: string }> = [];
  const unresolvedTargets: string[] = [];
  for (const target of options.targets) {
    const absoluteTarget = path.resolve(options.root, target);
    if (!(await pathExists(absoluteTarget))) {
      unresolvedTargets.push(target);
      continue;
    }
    const stat = await fs.stat(absoluteTarget);
    if (stat.isDirectory()) directoryTargets.push({ input: target, absolute: absoluteTarget });
    else {
      const resolved = path.resolve(absoluteTarget);
      if (fileSet.has(resolved) && !isTestFile(resolved) && !isTestSupportFile(resolved))
        explicitSeeds.add(resolved);
      else unresolvedTargets.push(target);
    }
  }

  const normalizedTerms = [
    ...new Set(
      options.terms
        .map((term) => term.trim())
        .filter(Boolean)
        .map(normalizeText)
        .filter((term) => term.length > 1),
    ),
  ].sort();
  if (normalizedTerms.length === 0 && directoryTargets.length > 0) {
    throw new Error('Directory targets require at least one --term.');
  }

  const candidates = new Map<string, Candidate>();
  for (const file of explicitSeeds) {
    const parsed = parsedFiles.get(file);
    if (!parsed) continue;
    const candidate: Candidate = {
      path: parsed.relativePath,
      score: 100,
      source: 'explicit',
      evidence: ['explicit-target'],
      terms: [],
      parsed,
      lane: candidateLane(parsed.relativePath),
    };
    candidates.set(file, candidate);
  }

  for (const directory of directoryTargets) {
    const directoryFiles = await collectFiles(options.root, directory.absolute);
    for (const fileValue of directoryFiles) {
      const file = path.resolve(fileValue);
      const parsed = parsedFiles.get(file);
      if (!parsed || isTestFile(file) || isTestSupportFile(file)) continue;
      const evidence = new Set<EvidenceKind>();
      const matchingTerms: string[] = [];
      for (const term of normalizedTerms) {
        const termEvidence = matchesTerm(parsed, term);
        if (termEvidence.length === 0) continue;
        matchingTerms.push(term);
        for (const item of termEvidence) evidence.add(item);
      }
      if (matchingTerms.length === 0) continue;
      const existing = candidates.get(file);
      if (existing) {
        existing.score += candidateScore([...evidence]) + matchingTerms.length;
        existing.terms = [...new Set([...existing.terms, ...matchingTerms])].sort();
        existing.evidence = [...new Set([...existing.evidence, ...evidence])];
        continue;
      }
      candidates.set(file, {
        path: parsed.relativePath,
        score: candidateScore([...evidence]) + matchingTerms.length,
        source: 'term',
        evidence: [...evidence],
        terms: matchingTerms.sort(),
        parsed,
        lane: candidateLane(parsed.relativePath),
      });
    }
  }

  const sortedCandidates = [...candidates.values()].sort(compareSeeds);
  const selectedCandidates: Candidate[] = [];
  const selectedPaths = new Set<string>();
  for (const candidate of sortedCandidates) {
    if (candidate.source === 'explicit') {
      selectedCandidates.push(candidate);
      selectedPaths.add(candidate.parsed.path);
    }
  }
  for (const lane of ['web', 'api', 'contract', 'other'] as const) {
    const laneLimit = lane === 'other' ? 2 : limits.seedsPerLane;
    const candidatesForLane = sortedCandidates.filter(
      (candidate) => candidate.lane === lane && !selectedPaths.has(candidate.parsed.path),
    );
    for (const candidate of candidatesForLane.slice(0, laneLimit)) {
      if (selectedCandidates.length >= limits.seeds) break;
      selectedCandidates.push(candidate);
      selectedPaths.add(candidate.parsed.path);
    }
  }
  for (const candidate of sortedCandidates) {
    if (selectedCandidates.length >= limits.seeds) break;
    if (!selectedPaths.has(candidate.parsed.path)) {
      selectedCandidates.push(candidate);
      selectedPaths.add(candidate.parsed.path);
    }
  }
  if (selectedCandidates.length === 0) throw new Error('No production seeds matched the query.');
  selectedCandidates.sort(compareSeeds);

  const seeds: Seed[] = selectedCandidates.map(
    ({ path: candidatePath, score, source, evidence, terms }) => ({
      path: candidatePath,
      score,
      source,
      evidence,
      terms,
    }),
  );
  const seedPaths = new Set(selectedCandidates.map((candidate) => candidate.parsed.path));
  const reverse = reverseGraph(graph);
  const nodeDistances = new Map<
    string,
    { depth: number; role: 'seed' | 'dependency' | 'caller' }
  >();
  for (const seed of selectedCandidates) {
    nodeDistances.set(seed.parsed.path, { depth: 0, role: 'seed' });
  }
  for (const seed of selectedCandidates) {
    for (const [file, depth] of walkedNeighbors(
      seed.parsed.path,
      graph,
      options.depth,
      limits.perSeedDependencies,
    )) {
      if (!nodeDistances.has(file) || (nodeDistances.get(file)?.depth ?? Infinity) > depth) {
        nodeDistances.set(file, { depth, role: 'dependency' });
      }
    }
    for (const [file, depth] of walkedNeighbors(
      seed.parsed.path,
      reverse,
      options.depth,
      limits.perSeedCallers,
    )) {
      if (!nodeDistances.has(file) || (nodeDistances.get(file)?.depth ?? Infinity) > depth) {
        nodeDistances.set(file, { depth, role: 'caller' });
      }
    }
  }
  const allLineageNodes = [...nodeDistances]
    .map(([file, value]) => ({
      path: relativePath(options.root, file),
      role: value.role,
      depth: value.depth,
      score:
        (selectedCandidates.find((candidate) => candidate.parsed.path === file)?.score ?? 0) -
        value.depth,
    }))
    .sort((left, right) => {
      const roleRank = { seed: 0, dependency: 1, caller: 2 } as const;
      return (
        roleRank[left.role] - roleRank[right.role] ||
        left.depth - right.depth ||
        right.score - left.score ||
        left.path.localeCompare(right.path)
      );
    });
  const lineageNodeResult = truncate(allLineageNodes, limits.nodes);
  const includedNodes = new Set(lineageNodeResult.returned.map((node) => node.path));
  const allLineageEdges = [...graph]
    .flatMap(([source, targets]) =>
      [...targets]
        .filter(
          (target) =>
            includedNodes.has(relativePath(options.root, source)) &&
            includedNodes.has(relativePath(options.root, target)),
        )
        .map((target) => ({
          from: relativePath(options.root, source),
          to: relativePath(options.root, target),
        })),
    )
    .sort((left, right) => left.from.localeCompare(right.from) || left.to.localeCompare(right.to));
  const lineageEdgeResult = truncate(allLineageEdges, limits.edges);

  const relatedTests: RelatedTest[] = [];
  for (const [file, parsed] of parsedFiles) {
    if (!isTestFile(file) || isTestSupportFile(file)) continue;
    const matchingTerms = normalizedTerms.filter(
      (term) =>
        parsed.compactPath.includes(term) ||
        parsed.symbols.some((symbol) => normalizeText(symbol) === term) ||
        normalizeText(parsed.contents).includes(term),
    );
    const importPath = shortestPath(file, graph, seedPaths, 3);
    const pathTerms = normalizedTerms.filter((term) => parsed.compactPath.includes(term));
    const bodyTerms = matchingTerms.filter((term) => !pathTerms.includes(term));
    const evidence: TestEvidence[] = [];
    let score = 0;
    if (importPath) {
      const distance = importPath.length - 1;
      const seed = relativePath(options.root, importPath[importPath.length - 1] ?? file);
      score = Math.max(score, distance === 1 ? 100 : distance === 2 ? 70 : 40);
      evidence.push({
        kind: 'import',
        seed,
        distance,
        path: importPath.map((item) => relativePath(options.root, item)),
      });
    }
    if (pathTerms.length > 0) {
      score += 35 + pathTerms.length;
      evidence.push({ kind: 'path', terms: pathTerms });
    }
    if (bodyTerms.length > 0) {
      score += Math.min(20, bodyTerms.length * 10);
      evidence.push({ kind: 'body', terms: bodyTerms });
    }
    if (score === 0) continue;
    relatedTests.push({
      path: parsed.relativePath,
      kind: testKind(file),
      score,
      relevance: score >= 70 ? 'strong' : score >= 35 ? 'medium' : 'weak',
      matchedTerms: matchingTerms,
      evidence,
    });
  }
  relatedTests.sort(
    (left, right) =>
      right.score - left.score ||
      left.kind.localeCompare(right.kind) ||
      left.path.localeCompare(right.path),
  );
  const selectedTests: RelatedTest[] = [];
  for (const kind of ['integration', 'unit', 'e2e'] as const) {
    selectedTests.push(
      ...relatedTests.filter((test) => test.kind === kind).slice(0, limits.testsPerKind),
    );
  }
  selectedTests.sort(
    (left, right) =>
      right.score - left.score ||
      left.kind.localeCompare(right.kind) ||
      left.path.localeCompare(right.path),
  );
  const testResult = truncate(selectedTests, limits.tests);
  const zeroHitTerms = normalizedTerms.filter(
    (term) =>
      ![...parsedFiles.values()].some(
        (parsed) => !isTestFile(parsed.path) && matchesTerm(parsed, term).length > 0,
      ),
  );
  const unresolvedTargetResult = truncate(unresolvedTargets, limits.diagnostics);
  const unresolvedImportResult = truncate(
    [...unresolvedImports].sort(
      (left, right) =>
        left.source.localeCompare(right.source) || left.specifier.localeCompare(right.specifier),
    ),
    limits.diagnostics,
  );
  const parseFailureResult = truncate(
    parseFailures.sort((left, right) => left.path.localeCompare(right.path)),
    limits.diagnostics,
  );
  const truncation: Truncation[] = [];
  const addTruncation = (collection: string, returned: number, omitted: number): void => {
    if (omitted > 0) truncation.push({ collection, returned, omitted });
  };
  addTruncation(
    'seeds',
    selectedCandidates.length,
    sortedCandidates.length - selectedCandidates.length,
  );
  addTruncation('lineageNodes', lineageNodeResult.returned.length, lineageNodeResult.omitted);
  addTruncation('lineageEdges', lineageEdgeResult.returned.length, lineageEdgeResult.omitted);
  addTruncation(
    'relatedTests',
    testResult.returned.length,
    relatedTests.length - testResult.returned.length,
  );
  addTruncation(
    'unresolvedTargets',
    unresolvedTargetResult.returned.length,
    unresolvedTargetResult.omitted,
  );
  addTruncation(
    'unresolvedImports',
    unresolvedImportResult.returned.length,
    unresolvedImportResult.omitted,
  );
  addTruncation('parseFailures', parseFailureResult.returned.length, parseFailureResult.omitted);

  const report = {
    schemaVersion: 2,
    query: {
      targets: options.targets,
      terms: options.terms,
      normalizedTerms,
      depth: options.depth,
      scope: directoryTargets.length > 0 ? 'directory' : 'explicit',
    },
    summary: {
      filesScanned: parsedFiles.size,
      productionCandidates: sortedCandidates.length,
      returnedSeeds: seeds.length,
      returnedNodes: lineageNodeResult.returned.length,
      returnedEdges: lineageEdgeResult.returned.length,
      returnedTests: testResult.returned.length,
      truncated: truncation.length > 0,
    },
    seeds,
    lineage: {
      nodes: lineageNodeResult.returned,
      edges: lineageEdgeResult.returned,
    },
    relatedTests: testResult.returned,
    diagnostics: {
      zeroHitTerms,
      unresolvedTargets: unresolvedTargetResult.returned,
      unresolvedImports: unresolvedImportResult.returned,
      parseFailures: parseFailureResult.returned,
      truncation,
    },
  };
  const serialized = `${JSON.stringify(report, null, 2)}\n`;
  if (options.output) {
    await fs.mkdir(path.dirname(options.output), { recursive: true });
    await fs.writeFile(options.output, serialized, 'utf8');
  } else {
    console.log(serialized);
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
