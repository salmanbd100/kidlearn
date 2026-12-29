"use client";

import type { AssetKind, Locale, MediaAsset } from "@kidlearn/types";
import { Button } from "@kidlearn/ui";
import Image from "next/image";
import { useMediaPages } from "@/features/admin/media/use-media-pages";
import { LoadingState } from "@/shared/components/LoadingState";

/** Files already uploaded, newest first, for using one again. */
export function MediaLibraryPanel({
  id,
  kind,
  language,
  onPick,
}: {
  id: string;
  kind: AssetKind;
  language?: Locale;
  onPick: (asset: MediaAsset) => void;
}) {
  const { assets, status, hasMore, isLoadingMore, loadMore, reload } =
    useMediaPages({ kind, ...(language ? { language } : {}) });

  return (
    <section
      id={id}
      aria-label="Earlier uploads"
      className="flex max-h-80 flex-col gap-3 overflow-y-auto rounded-(--radius) border border-border bg-muted/40 p-3"
    >
      {status === "loading" ? (
        <LoadingState label="Loading earlier uploads…" />
      ) : status === "error" ? (
        <div className="flex flex-wrap items-center gap-3">
          <p role="alert" className="text-destructive text-sm">
            The earlier uploads could not be loaded.
          </p>
          <Button type="button" variant="outline" size="sm" onClick={reload}>
            Try again
          </Button>
        </div>
      ) : assets.length === 0 ? (
        <p className="text-muted-foreground text-sm">
          Nothing uploaded yet. Upload a file to start.
        </p>
      ) : kind === "image" ? (
        <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-5">
          {assets.map((asset) => (
            <li key={asset.id}>
              <button
                type="button"
                aria-label={`Use ${assetLabel(asset)}`}
                title={assetLabel(asset)}
                onClick={() => onPick(asset)}
                className="focus-ring block w-full overflow-hidden rounded-(--radius) border border-border bg-card transition-colors hover:border-primary"
              >
                <Image
                  alt=""
                  src={asset.url}
                  width={160}
                  height={120}
                  unoptimized
                  className="aspect-4/3 w-full object-contain"
                />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <ul className="flex flex-col gap-3">
          {assets.map((asset) => (
            <li key={asset.id} className="flex flex-wrap items-center gap-2">
              <span className="w-full truncate text-foreground text-xs">
                {assetLabel(asset)}
              </span>
              {/* biome-ignore lint/a11y/useMediaCaption: an admin preview of a narration clip has no caption track to offer. */}
              <audio
                className="h-10 min-w-0 flex-1"
                controls
                preload="none"
                src={asset.url}
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                aria-label={`Use ${assetLabel(asset)}`}
                onClick={() => onPick(asset)}
              >
                Use
              </Button>
            </li>
          ))}
        </ul>
      )}

      {status === "ready" && hasMore ? (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="self-center"
          isLoading={isLoadingMore}
          onClick={() => void loadMore()}
        >
          Show older files
        </Button>
      ) : null}
    </section>
  );
}

function assetLabel(asset: MediaAsset): string {
  const filename = asset.url.split("/").pop() ?? asset.url;
  const uploaded = new Date(asset.createdAt).toLocaleDateString("en-GB");
  return `${filename} — ${uploaded}`;
}
