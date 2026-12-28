import { describe, expect, it } from "vitest";
import { type CallRecorder, createCallBuffer } from "./call-buffer.js";
import type { ProviderCallRecord } from "./record-call.js";

const CALL: ProviderCallRecord = {
  task: "review",
  provider: "openai",
  model: "m",
  attempt: 1,
  latencyMs: 1,
  outcome: "ok",
};

function target() {
  const written: ProviderCallRecord[] = [];
  const recorder: CallRecorder = {
    record: async (record) => {
      written.push(record);
      return `row-${written.length}`;
    },
    markSchemaInvalid: async () => {},
  };
  return { written, recorder };
}

describe("the call buffer", () => {
  it("writes nothing until flushed, then links every call to the job", async () => {
    const { written, recorder } = target();
    const buffer = createCallBuffer(recorder);
    const first = await buffer.record(CALL);
    await buffer.record({ ...CALL, attempt: 2 });
    await buffer.markSchemaInvalid([first ?? ""]);
    expect(written).toEqual([]);

    await buffer.flush("job-1");

    expect(written).toEqual([
      { ...CALL, outcome: "schema_invalid", jobId: "job-1" },
      { ...CALL, attempt: 2, jobId: "job-1" },
    ]);
  });

  it("still writes the calls when no job was, and passes a late call straight through", async () => {
    const { written, recorder } = target();
    const buffer = createCallBuffer(recorder);
    await buffer.record(CALL);
    await buffer.flush();
    await buffer.record({ ...CALL, outcome: "timeout" });

    expect(written).toEqual([CALL, { ...CALL, outcome: "timeout" }]);
  });
});
