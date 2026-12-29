"use client";

import type { AssetKind, Locale, MediaAsset } from "@kidlearn/types";
import { Button, cn, Label } from "@kidlearn/ui";
import { ImagePlus, Images, Upload, X } from "lucide-react";
import Image from "next/image";
import { type DragEvent, useEffect, useRef, useState } from "react";
import { MediaLibraryPanel } from "./MediaLibraryPanel";
import { UPLOAD_FORMATS, useMediaUpload } from "./use-media-upload";

export interface MediaPickerProps {
  id: string;
  label: string;
  kind: AssetKind;
  /** The locale a clip is recorded in: new uploads are filed under it. Omit for language-neutral media. */
  language?: Locale;
  /** The chosen asset's URL, or empty. */
  value: string;
  onChange: (asset: MediaAsset | undefined) => void;
  isDisabled?: boolean;
  /** Rendered under the control, so a validation issue lands beside its field. */
  error?: string;
}

/** Uploads a picture or clip where it is used, and shows it there. An earlier upload can be used again. */
export function MediaPicker({
  id,
  label,
  kind,
  language,
  value,
  onChange,
  isDisabled = false,
  error,
}: MediaPickerProps) {
  const [isLibraryOpen, setIsLibraryOpen] = useState(false);
  const [isDraggedOver, setIsDraggedOver] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const {
    upload,
    localUrl,
    isUploading,
    percent,
    error: uploadError,
    clearError,
  } = useMediaUpload({ kind, language, onUploaded: onChange });

  const isLocked = isDisabled || isUploading;
  const hintId = `${id}-hint`;
  const libraryId = `${id}-library`;
  const previewUrl = localUrl ?? value;
  const noun = kind === "image" ? "picture" : "clip";

  // Stops the form around this field from saving without the file that is still on its way.
  useEffect(() => {
    inputRef.current?.setCustomValidity(
      isUploading ? "Wait for the upload to finish." : "",
    );
  }, [isUploading]);

  function start(file: File | undefined) {
    if (file === undefined || isLocked) return;
    setIsLibraryOpen(false);
    void upload(file);
  }

  function handleDrop(event: DragEvent) {
    // Without this the browser leaves the form to open the file.
    event.preventDefault();
    setIsDraggedOver(false);
    start(event.dataTransfer.files[0]);
  }

  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      <input
        ref={inputRef}
        id={id}
        type="file"
        tabIndex={-1}
        accept={UPLOAD_FORMATS[kind].accept}
        disabled={isDisabled}
        aria-describedby={hintId}
        aria-invalid={error !== undefined}
        className="sr-only"
        onChange={(event) => {
          start(event.target.files?.[0]);
          // Lets the same file be chosen again after a failure.
          event.target.value = "";
        }}
      />

      {/* biome-ignore lint/a11y/noStaticElementInteractions: dropping a file is a shortcut for the upload button inside. */}
      <div
        onDragOver={(event) => {
          event.preventDefault();
          if (!isLocked) setIsDraggedOver(true);
        }}
        onDragLeave={() => setIsDraggedOver(false)}
        onDrop={handleDrop}
        className={cn(
          "flex flex-col gap-3 rounded-(--radius) border border-border p-3 transition-colors",
          kind === "image" && "sm:flex-row sm:items-center",
          previewUrl === "" && "border-dashed",
          isDraggedOver && "border-primary bg-primary/5",
          error !== undefined && "border-destructive",
        )}
      >
        <MediaPreview kind={kind} url={previewUrl} isPending={isUploading} />

        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isDisabled}
              isLoading={isUploading}
              aria-label={`${value === "" ? "Upload" : "Replace"}: ${label}`}
              onClick={() => inputRef.current?.click()}
            >
              {isUploading ? null : (
                <Upload aria-hidden="true" className="size-4!" />
              )}
              {value === "" ? "Upload" : "Replace"}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={isLocked}
              aria-expanded={isLibraryOpen}
              aria-controls={isLibraryOpen ? libraryId : undefined}
              aria-label={`Use an earlier ${noun}: ${label}`}
              onClick={() => setIsLibraryOpen((isOpen) => !isOpen)}
            >
              <Images aria-hidden="true" className="size-4!" />
              Use an earlier one
            </Button>
            {value === "" ? null : (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={isLocked}
                aria-label={`Remove: ${label}`}
                onClick={() => {
                  clearError();
                  onChange(undefined);
                }}
              >
                <X aria-hidden="true" className="size-4!" />
                Remove
              </Button>
            )}
          </div>

          {isUploading ? (
            <div className="flex flex-col gap-1.5">
              <p role="status" className="text-muted-foreground text-xs">
                Uploading…
              </p>
              <div className="h-1.5 overflow-hidden rounded-pill bg-muted">
                <div
                  className="h-full origin-left bg-primary transition-transform"
                  style={{ transform: `scaleX(${percent / 100})` }}
                />
              </div>
            </div>
          ) : null}
          <p id={hintId} className="text-muted-foreground text-xs">
            {UPLOAD_FORMATS[kind].description}. You can also drop a file here.
          </p>
        </div>
      </div>

      {isLibraryOpen ? (
        <MediaLibraryPanel
          id={libraryId}
          kind={kind}
          language={language}
          onPick={(asset) => {
            clearError();
            setIsLibraryOpen(false);
            onChange(asset);
          }}
        />
      ) : null}

      {[uploadError, error].map((message) =>
        message === undefined ? null : (
          <p key={message} role="alert" className="text-destructive text-xs">
            {message}
          </p>
        ),
      )}
    </div>
  );
}

function MediaPreview({
  kind,
  url,
  isPending,
}: {
  kind: AssetKind;
  url: string;
  isPending: boolean;
}) {
  if (kind === "audio") {
    return url === "" ? null : (
      // biome-ignore lint/a11y/useMediaCaption: an admin preview of a narration clip has no caption track to offer — the clip *is* the caption of the text beside it.
      <audio className="w-full" controls preload="none" src={url} />
    );
  }
  if (url === "") {
    return (
      <span className="flex aspect-4/3 w-40 shrink-0 items-center justify-center rounded-(--radius) bg-muted text-muted-foreground">
        <ImagePlus aria-hidden="true" className="size-6" />
      </span>
    );
  }
  return (
    <Image
      // Decorative: the field's label names it.
      alt=""
      src={url}
      width={320}
      height={240}
      // A `blob:` URL cannot go through the optimiser, and an admin preview does not need to.
      unoptimized
      className={cn(
        "aspect-4/3 w-40 shrink-0 rounded-(--radius) border border-border bg-card object-contain transition-opacity",
        isPending && "opacity-60",
      )}
    />
  );
}
