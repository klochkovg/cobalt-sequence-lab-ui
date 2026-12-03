// Registered pipelines for the mock Cobalt API: seed definitions and a light definition check.
//
// The real server keeps each registered pipeline as a row of its database plus the definition
// file, stored byte for byte. The mock keeps them in memory for the life of the process.
//
// The mock has no YAML parser (it stays dependency-free). `parseDefinition` reads only what the
// endpoints need, the `pipeline:` header, and checks the main rules: allowed top-level keys,
// `schema_version: 1`, a name and version usable as directory names, at least one task. It does
// not resolve `${...}` references or look for dependency cycles, and its messages only follow
// the server's style (`<path>: <message>`).

export class PipelineError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const TOP_LEVEL_KEYS = ['schema_version', 'pipeline', 'params', 'inputs', 'tasks', 'outputs'];
const HEADER_KEYS = ['name', 'version', 'description'];

/** Letters, digits, `.`, `_` and `-`, starting with a letter or digit, at most 100 characters. */
const DIRECTORY_NAME = /^[A-Za-z0-9][A-Za-z0-9._-]{0,99}$/;

const FOLD_DEFINITION = `schema_version: 1                # lets you evolve the format

pipeline:
  name: fold-rna-from-fasta
  version: 0.1.0
  description: Inspect, validate, normalize, then fold each sequence.

params:
  min_length: {type: int, default: 20}
  temperature: {type: float, default: 37.0}

inputs:
  sequences: {type: fasta}

tasks:
  validate:
    type: validate
    inputs: {file: "\${inputs.sequences}"}
    params: {min_length: "\${params.min_length}"}
  normalize:
    type: normalize
    inputs:
      file: "\${inputs.sequences}"
      qc: "\${tasks.validate.outputs.report}"
  fold:
    type: fold_rna
    adapter: viennarna
    inputs: {sequences: "\${tasks.normalize.outputs.fasta}"}
    params: {temperature: "\${params.temperature}"}
    container: quay.io/biocontainers/viennarna:2.6.4--py310pl5321h6cc9453_0
    resources: {cpus: 2, memory: 4GB}
    scatter: record

outputs:
  structures: "\${tasks.fold.outputs.structures}"
`;

const QC_DEFINITION = `schema_version: 1

pipeline:
  name: qc-report
  version: 1.2.0
  description: Inspect and validate a file, then tabulate per-record statistics.

inputs:
  file: {type: sequences}

tasks:
  inspect:
    type: inspect
    inputs: {file: "\${inputs.file}"}
  validate:
    type: validate
    inputs: {file: "\${inputs.file}", report: "\${tasks.inspect.outputs.report}"}
  stats:
    type: stats
    inputs: {file: "\${inputs.file}", qc: "\${tasks.validate.outputs.report}"}

outputs:
  table: "\${tasks.stats.outputs.table}"
`;

/** Registered pipelines the mock starts with (same name and version as the seed runs' pipelines). */
export const SEED_PIPELINES = [
  { definition: FOLD_DEFINITION, created_at: '2026-11-18T09:12:40Z', created_by: 'lab user' },
  { definition: QC_DEFINITION, created_at: '2026-11-17T16:03:05Z', created_by: null },
].map((seed) => ({ ...parseDefinition(seed.definition), ...seed }));

/** Drop a trailing ` # comment` (a `#` after whitespace, outside quotes). */
function stripComment(line) {
  let quote = null;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (quote) {
      if (c === quote) quote = null;
    } else if (c === '"' || c === "'") {
      quote = c;
    } else if (c === '#' && (i === 0 || /\s/.test(line[i - 1]))) {
      return line.slice(0, i);
    }
  }
  return line;
}

function unquote(value) {
  const v = value.trim();
  if (v.length >= 2 && (v[0] === '"' || v[0] === "'") && v.at(-1) === v[0]) return v.slice(1, -1);
  return v;
}

/** Parse a one-line flow mapping `{a: 1, b: x}` into [key, raw value] pairs (no nesting). */
function flowMapping(text, path) {
  const inner = text.trim().slice(1, -1).trim();
  if (inner === '') return [];
  return inner.split(',').map((part) => {
    const at = part.indexOf(':');
    if (at < 0) throw new PipelineError(422, `invalid YAML: ${path}: expected 'key: value'`);
    return [part.slice(0, at).trim(), part.slice(at + 1).trim()];
  });
}

/**
 * Read a definition's header and check the main rules.
 * @returns {{ name: string, version: string, description: string }}
 * @throws {PipelineError} 422 with a string message
 */
