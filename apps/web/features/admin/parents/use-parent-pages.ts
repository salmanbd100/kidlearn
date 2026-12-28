import type { AdminParent } from "@kidlearn/types";
import { useCallback, useEffect, useRef, useState } from "react";
import { fetchParents } from "@/features/admin/api/admin-api";

/** The parents list a page at a time, for one search. */
export function useParentPages(search: string) {
  const [parents, setParents] = useState<AdminParent[]>([]);
  const [total, setTotal] = useState(0);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "error">(
    "loading",
  );
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [hasMoreFailed, setHasMoreFailed] = useState(false);
  const [reloads, setReloads] = useState(0);
  // An answer that lands after the search changed belongs to the old list; this is how it knows.
  const listKey = useRef("");

  useEffect(() => {
    const key = `${reloads}|${search}`;
    listKey.current = key;
    setStatus("loading");
    setIsLoadingMore(false);
    setHasMoreFailed(false);

    void fetchParents({ q: search || undefined }).then((result) => {
      if (listKey.current !== key) return;
      if (!result.ok) {
        setStatus("error");
        return;
      }
      setParents(result.data.parents);
      setTotal(result.data.total);
      setNextCursor(result.data.nextCursor);
      setStatus("ready");
    });
  }, [search, reloads]);

  const loadMore = useCallback(async () => {
    if (nextCursor === null || isLoadingMore) return;
    const key = listKey.current;
    setIsLoadingMore(true);
    setHasMoreFailed(false);

    const result = await fetchParents({
      q: search || undefined,
      before: nextCursor,
    });

    if (listKey.current !== key) return;
    setIsLoadingMore(false);
    if (!result.ok) {
      setHasMoreFailed(true);
      return;
    }
    setParents((current) => [...current, ...result.data.parents]);
    setTotal(result.data.total);
    setNextCursor(result.data.nextCursor);
  }, [nextCursor, isLoadingMore, search]);

  const reload = useCallback(() => setReloads((count) => count + 1), []);

  return {
    parents,
    total,
    status,
    hasMore: nextCursor !== null,
    isLoadingMore,
    hasMoreFailed,
    loadMore,
    reload,
  };
}
