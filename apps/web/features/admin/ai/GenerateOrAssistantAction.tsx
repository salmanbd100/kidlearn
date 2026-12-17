"use client";

import type { AiCapabilities } from "@kidlearn/types";
import { Button } from "@kidlearn/ui";
import { Bot } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { ADMIN_ROUTES } from "@/features/admin/shell/admin-routes";

/**
 * A Generate button, or — once the server says no provider can write this — a link to the AI assistants page
 * when MCP is on, and nothing when it is not. Shown as-is while capabilities are still loading (`undefined`).
 * Takes the capabilities rather than reading them: the context lives in the `(admin)` route group, and a feature does
 * not import from `app/`.
 */
export function GenerateOrAssistantAction({
  capabilities,
  task,
  children,
}: {
  capabilities: AiCapabilities | undefined;
  task: keyof AiCapabilities["text"];
  children: ReactNode;
}) {
  if (capabilities?.text[task] !== false) return <>{children}</>;
  if (!capabilities.mcp.enabled) return null;

  return (
    <Button asChild variant="outline">
      <Link href={ADMIN_ROUTES.aiAssistants}>
        <Bot aria-hidden="true" className="size-4!" />
        Write with your AI assistant
      </Link>
    </Button>
  );
}
