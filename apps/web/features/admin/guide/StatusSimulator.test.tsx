import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { StatusSimulator } from "./StatusSimulator";

describe("StatusSimulator", () => {
  it("walks a draft to published and back with the CMS's own buttons", () => {
    render(<StatusSimulator />);

    expect(screen.getByText("Allowed")).toBeInTheDocument();
    expect(screen.getByText("Cannot see it")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Publish" }));
    expect(
      screen.getByText("Locked — back to draft first"),
    ).toBeInTheDocument();
    expect(screen.getByText("Can see it")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Back to draft" }));
    expect(screen.getByText("Draft → Published → Draft")).toBeInTheDocument();
    expect(screen.getByText("Cannot see it")).toBeInTheDocument();
  });

  it("keeps keyboard focus on the row when the pressed button goes away", () => {
    render(<StatusSimulator />);

    const publish = screen.getByRole("button", { name: "Publish" });
    publish.focus();
    fireEvent.click(publish);

    expect(document.activeElement).not.toBe(document.body);
    expect(document.activeElement).toHaveTextContent("The letter A");
  });

  it("starts again from draft", () => {
    render(<StatusSimulator />);

    fireEvent.click(screen.getByRole("button", { name: "Publish" }));
    fireEvent.click(screen.getByRole("button", { name: "Start again" }));

    expect(screen.getByText("Allowed")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Start again" })).toBeDisabled();
  });
});
