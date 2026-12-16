import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import { App } from "./App";

// Nach jedem Test die gerenderte Seite wegräumen, sonst sieht der nächste
// Test noch die Elemente des vorherigen.
afterEach(cleanup);

/** Build und Testumgebung stehen: Die App zeigt ihren Titel. */
test("shows the title", () => {
    render(<App />);

    const title = screen.getByRole("heading", { name: "Relay" });

    expect(title.textContent).toBe("Relay");
});
