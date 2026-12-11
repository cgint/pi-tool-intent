import { type ThemeColor } from "@earendil-works/pi-coding-agent";
import type { ExtensionAPI, ToolDefinition } from "@earendil-works/pi-coding-agent";
import { createBashTool } from "@earendil-works/pi-coding-agent";
import { Text } from "@earendil-works/pi-tui";
import { type TSchema, Type } from "@sinclair/typebox";
import { readFileSync } from "fs";
import { INVESTIGATIVE_INTENT_GUIDELINE } from "./prompt-guidelines";

const BASH_DESC = readFileSync(
  new URL("../tool-descriptions/bash.md", import.meta.url),
  "utf-8",
).trim();

const BASH_PROMPT_SNIPPET = readFileSync(
  new URL("../tool-descriptions/bash-snippet.md", import.meta.url),
  "utf-8",
).trim();

export const bashToolSchema = Type.Object(
  {
    command: Type.String({
      description: "Shell command to execute",
    }),
    timeout: Type.Optional(Type.Number({
      description: "Timeout in milliseconds",
    })),
    intent: Type.String({
      minLength: 1,
      description: "MANDATORY. Concise semantic goal. For investigation, name the claim/uncertainty being tested and the observation that would change the conclusion. Omission causes rejection.",
    }),
    rationale: Type.Optional(Type.String({
      minLength: 1,
      description: "Optional. One-sentence pointer to the evidence/source that triggered this command (e.g. a failing test, a spec section, a file:line, or the user's request). Omit when the trigger is the immediately preceding context.",
    })),
  },
  { additionalProperties: false },
);

type BashRequestParams = {
  command: string;
  timeout?: number;
  intent: string;
  rationale?: string;
};

export function assertBashRequest(request: unknown): asserts request is BashRequestParams {
  if (typeof request !== "object" || request === null || Array.isArray(request)) {
    throw new Error("Bash request must be an object.");
  }
  const candidate = request as Record<string, unknown>;
  if (typeof candidate.command !== "string" || candidate.command.length === 0) {
    throw new Error('Bash request requires a non-empty "command" string.');
  }
  if (typeof candidate.intent !== "string" || candidate.intent.length === 0) {
    throw new Error('Bash request requires a non-empty "intent" string.');
  }
  if (candidate.rationale !== undefined && (typeof candidate.rationale !== "string" || candidate.rationale.length === 0)) {
    throw new Error('Bash request "rationale" must be a non-empty string when provided.');
  }
}

function formatBashProvenance(
  args: Partial<BashRequestParams> | undefined,
  theme: { bold: (text: string) => string; fg: (color: ThemeColor, text: string) => string },
): string | undefined {
  if (!args) return undefined;

  const intent = typeof args.intent === "string" ? args.intent : undefined;
  const rationale = typeof args.rationale === "string" ? args.rationale : undefined;

  if (intent === undefined && rationale === undefined) {
    return undefined;
  }

  const lines: string[] = [];
  if (intent !== undefined) lines.push(`  Intent: ${intent}`);
  if (rationale !== undefined) lines.push(`  Rationale: ${rationale}`);

  return `${theme.fg("toolOutput", theme.bold("Bash provenance:"))}\n${lines.join("\n")}\n--------------`;
}

function formatBashCall(
  args: Partial<BashRequestParams> | undefined,
  theme: { bold: (text: string) => string; fg: (color: ThemeColor, text: string) => string },
): string {
  const command = args?.command;
  const cmdDisplay = typeof command === "string" && command.length > 0
    ? theme.fg("toolOutput", command)
    : theme.fg("toolOutput", "...");
  let text = `${theme.fg("toolTitle", theme.bold("bash"))} ${cmdDisplay}`;

  const provenance = formatBashProvenance(args, theme);
  if (provenance) {
    text += `\n\n${provenance}`;
  }

  return text;
}

/**
 * Codemode resolves a script call to `structuredContent` only when the registered tool declares
 * an `outputSchema`; otherwise it resolves to text. The wrapper mirrors the built-in bash's
 * schema (see registerBashTool) and returns the delegate's result unchanged, so codemode scripts
 * get structured results (`exit_code`, `output`, ...) including non-zero exits. Runtimes without
 * structured-output support declare no schema; behavior there is unchanged.
 */
type BashToolDefinition = ToolDefinition<typeof bashToolSchema> & {
  renderShell?: "default" | "self";
};

const bashToolDefinition: BashToolDefinition = {
  name: "bash",
  label: "Bash",
  description: BASH_DESC,
  parameters: bashToolSchema,
  promptSnippet: BASH_PROMPT_SNIPPET,
  promptGuidelines: [INVESTIGATIVE_INTENT_GUIDELINE],
  renderShell: "default",

  renderCall(args, theme, context) {
    const text = context.lastComponent instanceof Text
      ? context.lastComponent
      : new Text("", 0, 0);
    text.setText(formatBashCall(args, theme));
    return text;
  },

  async execute(toolCallId, params, signal, onUpdate, ctx) {
    assertBashRequest(params);
    const builtinBash = createBashTool(ctx.cwd);
    return builtinBash.execute(
      toolCallId,
      { command: params.command, timeout: params.timeout },
      signal,
      onUpdate,
    );
  },
};

export function registerBashTool(pi: ExtensionAPI): void {
  const definition: BashToolDefinition = { ...bashToolDefinition };
  // Feature detection is the contract: createBashTool is the probe; older Pi declares no
  // outputSchema, leaving it unset there. AgentTool types it as `object`; at runtime it is a
  // TypeBox schema.
  const { outputSchema } = createBashTool(".");
  if (outputSchema !== undefined) {
    definition.outputSchema = outputSchema as TSchema;
  }
  pi.registerTool(definition);
}
