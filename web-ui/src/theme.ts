/** Die zwei Farbmodi der Oberfläche. */
export type Theme = "light" | "dark";

// Unter diesem Namen liegt die Wahl im localStorage des Browsers.
const THEME_KEY = "relay.theme";

/**
 * Gibt den gewählten Modus zurück. Ohne gespeicherte Wahl ist die Seite hell.
 *
 * localStorage und nicht sessionStorage: Die Wahl gilt für den ganzen Browser
 * und bleibt, auch in einem neuen Tab und nach dem Schliessen. Der Name
 * dagegen gilt pro Tab, damit zwei Fenster zwei Personen sein können
 * (siehe sender.ts).
 */
export function loadTheme(): Theme {
    const storedTheme = localStorage.getItem(THEME_KEY);
    if (storedTheme === "dark") {
        return "dark";
    }
    return "light";
}

/** Merkt sich den Modus für den nächsten Besuch. */
export function saveTheme(theme: Theme): void {
    localStorage.setItem(THEME_KEY, theme);
}

/** Gibt den jeweils anderen Modus zurück: aus hell wird dunkel und umgekehrt. */
export function otherTheme(theme: Theme): Theme {
    if (theme === "light") {
        return "dark";
    }
    return "light";
}
