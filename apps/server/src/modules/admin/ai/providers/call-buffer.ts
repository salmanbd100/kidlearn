import {
  markCallsSchemaInvalid,
  type ProviderCallRecord,
  recordProviderCall,
} from "./record-call.js";

/** Where a caller's `AIProviderCall` rows go. */
export interface CallRecorder {
  record(record: ProviderCallRecord): Promise<string | undefined>;
  markSchemaInvalid(callIds: readonly string[]): Promise<void>;
}

export const ledger: CallRecorder = {
  record: (record) => recordProviderCall(record),
  markSchemaInvalid: (callIds) => markCallsSchemaInvalid(callIds),
};

export interface CallBuffer extends CallRecorder {
  /** Writes what was held, linked to `jobId` when a job was written; calls that answer later go straight through. */
  flush(jobId?: string): Promise<void>;
}

/**
 * Holds calls made before their job row exists, because the ledger's `jobId` is a foreign key (spec 47 Req. 3).
 * Flush it whether or not the job was written: the provider metered the request either way (FR-AI-14).
 */
export function createCallBuffer(target: CallRecorder = ledger): CallBuffer {
  const held = new Map<string, ProviderCallRecord>();
  let flushed: { jobId?: string } | undefined;

  return {
    async record(record) {
      // A call the review stopped waiting for answers after the flush.
      if (flushed !== undefined)
        return target.record({ ...record, ...flushed });
      const id = `held-${held.size + 1}`;
      held.set(id, record);
      return id;
    },
    async markSchemaInvalid(callIds) {
      for (const id of callIds) {
        const record = held.get(id);
        if (record?.outcome === "ok") {
          held.set(id, { ...record, outcome: "schema_invalid" });
        }
      }
    },
    async flush(jobId) {
      flushed = jobId === undefined ? {} : { jobId };
      const records = [...held.values()];
      held.clear();
      for (const record of records) {
        await target.record({ ...record, ...flushed });
      }
    },
  };
}