export function parseDefinition(text) {
  if (/^\t/m.test(text)) {
    throw new PipelineError(422, "invalid YAML: found character '\\t' that cannot start any token");
  }
  const lines = text.split(/\r?\n/).map(stripComment);

  // Top-level keys with their inline value and their indented block.
  const top = new Map();
  let current = null;
  for (const line of lines) {
    if (line.trim() === '' || line.trim() === '---') continue;
    if (/^\S/.test(line)) {
      const match = /^([^\s:][^:]*):(?:\s+(.*))?$/.exec(line.trimEnd());
      if (!match) {
        throw new PipelineError(422, 'definition: expected a mapping at the top level');
      }
      const key = match[1].trim();
      if (!TOP_LEVEL_KEYS.includes(key)) throw new PipelineError(422, `${key}: unknown key`);
      if (top.has(key)) throw new PipelineError(422, `invalid YAML: duplicate key '${key}'`);
      current = { inline: (match[2] ?? '').trim(), block: [] };
      top.set(key, current);
    } else if (current) {
      current.block.push(line);
    } else {
      throw new PipelineError(422, 'definition: expected a mapping at the top level');
    }
  }

  const schema = top.get('schema_version');
  if (!schema) throw new PipelineError(422, 'schema_version: required');
  if (unquote(schema.inline) !== '1') {
    throw new PipelineError(
      422,
      `schema_version: unsupported version ${schema.inline || 'null'} (only 1 is supported)`,
    );
  }

  const header = top.get('pipeline');
  if (!header) throw new PipelineError(422, 'pipeline: required');
  let entries;
  if (header.inline.startsWith('{')) {
    entries = flowMapping(header.inline, 'pipeline');
  } else if (header.inline !== '') {
    throw new PipelineError(422, 'pipeline: expected a mapping');
  } else {
    // Keys at the block's first indentation level.
    const indent = Math.min(...header.block.map((l) => /^\s*/.exec(l)[0].length));
    entries = header.block
      .filter((l) => /^\s*/.exec(l)[0].length === indent)
      .map((l) => {
        const at = l.indexOf(':');
        if (at < 0) throw new PipelineError(422, "invalid YAML: pipeline: expected 'key: value'");
        return [l.slice(0, at).trim(), l.slice(at + 1).trim()];
      });
  }
  const fields = {};
  for (const [key, value] of entries) {
    if (!HEADER_KEYS.includes(key)) throw new PipelineError(422, `pipeline.${key}: unknown key`);
    fields[key] = unquote(value);
  }
  for (const key of ['name', 'version']) {
    if (!fields[key]) throw new PipelineError(422, `pipeline.${key}: required`);
    if (!DIRECTORY_NAME.test(fields[key])) {
      throw new PipelineError(
        422,
        `invalid pipeline ${key} '${fields[key]}': use letters, digits, '.', '_' and '-', ` +
          'starting with a letter or digit, at most 100 characters',
      );
    }
  }

  const tasks = top.get('tasks');
  if (!tasks) throw new PipelineError(422, 'tasks: required');
  const noTasks = tasks.inline.startsWith('{')
    ? flowMapping(tasks.inline, 'tasks').length === 0
    : tasks.block.length === 0;
  if (noTasks) throw new PipelineError(422, 'tasks: at least one task is required');

  return { name: fields.name, version: fields.version, description: fields.description ?? '' };
}

const keyOf = (name, version) => `${name} ${version}`;

/** A store of registered pipelines, keyed by name and version. */
export class PipelineStore {
  constructor(pipelines = SEED_PIPELINES) {
    this.items = new Map(pipelines.map((p) => [keyOf(p.name, p.version), { ...p }]));
  }

  /** All pipelines without their definition, by name, then version (as text). */
  list() {
    return [...this.items.values()]
      .sort((a, b) =>
        a.name === b.name ? compareText(a.version, b.version) : compareText(a.name, b.name),
      )
      .map(summary);
  }

  /** One pipeline with its definition, or undefined. */
  get(name, version) {
    const item = this.items.get(keyOf(name, version));
    return item ? { ...summary(item), definition: item.definition } : undefined;
  }

  /**
   * Register a definition. Returns the pipeline without its definition.
   * @throws {PipelineError} 422 for an invalid definition, 409 for a registered version
   */
  add(definition, createdBy = null) {
    const header = parseDefinition(definition);
    const key = keyOf(header.name, header.version);
    if (this.items.has(key)) {
      throw new PipelineError(409, `pipeline already exists: ${header.name} ${header.version}`);
    }
    const item = {
      ...header,
      definition,
      created_at: new Date().toISOString().replace(/\.\d+Z$/, 'Z'),
      created_by: createdBy,
    };
    this.items.set(key, item);
    return summary(item);
  }
}

const compareText = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

function summary({ name, version, description, created_at, created_by }) {
  return { name, version, description, created_at, created_by };
}
