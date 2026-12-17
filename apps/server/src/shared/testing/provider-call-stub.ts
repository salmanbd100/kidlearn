// The `aIProviderCall` delegate for suites that stub `config/prisma.js` (general.md §5, stub exception rule 1: stub
// state, not answers). Every provider call the router makes writes a row here, and the per-provider cap counts them,
// so a stubbed generator suite needs the table to exist; it holds rows a suite can assert on.

type CallRow = Record<string, unknown> & { id: string };

export function providerCallLedgerStub(rows: CallRow[] = []) {
  return {
    rows,
    create: async ({ data }: { data: Record<string, unknown> }) => {
      const row: CallRow = {
        id: `call-${rows.length + 1}`,
        createdAt: new Date(),
        ...data,
      };
      rows.push(row);
      return row;
    },
    count: async ({
      where,
    }: {
      where: { provider: string; task: { in: string[] } };
    }) =>
      rows.filter(
        (row) =>
          row.provider === where.provider &&
          where.task.in.includes(String(row.task)),
      ).length,
    updateMany: async ({
      where,
      data,
    }: {
      where: { id: { in: string[] }; outcome: string };
      data: Record<string, unknown>;
    }) => {
      const hit = rows.filter(
        (row) => where.id.in.includes(row.id) && row.outcome === where.outcome,
      );
      for (const row of hit) Object.assign(row, data);
      return { count: hit.length };
    },
  };
}
