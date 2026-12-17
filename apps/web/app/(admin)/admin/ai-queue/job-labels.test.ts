import { describe, expect, it } from "vitest";
import { provenanceLabel } from "./job-labels";

const IN_APP = {
  source: "in_app",
  client: null,
  requestedBy: null,
  provider: null,
  model: null,
} as const;

const MCP = { provider: null, model: null } as const;

describe("provenanceLabel", () => {
  it("names the MCP client as self-reported, and who asked", () => {
    expect(
      provenanceLabel({
        ...MCP,
        source: "mcp",
        client: { name: "claude-code", version: "2.1.0" },
        requestedBy: "Ayesha",
      }),
    ).toBe(
      "Written by claude-code 2.1.0 (self-reported) via MCP · requested by Ayesha",
    );
  });

  it("names the provider and model that wrote an in-app job, without a requester it never recorded", () => {
    expect(
      provenanceLabel({
        ...IN_APP,
        provider: "anthropic",
        model: "claude-sonnet-5-5",
      }),
    ).toBe("Generated in KidLearn by Claude (claude-sonnet-5-5)");
  });

  it("names no provider for an in-app job that none answered", () => {
    expect(provenanceLabel({ ...IN_APP, requestedBy: "Ayesha" })).toBe(
      "Generated in KidLearn · requested by Ayesha",
    );
  });

  it("does not let an MCP client pass itself off as Gemini", () => {
    expect(
      provenanceLabel({
        ...MCP,
        source: "mcp",
        client: { name: "Gemini", version: null },
        requestedBy: null,
      }),
    ).toBe("Written by Gemini (self-reported) via MCP");
  });

  it("does not invent a client name the assistant never sent", () => {
    expect(
      provenanceLabel({
        ...MCP,
        source: "mcp",
        client: null,
        requestedBy: "Ayesha",
      }),
    ).toBe("Written by an AI assistant via MCP · requested by Ayesha");
  });
});
