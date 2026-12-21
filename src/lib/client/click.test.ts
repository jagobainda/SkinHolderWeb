import { describe, expect, it } from "vitest";
import { isModifiedClick } from "./click.ts";

const plainClick = { button: 0, metaKey: false, ctrlKey: false, shiftKey: false, altKey: false };

describe("isModifiedClick", () => {
    it("returns false for an unmodified primary click", () => {
        expect(isModifiedClick(plainClick)).toBe(false);
    });

    it("returns true for non-primary buttons or modifier keys", () => {
        expect(isModifiedClick({ ...plainClick, button: 1 })).toBe(true);
        expect(isModifiedClick({ ...plainClick, button: 2 })).toBe(true);
        expect(isModifiedClick({ ...plainClick, metaKey: true })).toBe(true);
        expect(isModifiedClick({ ...plainClick, ctrlKey: true })).toBe(true);
        expect(isModifiedClick({ ...plainClick, shiftKey: true })).toBe(true);
        expect(isModifiedClick({ ...plainClick, altKey: true })).toBe(true);
    });
});
