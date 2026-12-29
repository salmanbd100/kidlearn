import type { AssetKind, Locale, MediaAsset } from "@kidlearn/types";
import { useEffect, useRef, useState } from "react";
import {
  registerMediaAsset,
  signMediaUpload,
  uploadToCloudinary,
} from "@/features/admin/api/media-api";

type UploadState =
  | { phase: "idle" }
  | { phase: "uploading"; percent: number }
  | { phase: "failed"; message: string };

/** What the signature allows (`ALLOWED_UPLOAD_FORMATS` on the server); Cloudinary refuses anything else. */
export const UPLOAD_FORMATS: Record<
  AssetKind,
  { accept: string; description: string }
> = {
  image: {
    accept: ".png,.jpg,.jpeg,.webp,.gif",
    description: "PNG, JPG, WebP or GIF",
  },
  audio: {
    accept: ".mp3,.m4a,.aac,.wav,.ogg",
    description: "MP3, M4A, AAC, WAV or OGG",
  },
};

function hasAllowedFormat(file: File, kind: AssetKind): boolean {
  const extension = file.name.split(".").pop()?.toLowerCase() ?? "";
  return UPLOAD_FORMATS[kind].accept.split(",").includes(`.${extension}`);
}

/** Sends one file to Cloudinary and records it, then hands back the stored asset. */
export function useMediaUpload({
  kind,
  language,
  onUploaded,
}: {
  kind: AssetKind;
  language?: Locale;
  onUploaded: (asset: MediaAsset) => void;
}) {
  const [state, setState] = useState<UploadState>({ phase: "idle" });
  const [localUrl, setLocalUrl] = useState<string>();

  // The author keeps typing while a file uploads, so the callback captured at the start would write back an old form.
  const onUploadedRef = useRef(onUploaded);
  useEffect(() => {
    onUploadedRef.current = onUploaded;
  });

  const isMounted = useRef(true);
  useEffect(() => {
    isMounted.current = true;
    return () => {
      isMounted.current = false;
    };
  }, []);

  useEffect(() => {
    if (localUrl === undefined) return;
    return () => URL.revokeObjectURL(localUrl);
  }, [localUrl]);

  async function send(file: File): Promise<MediaAsset | string> {
    const signature = await signMediaUpload(kind);
    if (!signature.ok) return signature.error.message;

    const uploaded = await uploadToCloudinary(
      file,
      signature.data,
      (percent) => {
        if (isMounted.current) setState({ phase: "uploading", percent });
      },
    );
    if (!uploaded.ok) return uploaded.message;

    const registered = await registerMediaAsset({
      url: uploaded.url,
      kind,
      language: language ?? null,
    });
    return registered.ok
      ? registered.data
      : `The file was uploaded but could not be recorded: ${registered.error.message}`;
  }

  async function upload(file: File) {
    if (!hasAllowedFormat(file, kind)) {
      setState({
        phase: "failed",
        message: `“${file.name}” cannot be used. Choose a ${UPLOAD_FORMATS[kind].description} file.`,
      });
      return;
    }

    setLocalUrl(URL.createObjectURL(file));
    setState({ phase: "uploading", percent: 0 });
    const result = await send(file);
    if (!isMounted.current) return;

    setLocalUrl(undefined);
    if (typeof result === "string") {
      setState({ phase: "failed", message: result });
      return;
    }
    setState({ phase: "idle" });
    onUploadedRef.current(result);
  }

  return {
    upload,
    /** The chosen file, shown from this computer until its upload finishes. */
    localUrl,
    isUploading: state.phase === "uploading",
    percent: state.phase === "uploading" ? state.percent : 0,
    error: state.phase === "failed" ? state.message : undefined,
    clearError: () => setState({ phase: "idle" }),
  };
}
