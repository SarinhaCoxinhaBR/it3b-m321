import { beforeEach, expect, test } from "vitest";
import { loadTheme, otherTheme, saveTheme } from "./theme";

// Jeder Test beginnt wie ein Browser, in dem noch nie gewählt wurde.
beforeEach(() => {
    localStorage.clear();
});

/** Wer noch nie gewählt hat, sieht die helle Seite. */
test("is light when nothing was chosen yet", () => {
    expect(loadTheme()).toBe("light");
});

/** Die Wahl bleibt, auch nach dem Neuladen der Seite. */
test("remembers the dark theme", () => {
    saveTheme("dark");

    expect(loadTheme()).toBe("dark");
});

/** Steht im Speicher etwas Unbekanntes, gilt wieder hell. */
test("is light when the stored value is unknown", () => {
    localStorage.setItem("relay.theme", "pink");

    expect(loadTheme()).toBe("light");
});

/** Umschalten geht in beide Richtungen. */
test("returns the other theme", () => {
    expect(otherTheme("light")).toBe("dark");
    expect(otherTheme("dark")).toBe("light");
});
