import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { localDev, routeAuth, vercelOidc } from "eve/channels/auth";
import { afterEach, describe, expect, it, vi } from "vitest";
import { sitesAuth } from "../agent/lib/sites-auth";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const auth = [sitesAuth, vercelOidc(), localDev()];

function request(username = "boardroom-sites", password = "test-service-password") {
  return new Request("https://boardroom.example/eve/v1/info", {
    headers: { authorization: `Basic ${Buffer.from(`${username}:${password}`).toString("base64")}` },
  });
}

function production() {
  vi.stubEnv("EVE_DEV", "");
  vi.stubEnv("VERCEL", "1");
  vi.stubEnv("VERCEL_ENV", "production");
  vi.stubEnv("BOARDROOM_EVE_PASSWORD", "test-service-password");
}

afterEach(() => vi.unstubAllEnvs());

describe("Eve Sites service authentication", () => {
  it("accepts the configured service credential in production", async () => {
    production();
    expect(await routeAuth(request(), auth)).toMatchObject({
      authenticator: "http-basic",
      principalId: "boardroom-sites",
    });
  });

  it.each([undefined, "", "   "])("fails closed when the configured password is %s", async (password) => {
    production();
    vi.stubEnv("BOARDROOM_EVE_PASSWORD", password);
    const response = await routeAuth(request("boardroom-sites", password ?? ""), auth);
    expect(response).toBeInstanceOf(Response);
    expect((response as Response).status).toBe(401);
    expect(await (response as Response).json()).toMatchObject({
      code: "boardroom_sites_auth_not_configured",
    });
  });

  it.each([
    ["wrong-user", "test-service-password"],
    ["boardroom-sites", "wrong-password"],
    ["boardroom-sites", ""],
  ])("rejects invalid credentials for %s", async (username, password) => {
    production();
    const response = await routeAuth(request(username, password), auth);
    expect((response as Response).status).toBe(401);
  });

  it("rejects anonymous production requests and advertises both supported schemes", async () => {
    production();
    const response = await routeAuth(new Request("https://boardroom.example/eve/v1/info"), auth);
    expect((response as Response).status).toBe(401);
    expect((response as Response).headers.get("www-authenticate")).toContain("Basic");
    expect((response as Response).headers.get("www-authenticate")).toContain("Bearer");
  });

  it("does not let an explicit invalid Basic credential fall through to local development", async () => {
    production();
    vi.stubEnv("EVE_DEV", "1");
    vi.stubEnv("VERCEL_ENV", "development");
    const response = await routeAuth(request("boardroom-sites", "wrong-password"), auth);
    expect((response as Response).status).toBe(401);
    expect(await routeAuth(new Request("http://localhost/eve/v1/info"), auth)).toMatchObject({
      authenticator: "local-dev",
    });
  });

  it("reads rotated credentials at request time", async () => {
    production();
    vi.stubEnv("BOARDROOM_EVE_PASSWORD", "rotated-test-password");
    expect((await routeAuth(request(), auth) as Response).status).toBe(401);
    expect(await routeAuth(request("boardroom-sites", "rotated-test-password"), auth)).toMatchObject({
      principalId: "boardroom-sites",
    });
  });
});

describe("Eve agent provider contract", () => {
  const agentPaths = [
    "agent/agent.ts",
    ...readdirSync(path.join(root, "agent/subagents")).map((id) => `agent/subagents/${id}/agent.ts`),
  ];

  it.each(agentPaths)("uses direct OpenAI Luna with low reasoning in %s", (agentPath) => {
    const source = readFileSync(path.join(root, agentPath), "utf8");
    expect(source).toContain('import { openai } from "@ai-sdk/openai"');
    expect(source).toContain('model: openai("gpt-5.6-luna")');
    expect(source).toContain('reasoning: "low"');
    expect(source).toContain("defineAgent(");
    expect(source).not.toMatch(/model:\s*["']/);
    if (agentPath !== "agent/agent.ts") expect(source).toContain("description:");
  });

  it("leaves child payload parsing to the correlated lifecycle reader", () => {
    const instructions = readFileSync(path.join(root, "agent/instructions.md"), "utf8");
    const proxy = readFileSync(path.join(root, "site/app/api/board-turn/route.ts"), "utf8");
    expect(instructions).toContain("BOARDROOM_DELEGATION_COMPLETE");
    expect(instructions).toContain("reads the completed child's structured result");
    expect(instructions).toContain("exactly one valid child completes");
    expect(proxy).toContain("await readEveResult(");
  });
});

describe("Eve boardroom tool restrictions", () => {
  const agentRoots = [
    "agent",
    ...readdirSync(path.join(root, "agent/subagents")).map((id) => `agent/subagents/${id}`),
  ];
  const disabledTools = [
    "bash", "read_file", "write_file", "web_fetch",
    "web_search", "todo", "ask_question", "load_skill",
  ];

  it("uses Eve's removal sentinel and keeps root-copy delegation disabled", () => {
    const sentinel = readFileSync(path.join(root, "agent/lib/disabled-tool.ts"), "utf8");
    expect(sentinel).toContain('import { disableTool } from "eve/tools"');
    expect(sentinel).toContain("export default disableTool()");
    const rootCopy = readFileSync(path.join(root, "agent/tools/agent.ts"), "utf8");
    expect(rootCopy).toContain("export default disableTool()");
  });

  it.each(agentRoots)("removes shell, filesystem, web, planning, input, and skill tools from %s", (agentRoot) => {
    const sharedModule = agentRoot === "agent" ? "../lib/disabled-tool" : "../../../lib/disabled-tool";
    const toolRoot = path.join(root, agentRoot, "tools");
    expect(readdirSync(toolRoot).sort()).toEqual([
      ...disabledTools.map((name) => `${name}.ts`),
      ...(agentRoot === "agent" ? ["agent.ts"] : []),
    ].sort());
    for (const tool of disabledTools) {
      expect(readFileSync(path.join(toolRoot, `${tool}.ts`), "utf8").trim()).toBe(
        `export { default } from "${sharedModule}";`,
      );
    }
  });
});
