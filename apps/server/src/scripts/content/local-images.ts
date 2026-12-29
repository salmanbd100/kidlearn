import { createHash } from "node:crypto";
import { existsSync, readFileSync, statSync } from "node:fs";
import { extname, resolve } from "node:path";
import { v2 as cloudinary } from "cloudinary";
import { prisma } from "../../config/prisma.js";
import {
  ALLOWED_UPLOAD_FORMATS,
  deliveryUrlPrefix,
  registerAsset,
  uploadFolderFor,
} from "../../modules/admin/media/media.service.js";

const PICTURE_KEYS = new Set(["url", "cover", "picture"]);
const REMOTE_URL = /^[a-z][a-z0-9+.-]*:/i;

export interface LocalImage {
  /** Absolute path on this machine. */
  path: string;
  /** Named after the file's contents, so the same picture is only ever uploaded once. */
  publicId: string;
}

export interface LocatedImages {
  /** The file with each local path replaced by a stand-in delivery URL, ready to validate. */
  value: unknown;
  images: Map<string, LocalImage>;
  problems: string[];
}

/** Finds every picture given as a local path. Uploads nothing. */
export function locateImages(value: unknown, baseDir: string): LocatedImages {
  const images = new Map<string, LocalImage>();
  const problems: string[] = [];

  const visit = (node: unknown, path: string[], isAudio: boolean): unknown => {
    if (Array.isArray(node)) {
      return node.map((item, index) =>
        visit(item, [...path, String(index)], false),
      );
    }
    if (typeof node === "object" && node !== null) {
      const isAudioRef = Reflect.get(node, "kind") === "audio";
      return Object.fromEntries(
        Object.entries(node).map(([key, child]) => [
          key,
          visit(child, [...path, key], isAudioRef),
        ]),
      );
    }
    if (
      typeof node !== "string" ||
      !PICTURE_KEYS.has(path.at(-1) ?? "") ||
      REMOTE_URL.test(node)
    ) {
      return node;
    }

    const at = path.join(".");
    if (isAudio) {
      problems.push(`${at}: audio must be uploaded in the media library first`);
      return node;
    }
    const absolute = resolve(baseDir, node);
    const problem = findFileProblem(absolute);
    if (problem !== null) {
      problems.push(`${at}: ${problem} (${node})`);
      return node;
    }
    const hash = createHash("sha256")
      .update(readFileSync(absolute))
      .digest("hex")
      .slice(0, 32);
    const publicId = `${uploadFolderFor("image")}/${hash}`;
    const standIn = `${deliveryUrlPrefix()}image/upload/${publicId}`;
    images.set(standIn, { path: absolute, publicId });
    return standIn;
  };

  return { value: visit(value, [], false), images, problems };
}

function findFileProblem(path: string): string | null {
  if (!existsSync(path) || !statSync(path).isFile()) return "no such file";
  const extension = extname(path).slice(1).toLowerCase();
  const allowed = ALLOWED_UPLOAD_FORMATS.image.split(",");
  return allowed.includes(extension)
    ? null
    : `pictures must be ${allowed.join(", ")}`;
}

export type UploadImage = (image: LocalImage) => Promise<string>;

/** `overwrite: false` makes a repeat upload answer with the file already there. */
export const uploadToCloudinary: UploadImage = async ({ path, publicId }) => {
  try {
    const result = await cloudinary.uploader.upload(path, {
      public_id: publicId,
      resource_type: "image",
      overwrite: false,
    });
    return result.secure_url;
  } catch (error) {
    throw new Error(
      `Cloudinary did not take ${path}: ${describeUploadError(error)}`,
    );
  }
};

/** The SDK rejects with a plain object, `{ message, http_code }`, sometimes inside `error`. */
function describeUploadError(error: unknown): string {
  if (typeof error !== "object" || error === null) return String(error);
  const inner: unknown = Reflect.get(error, "error") ?? error;
  const message: unknown =
    typeof inner === "object" && inner !== null
      ? Reflect.get(inner, "message")
      : inner;
  const reason = typeof message === "string" ? message : "no reason given";
  // Cloudinary puts the reason for a 403 in a header the SDK drops.
  return reason.includes("403")
    ? `${reason}. The API key is not allowed to upload: give it permission to create assets in the Cloudinary console`
    : reason;
}

/** Uploads what the media library does not already hold, and answers with the real URL for each stand-in. */
export async function uploadImages(
  images: ReadonlyMap<string, LocalImage>,
  upload: UploadImage,
): Promise<Map<string, string>> {
  const urls = new Map<string, string>();
  for (const [standIn, image] of images) {
    const known = await prisma.mediaAsset.findFirst({
      where: { kind: "image", url: { contains: `/${image.publicId}.` } },
      select: { url: true },
    });
    if (known) {
      urls.set(standIn, known.url);
      continue;
    }
    const url = await upload(image);
    await registerAsset({ url, kind: "image", language: null });
    urls.set(standIn, url);
  }
  return urls;
}

/** Swaps every string the map names; everything else is returned as it was. */
export function replaceStrings<T>(
  value: T,
  urls: ReadonlyMap<string, string>,
): T {
  const visit = (node: unknown): unknown => {
    if (typeof node === "string") return urls.get(node) ?? node;
    if (Array.isArray(node)) return node.map(visit);
    if (typeof node === "object" && node !== null) {
      return Object.fromEntries(
        Object.entries(node).map(([key, child]) => [key, visit(child)]),
      );
    }
    return node;
  };
  // Only whole strings are swapped for other strings, so the shape is the one that came in.
  return visit(value) as T;
}
