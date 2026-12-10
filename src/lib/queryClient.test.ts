import { afterEach, describe, expect, test, vi } from "vitest";
import { focusManager } from "@tanstack/react-query";
import { isWindowFocused } from "./queryClient";

describe("isWindowFocused", () => {
  afterEach(() => vi.restoreAllMocks());

  test("is true when the window is focused and visible", () => {
    vi.spyOn(document, "hasFocus").mockReturnValue(true);
    expect(isWindowFocused()).toBe(true);
  });

  test("is false when the window is not focused", () => {
    vi.spyOn(document, "hasFocus").mockReturnValue(false);
    expect(isWindowFocused()).toBe(false);
  });

  test("drives TanStack Query focus from window focus, not only tab visibility", () => {
    const unsubscribe = focusManager.subscribe(() => {});

    vi.spyOn(document, "hasFocus").mockReturnValue(false);
    window.dispatchEvent(new Event("blur"));
    expect(focusManager.isFocused()).toBe(false);

    vi.spyOn(document, "hasFocus").mockReturnValue(true);
    window.dispatchEvent(new Event("focus"));
    expect(focusManager.isFocused()).toBe(true);

    unsubscribe();
  });
});
