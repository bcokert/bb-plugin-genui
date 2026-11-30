import { createFakePluginHost } from "@get-bb/plugin-sdk/testing";
import { describe, expect, it } from "vitest";
import plugin from "./server";

describe("the plugin's settings", () => {
  it("lists Animations, on by default, beside Web lookups", async () => {
    const host = createFakePluginHost({ pluginId: "genui" });
    await plugin(host.bb);
    expect(host.harness.registrations.settingsDescriptors).toMatchObject({
      animations: { type: "boolean", label: "Animations", default: true },
      webLookups: { type: "boolean", label: "Web lookups", default: true },
    });
  });
});

describe("which threads get the Inline UI instructions", () => {
  const base = {
    pluginMetadata: {},
    thread: { id: "t1", title: null, parentThreadId: null, sourceThreadId: null },
    project: { id: "p", kind: "standard" as const, name: "p", gitRemoteUrl: null },
    environment: { id: "e", name: null, path: null, branchName: null, workspaceProvisionType: null },
    host: { id: "h", name: "h" },
    provider: { id: "claude-code", model: "m", capabilities: { supportsNativeUserQuestion: false } },
    origin: { kind: null, pluginId: null },
  };
  async function resolve(over: Record<string, unknown>) {
    const host = createFakePluginHost({ pluginId: "genui" });
    await plugin(host.bb);
    return host.harness.resolveAgentConfiguration({ ...base, ...over } as never);
  }
  const gets = (r: { instructions: string | null }) => (r.instructions ?? "").includes("# Inline UI");

  it("gives them to a top-level thread", async () => {
    expect(gets(await resolve({}))).toBe(true);
  });
  it("gives them to a thread another agent spawned (parent, no origin plugin)", async () => {
    expect(gets(await resolve({ thread: { ...base.thread, parentThreadId: "parent" } }))).toBe(true);
  });
  it("gives them to an automation thread", async () => {
    expect(gets(await resolve({ origin: { kind: null, pluginId: "automations" } }))).toBe(true);
  });
  it("gives them to a side chat", async () => {
    expect(gets(await resolve({ origin: { kind: "fork", pluginId: "side-chat" } }))).toBe(true);
  });
  it("gives them to a `bb genui ask` thread (audience person)", async () => {
    const r = await resolve({ pluginMetadata: { audience: "person" }, thread: { ...base.thread, parentThreadId: "parent" } });
    expect(gets(r)).toBe(true);
  });
  it("withholds them from a workflow thread", async () => {
    const r = await resolve({ thread: { ...base.thread, parentThreadId: "parent" }, origin: { kind: null, pluginId: "workflows" } });
    expect(r.tools).toEqual([]);
    expect(gets(r)).toBe(false);
  });
});
