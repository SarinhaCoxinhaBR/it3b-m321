import { useState } from "react";
import { ChatRoom } from "./ChatRoom";
import { RoomList } from "./RoomList";
import { ROOMS, type Room } from "./rooms";
import { loadSenderId, loadSenderName, saveSenderName } from "./sender";

/**
 * Die ganze Oberfläche: oben Titel und Name, links die Räume, rechts der
 * gewählte Raum. App weiss nur, wer schreibt und welcher Raum offen ist.
 * Stream und Nachrichten gehören zu ChatRoom.
 */
export function App() {
    // useState mit einer Funktion: Sie läuft nur beim allerersten Zeichnen.
    const [senderId] = useState(loadSenderId);
    const [senderName, setSenderName] = useState(loadSenderName);
    const [room, setRoom] = useState<Room>(ROOMS[0]);

    /** Übernimmt den Namen und merkt ihn sich für das Neuladen der Seite. */
    function changeSenderName(newName: string): void {
        setSenderName(newName);
        saveSenderName(newName);
    }

    return (
        <div className="app">
            <header className="app-header">
                <h1>Relay</h1>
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
            </header>
            <div className="app-body">
                <RoomList rooms={ROOMS} currentRoom={room} onSelect={setRoom} />
                <ChatRoom key={room.id} room={room} senderId={senderId} senderName={senderName} />
            </div>
        </div>
    );
}
