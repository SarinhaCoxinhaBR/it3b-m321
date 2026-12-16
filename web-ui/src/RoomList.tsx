import type { Room } from "./rooms";

/** Alle Räume, der offene Raum und wem ein Klick gemeldet wird. */
type RoomListProps = {
    rooms: Room[];
    currentRoom: Room;
    onSelect: (room: Room) => void;
};

/** Die Liste der Räume. Ein Klick auf einen Raum meldet ihn nach oben an App. */
export function RoomList(props: RoomListProps) {
    const buttons = [];
    for (const room of props.rooms) {
        const isCurrent = room.id === props.currentRoom.id;
        let className = "room";
        if (isCurrent) {
            className = "room current";
        }
        buttons.push(
            <li key={room.id}>
                <button type="button" className={className} onClick={() => props.onSelect(room)}>
                    {room.name}
                </button>
            </li>,
        );
    }

    return (
        <nav className="rooms">
            <h2>Räume</h2>
            <ul>{buttons}</ul>
        </nav>
    );
}
