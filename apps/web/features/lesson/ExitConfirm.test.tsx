import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { Providers } from "@/shared/components/Providers";
import { resetI18nForTests } from "@/shared/lib/i18n";

const readAloud = vi.hoisted(() => ({ isOn: true }));
const audio = vi.hoisted(() => ({
  play: vi.fn(async () => {}),
  stop: vi.fn(),
}));
vi.mock("@/features/children/active-child", () => ({
  useReadAloud: () => readAloud.isOn,
}));
vi.mock("@/shared/components/AudioProvider", async (importActual) => ({
  ...(await importActual<typeof import("@/shared/components/AudioProvider")>()),
  useAudio: () => audio,
}));

const { ExitConfirm } = await import("./ExitConfirm");

function renderConfirm(isOpen = true) {
  const onStay = vi.fn();
  const onLeave = vi.fn();
  render(
    <Providers locale="en">
      <ExitConfirm isOpen={isOpen} onStay={onStay} onLeave={onLeave} />
    </Providers>,
  );
  return { onStay, onLeave };
}

describe("ExitConfirm", () => {
  beforeEach(() => {
    resetI18nForTests();
    readAloud.isOn = true;
    audio.play.mockClear();
    audio.stop.mockClear();
  });

  it("speaks on opening only when the child's read-aloud is on (FR-PROF-08)", () => {
    renderConfirm();
    expect(audio.play).toHaveBeenCalledWith("/audio/ui/exitConfirm.en.mp3", {
      interrupt: true,
    });

    audio.play.mockClear();
    readAloud.isOn = false;
    renderConfirm();
    expect(audio.play).not.toHaveBeenCalled();
  });

  it("asks before letting a child leave", () => {
    renderConfirm();

    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(screen.getByText("Leave the lesson?")).toBeInTheDocument();
  });

  it("silences the lesson behind it when read-aloud is off, but only once open", () => {
    readAloud.isOn = false;
    renderConfirm(false);
    expect(audio.stop).not.toHaveBeenCalled();

    renderConfirm();
    expect(audio.stop).toHaveBeenCalledTimes(1);
  });

  it("renders nothing when closed", () => {
    renderConfirm(false);

    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("offers two big answers, not a small dismiss", () => {
    renderConfirm();

    // Both outcomes must be plainly different buttons, not one button and a tiny X.
    expect(screen.getByRole("button", { name: "Stay" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Leave" })).toBeInTheDocument();
  });

  it("says the place is saved, because it is", () => {
    renderConfirm();

    expect(
      screen.getByText("We saved your place. You can come back!"),
    ).toBeInTheDocument();
  });

  it("Stay resumes and leaves nothing behind", () => {
    const { onStay, onLeave } = renderConfirm();

    fireEvent.click(screen.getByRole("button", { name: "Stay" }));

    expect(onStay).toHaveBeenCalledTimes(1);
    expect(onLeave).not.toHaveBeenCalled();
  });

  it("Leave asks the caller to navigate", () => {
    const { onStay, onLeave } = renderConfirm();

    fireEvent.click(screen.getByRole("button", { name: "Leave" }));

    expect(onLeave).toHaveBeenCalledTimes(1);
    expect(onStay).not.toHaveBeenCalled();
  });

  it("gives the primitive's close button a real name, and makes it mean stay", () => {
    const { onStay, onLeave } = renderConfirm();

    // The primitive's close button must be named for screen readers, and must not be a third
    // outcome.
    fireEvent.click(screen.getByRole("button", { name: "Keep playing" }));

    expect(onStay).toHaveBeenCalledTimes(1);
    expect(onLeave).not.toHaveBeenCalled();
  });

  it("treats Escape as staying — the accidental outcome is the harmless one", () => {
    const { onStay, onLeave } = renderConfirm();

    fireEvent.keyDown(screen.getByRole("dialog"), {
      key: "Escape",
      code: "Escape",
    });

    expect(onStay).toHaveBeenCalledTimes(1);
    expect(onLeave).not.toHaveBeenCalled();
  });
});
