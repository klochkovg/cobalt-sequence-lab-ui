/** Registered pipeline types (see api_description.md, "Registered pipelines"). */
import type { Pipeline } from './runs';

/** An item of `GET /pipelines` and the `POST /pipelines` response. */
export interface RegisteredPipeline extends Pipeline {
  /** When it was registered (whole seconds). */
  created_at: string;
  /** Name of the user who registered it; null without an account or once the user is removed. */
  created_by: string | null;
}

/** The `GET /pipelines/{name}/{version}` response. */
export interface PipelineWithDefinition extends RegisteredPipeline {
  /** The YAML text, byte for byte as registered. */
  definition: string;
}

/** Path of a registered pipeline: its page, and (under /api) its endpoint. */
export function pipelinePath(name: string, version: string): string {
  return `/pipelines/${encodeURIComponent(name)}/${encodeURIComponent(version)}`;
}
