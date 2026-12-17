-- Spec 45: "gemini" meant "our server called the model"; with three providers that is the door, not the model.
ALTER TYPE "AIJobSource" RENAME VALUE 'gemini' TO 'in_app';
ALTER TABLE "AIGenerationJob" ALTER COLUMN "source" SET DEFAULT 'in_app';

CREATE TYPE "AIProvider" AS ENUM ('anthropic', 'gemini', 'google_tts', 'openai');

CREATE TYPE "AIProviderCallOutcome" AS ENUM ('ok', 'schema_invalid', 'refusal', 'max_tokens', 'rate_limited', 'server_error', 'timeout', 'client_error');

ALTER TABLE "AIGenerationJob" ADD COLUMN "provider" "AIProvider",
ADD COLUMN "model" TEXT;

CREATE TABLE "AIProviderCall" (
    "id" TEXT NOT NULL,
    "jobId" TEXT,
    "task" TEXT NOT NULL,
    "provider" "AIProvider" NOT NULL,
    "model" TEXT NOT NULL,
    "promptVersion" TEXT,
    "attempt" INTEGER NOT NULL DEFAULT 1,
    "fallbackFrom" "AIProvider",
    "inputTokens" INTEGER,
    "outputTokens" INTEGER,
    "estimatedCostUsd" DECIMAL(10,6),
    "latencyMs" INTEGER NOT NULL,
    "outcome" "AIProviderCallOutcome" NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AIProviderCall_pkey" PRIMARY KEY ("id")
);

-- A new, empty table: plain indexes and a validated key take no lock worth avoiding (backend.md §3).
CREATE INDEX "AIProviderCall_jobId_idx" ON "AIProviderCall"("jobId");

CREATE INDEX "AIProviderCall_provider_createdAt_idx" ON "AIProviderCall"("provider", "createdAt");

CREATE INDEX "AIProviderCall_task_createdAt_idx" ON "AIProviderCall"("task", "createdAt");

ALTER TABLE "AIProviderCall" ADD CONSTRAINT "AIProviderCall_jobId_fkey" FOREIGN KEY ("jobId") REFERENCES "AIGenerationJob"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "AIProviderCall" ENABLE ROW LEVEL SECURITY;
