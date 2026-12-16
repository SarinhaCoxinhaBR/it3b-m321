import { createRoot } from "react-dom/client";
import { App } from "./App";
import "./style.css";

// Der Einstieg: Der Browser lädt diese Datei aus index.html. Sie setzt die
// Komponente App in das Element mit der ID "root".
const rootElement = document.getElementById("root");
if (rootElement === null) {
    throw new Error("index.html has no element with the id root");
}
const root = createRoot(rootElement);
root.render(<App />);
