import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

// Eine Datei für beides: Vite baut die Oberfläche (npm run build),
// Vitest führt die Tests aus (npm test).
export default defineConfig({
    plugins: [react()],
    test: {
        // jsdom spielt im Test den Browser: Es gibt document, Formulare und
        // sessionStorage, ohne dass ein Fenster aufgeht.
        environment: "jsdom",
    },
});
