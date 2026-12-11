import { afterEach, describe, expect, it, vi } from "vitest";

// Regression tests for the structured-output contract between the wrapped bash tool and
// codemode. Codemode resolves a script call to `structuredContent` only when the registered
// tool declares an `outputSchema`; the wrapper must therefore mirror the built-in delegate's
// schema (feature-detected at runtime) and return the delegate's result object unchanged.
// On runtimes whose built-in bash has no structured output, registration must stay as before.

const FAKE_OUTPUT_SCHEMA = {
  type: "object",
  properties: { output: { type: "string" }, exit_code: { type: "number" } },
};

type RegisteredTool = {
  name: string;
  outputSchema?: unknown;
  execute: (
    toolCallId: string,
    params: Record<string, unknown>,
    signal: undefined,
    onUpdate: undefined,
    ctx: { cwd: string },
  ) => Promise<unknown>;
};

function fakePi() {
  const tools: RegisteredTool[] = [];
  return {
    tools,
    pi: {
      registerTool(tool: RegisteredTool) {
        tools.push(tool);
      },
    } as any,
  };
}

async function loadBashModule() {
  vi.resetModules();
  return await import("../../src/bash");
}

describe("registerBashTool structured-output mirroring", () => {
  afterEach(() => {
    vi.doUnmock("@earendil-works/pi-coding-agent");
    vi.resetModules();
  });

  it("mirrors the delegate's outputSchema when the runtime declares one", async () => {
    vi.doMock("@earendil-works/pi-coding-agent", () => ({
      createBashTool: () => ({ outputSchema: FAKE_OUTPUT_SCHEMA }),
    }));
    const { registerBashTool } = await loadBashModule();
    const { tools, pi } = fakePi();
    registerBashTool(pi);
    expect(tools).toHaveLength(1);
    expect(tools[0].name).toBe("bash");
    expect(tools[0].outputSchema).toBe(FAKE_OUTPUT_SCHEMA);
  });

  it("does not add outputSchema when the delegate declares none", async () => {
    vi.doMock("@earendil-works/pi-coding-agent", () => ({
      createBashTool: () => ({ name: "bash" }),
    }));
    const { registerBashTool } = await loadBashModule();
    const { tools, pi } = fakePi();
    registerBashTool(pi);
    expect(tools[0].outputSchema).toBeUndefined();
    expect("outputSchema" in tools[0]).toBe(false);
  });

  it("returns the delegate's result object unchanged, structuredContent included", async () => {
    const delegateResult = {
      content: [{ type: "text", text: "Command exited with code 7" }],
      details: undefined,
      structuredContent: { output: "", exit_code: 7 },
      isError: true,
    };
    const executeSpy = vi.fn(async () => delegateResult);
    vi.doMock("@earendil-works/pi-coding-agent", () => ({
      createBashTool: () => ({ outputSchema: FAKE_OUTPUT_SCHEMA, execute: executeSpy }),
    }));
    const { registerBashTool } = await loadBashModule();
    const { tools, pi } = fakePi();
    registerBashTool(pi);
    const result = await tools[0].execute(
      "call-1",
      {
        command: "exit 7",
        timeout: 30,
        intent: "verify the nonzero result passes through unchanged",
        rationale: "not forwarded to the delegate",
      },
      undefined,
      undefined,
      { cwd: process.cwd() },
    );
    // Identity: the wrapper must not copy or spread the delegate's result.
    expect(result).toBe(delegateResult);
    expect(executeSpy).toHaveBeenCalledWith(
      "call-1",
      { command: "exit 7", timeout: 30 },
      undefined,
      undefined,
    );
  });

  it("rejects a call without intent before delegating", async () => {
    const { registerBashTool } = await loadBashModule();
    const { tools, pi } = fakePi();
    registerBashTool(pi);
    await expect(
      tools[0].execute(
        "call-2",
        { command: "echo hi" },
        undefined,
        undefined,
        { cwd: process.cwd() },
      ),
    ).rejects.toThrow(/intent/);
  });

  it("delegates execution to the built-in tool", async () => {
    const { registerBashTool } = await loadBashModule();
    const { tools, pi } = fakePi();
    registerBashTool(pi);
    const result = (await tools[0].execute(
      "call-3",
      { command: "echo pi-tool-intent-marker", intent: "verify delegation reaches the shell" },
      undefined,
      undefined,
      { cwd: process.cwd() },
    )) as { content: { type: string; text?: string }[] };
    expect(JSON.stringify(result.content)).toContain("pi-tool-intent-marker");
  });
});