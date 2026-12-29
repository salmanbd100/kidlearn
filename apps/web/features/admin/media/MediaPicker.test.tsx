import type { MediaAsset } from "@kidlearn/types";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { type ComponentProps, useState } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { MediaPicker } from "./MediaPicker";

const api = vi.hoisted(() => ({
  fetchMediaAssets: vi.fn(),
  signMediaUpload: vi.fn(),
  uploadToCloudinary: vi.fn(),
  registerMediaAsset: vi.fn(),
}));

vi.mock("@/features/admin/api/media-api", () => api);

const ASSET: MediaAsset = {
  id: "cccccccc-0000-4000-8000-000000000001",
  url: "https://res.cloudinary.com/demo/image/upload/crab.png",
  kind: "image",
  language: null,
  createdAt: "2026-12-01T00:00:00.000Z",
};

const onChange = vi.fn();
let finishUpload: (result: unknown) => void;

beforeEach(() => {
  onChange.mockReset();
  for (const mock of Object.values(api)) mock.mockReset();
  api.fetchMediaAssets.mockResolvedValue({ ok: true, data: [ASSET] });
  api.signMediaUpload.mockResolvedValue({ ok: true, data: {} });
  api.uploadToCloudinary.mockReturnValue(
    new Promise((resolve) => {
      finishUpload = resolve;
    }),
  );
  api.registerMediaAsset.mockResolvedValue({ ok: true, data: ASSET });
  // jsdom has neither.
  URL.createObjectURL = vi.fn(() => "blob:crab");
  URL.revokeObjectURL = vi.fn();
});

function Field(props: Partial<ComponentProps<typeof MediaPicker>>) {
  const [value, setValue] = useState("");
  return (
    <form aria-label="Story">
      <MediaPicker
        id="cover"
        label="Cover"
        kind="image"
        value={value}
        onChange={(asset) => {
          onChange(asset);
          setValue(asset?.url ?? "");
        }}
        {...props}
      />
    </form>
  );
}

const choose = async (name: string, type = "image/png") =>
  act(async () => {
    fireEvent.change(screen.getByLabelText("Cover"), {
      target: { files: [new File(["x"], name, { type })] },
    });
  });

const picture = () => document.querySelector("img")?.getAttribute("src");
const form = () => screen.getByRole<HTMLFormElement>("form");

describe("MediaPicker", () => {
  it("shows the file at once, uploads it, and hands back the stored asset", async () => {
    render(<Field />);
    await choose("crab.png");

    expect(picture()).toBe("blob:crab");
    expect(onChange).not.toHaveBeenCalled();

    await act(async () => finishUpload({ ok: true, url: ASSET.url }));

    expect(onChange).toHaveBeenCalledExactlyOnceWith(ASSET);
    expect(api.registerMediaAsset).toHaveBeenCalledWith({
      url: ASSET.url,
      kind: "image",
      language: null,
    });
    expect(picture()).toBe(ASSET.url);
    expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:crab");
  });

  it("holds the form back until the upload has finished", async () => {
    render(<Field />);
    expect(form().checkValidity()).toBe(true);

    await choose("crab.png");
    expect(form().checkValidity()).toBe(false);

    await act(async () => finishUpload({ ok: true, url: ASSET.url }));
    expect(form().checkValidity()).toBe(true);
  });

  it("says why an upload failed and leaves the field as it was", async () => {
    render(<Field />);
    await choose("crab.png");
    await act(async () => finishUpload({ ok: false, message: "Refused." }));

    expect(screen.getByRole("alert")).toHaveTextContent("Refused.");
    expect(onChange).not.toHaveBeenCalled();
    expect(picture()).toBeUndefined();
    expect(form().checkValidity()).toBe(true);
  });

  it("refuses a format Cloudinary would, before uploading", async () => {
    render(<Field />);
    await choose("crab.svg", "image/svg+xml");

    expect(screen.getByRole("alert")).toHaveTextContent("“crab.svg”");
    expect(api.signMediaUpload).not.toHaveBeenCalled();
  });

  it("files a clip under the language of its field", async () => {
    render(<Field kind="audio" language="bn" />);
    await choose("crab.mp3", "audio/mpeg");
    await act(async () => finishUpload({ ok: true, url: ASSET.url }));

    expect(api.signMediaUpload).toHaveBeenCalledWith("audio");
    expect(api.registerMediaAsset).toHaveBeenCalledWith(
      expect.objectContaining({ kind: "audio", language: "bn" }),
    );
  });

  it("uses an earlier upload, reading the library only when asked", async () => {
    render(<Field />);
    expect(api.fetchMediaAssets).not.toHaveBeenCalled();

    fireEvent.click(
      screen.getByRole("button", { name: "Use an earlier picture: Cover" }),
    );
    fireEvent.click(await screen.findByRole("button", { name: /^Use crab/ }));
    expect(onChange).toHaveBeenLastCalledWith(ASSET);

    fireEvent.click(screen.getByRole("button", { name: "Remove: Cover" }));
    expect(onChange).toHaveBeenLastCalledWith(undefined);
    expect(picture()).toBeUndefined();
  });
});
