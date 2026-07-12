import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import Wizard from "./Wizard";

describe("Wizard", () => {
  it("walks all three steps and reports the full selection", () => {
    const onDone = vi.fn();
    render(<Wizard onDone={onDone} />);

    fireEvent.click(screen.getByText(/Tagalog/));
    fireEvent.click(screen.getByText(/English/));
    fireEvent.click(screen.getByText("Beginner"));

    expect(onDone).toHaveBeenCalledWith({
      native: "tl",
      target: "en",
      level: "beginner",
    });
  });

  it("with fixedLevel, skips step 3 and completes after the target pick", () => {
    const onDone = vi.fn();
    render(<Wizard onDone={onDone} fixedLevel="intermediate" />);

    expect(screen.getByText("Step 1 of 2")).toBeTruthy();
    fireEvent.click(screen.getByText(/Español/));
    fireEvent.click(screen.getByText(/English/));

    expect(onDone).toHaveBeenCalledWith({
      native: "es",
      target: "en",
      level: "intermediate",
    });
    expect(screen.queryByText("Beginner")).toBeNull();
  });

  it("step 2 offers only English to non-English natives", () => {
    render(<Wizard onDone={vi.fn()} />);
    fireEvent.click(screen.getByText(/中文/));
    expect(screen.getByText(/English/)).toBeTruthy();
    expect(screen.queryByText(/Español/)).toBeNull();
  });
});
