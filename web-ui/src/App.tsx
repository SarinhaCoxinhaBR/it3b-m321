import { useState } from "react";
import { ChatRoom } from "./ChatRoom";
import { RoomList } from "./RoomList";
import { ROOMS, type Room } from "./rooms";
import { loadSenderId, loadSenderName, saveSenderName } from "./sender";
import { loadTheme, otherTheme, saveTheme, type Theme } from "./theme";

/**
 * Die ganze Oberfläche: oben Titel, Farbmodus und Name, links die Räume,
 * rechts der gewählte Raum. App weiss nur, wer schreibt, welcher Raum offen
 * ist und ob die Seite hell oder dunkel ist. Stream und Nachrichten gehören
 * zu ChatRoom.
 */
export function App() {
    // useState mit einer Funktion: Sie läuft nur beim allerersten Zeichnen.
    const [senderId] = useState(loadSenderId);
    const [senderName, setSenderName] = useState(loadSenderName);
    const [room, setRoom] = useState<Room>(ROOMS[0]);
    const [theme, setTheme] = useState<Theme>(loadTheme);

    /** Übernimmt den Namen und merkt ihn sich für das Neuladen der Seite. */
    function changeSenderName(newName: string): void {
        setSenderName(newName);
        saveSenderName(newName);
    }

    /** Schaltet zwischen hellem und dunklem Modus um und merkt sich die Wahl. */
    function toggleTheme(): void {
        const newTheme = otherTheme(theme);
        setTheme(newTheme);
        saveTheme(newTheme);
    }

    // Im dunklen Modus bekommt das äusserste Element die Klasse dark. In
    // style.css hängen daran die dunklen Farben. Der Knopf nennt immer den
    // Modus, in den er schaltet.
    let appClassName = "app";
    let toggleText = "Dunkler Modus";
    if (theme === "dark") {
        appClassName = "app dark";
        toggleText = "Heller Modus";
    }

    return (
        <div className={appClassName}>
            <header className="app-header">
                <h1>Relay</h1>
                <div className="header-tools">
                    <button type="button" className="theme-toggle" onClick={toggleTheme}>
                        {toggleText}
                    </button>
                    <label className="name">
                        Dein Name
                        <input
                            type="text"
                            maxLength={50}
                            placeholder="Name eingeben"
                            value={senderName}
                            onChange={(event) => changeSenderName(event.target.value)}
                        />
                    </label>
                </div>
            </header>
            <div className="app-body">
                <RoomList rooms={ROOMS} currentRoom={room} onSelect={setRoom} />
                <ChatRoom key={room.id} room={room} senderId={senderId} senderName={senderName} />
            </div>
        </div>
    );
}
