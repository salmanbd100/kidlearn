import type { AiCapabilities } from "@kidlearn/types";
import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { ADMIN_ROUTES } from "@/features/admin/shell/admin-routes";
import { GenerateOrAssistantAction } from "./GenerateOrAssistantAction";

const capabilities: { value: AiCapabilities | undefined } = {
  value: undefined,
};

const BASE: AiCapabilities = {
  text: { lesson: true, story: true, quiz: true },
  image: true,
  narration: true,
  providers: [{ id: "gemini", configured: true }],
  mcp: {
    enabled: true,
    oauth: false,
    url: "https://api.test/mcp",
    draftsPerDay: 30,
  },
};

function renderAction() {
  render(
    <GenerateOrAssistantAction capabilities={capabilities.value} task="lesson">
      <button type="button">Generate lesson</button>
    </GenerateOrAssistantAction>,
  );
}

beforeEach(() => {
  capabilities.value = undefined;
});

describe("GenerateOrAssistantAction", () => {
  it("keeps the Generate button while capabilities are still loading", () => {
    renderAction();
    expect(
      screen.getByRole("button", { name: "Generate lesson" }),
    ).toBeInTheDocument();
  });

  it("keeps the Generate button when a provider can write lessons", () => {
    capabilities.value = BASE;
    renderAction();
    expect(
      screen.getByRole("button", { name: "Generate lesson" }),
    ).toBeInTheDocument();
  });

  it("swaps it for the AI assistants page when no provider can and MCP is on", () => {
    capabilities.value = { ...BASE, text: { ...BASE.text, lesson: false } };
    renderAction();

    expect(
      screen.queryByRole("button", { name: "Generate lesson" }),
    ).toBeNull();
    expect(
      screen.getByRole("link", { name: /Write with your AI assistant/ }),
    ).toHaveAttribute("href", ADMIN_ROUTES.aiAssistants);
  });

  it("reads the capability of its own task", () => {
    capabilities.value = { ...BASE, text: { ...BASE.text, story: false } };
    renderAction();

    expect(
      screen.getByRole("button", { name: "Generate lesson" }),
    ).toBeInTheDocument();
  });

  it("shows nothing when neither is available, rather than a button that only 503s", () => {
    capabilities.value = {
      ...BASE,
      text: { ...BASE.text, lesson: false },
      mcp: { ...BASE.mcp, enabled: false, url: null },
    };
    renderAction();

    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.queryByRole("link")).toBeNull();
  });
});
