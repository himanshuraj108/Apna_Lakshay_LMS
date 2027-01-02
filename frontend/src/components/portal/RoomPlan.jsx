import { StudentDialog } from './StudentDialog';
import { DoorOpen, Fan, Snowflake, Armchair } from 'lucide-react';
import { Badge, Empty } from './WorkspaceUI';
import { seatStatus, shiftPrice, shiftStatus } from './seatAvailability';

const walls = ['north', 'west', 'east', 'south'];
const tones = { Available: 'good', Partial: 'warn', Occupied: 'bad', Unavailable: '' };

export function SeatDetails({ seat, shifts, close, children }) {
    const position = seat.position;
    return (
        <StudentDialog title={'Seat ' + seat.number} icon={Armchair} onClose={close}
            size="small" closeLabel="Close seat details"
            description={position?.wall && <span className="capitalize">
                {position.wall} wall{position.index != null && ' · Position ' + (position.index + 1)}
            </span>}>
            {shifts.length ? <div className="ws-list">{shifts.map(shift => {
                const status = shiftStatus(seat, shift);
                return <div key={shift.id} className="ws-line flex justify-between">
                    <div><b>{shift.name}</b><p className="ws-caption">{shift.startTime} – {shift.endTime}</p></div>
                    <div className="text-right"><Badge tone={tones[status]}>{status}</Badge>
                        <p className="mt-1 font-bold">{shiftPrice(seat, shift.id)}</p>
                    </div>
                </div>;
            })}</div> : <Empty title="Shift details unavailable" />}
            {children}
        </StudentDialog>
    );
}

export default function RoomPlan({ room, shifts, onSelect, assigned = [], statusFor, legend }) {
    const desks = (room.seats || []).filter(s => s && typeof s === 'object');
    if (!desks.length) return <Empty title="No desks to display" />;
    const desk = seat => {
        const mine = assigned.some(value => String(value) === String(seat.number));
        const status = mine ? 'Your seat' : (statusFor?.(seat) ?? seatStatus(seat, shifts));
        const label = 'Seat ' + seat.number + ', ' + status;
        const style = 'ws-desk ' + (mine ? 'mine' : tones[status]);
        return onSelect ? (
            <button className={style} key={seat._id} aria-label={label} title={label}
                onClick={() => onSelect(seat)}>{seat.number}</button>
        ) : (
            <span className={style} key={seat._id} title={label}>
                <span className="sr-only">{status} </span>{seat.number}
            </span>
        );
    };
    const unplaced = desks.filter(s => !walls.includes(s.position?.wall));
    const wall = side => {
        const seats = desks.filter(s => s.position?.wall === side)
            .sort((a, b) => a.position.index - b.position.index);
        const middle = Math.ceil(seats.length / 2);
        return <div className={'ws-wall ' + side} key={side} role="group" aria-label={side + ' wall'}>
            {seats.slice(0, middle).map(desk)}
            {(room.doorPosition || 'south') === side && <span className="ws-entry"><DoorOpen size={17} />Entry</span>}
            {seats.slice(middle).map(desk)}
        </div>;
    };
    return <>
        <div className="ws-map">
            <div className="ws-plan">
                {walls.map(wall)}
                <div className="ws-aisle">
                    {room.hasAc && <span><Snowflake size={16} /> AC · {room.acPosition || 'north'}</span>}
                    {room.hasFan && <span><Fan size={16} /> Fan</span>}
                    {unplaced.length > 0 && <div className="ws-wall">{unplaced.map(desk)}</div>}
                </div>
            </div>
        </div>
        {legend ?? <div className="ws-actions ws-map-key">
            {assigned.length > 0 && <Badge tone="info">Your seat</Badge>}
            <Badge tone="good">Available</Badge><Badge tone="warn">Partial</Badge><Badge tone="bad">Occupied</Badge>
            {onSelect && <span className="ws-caption">Select a desk for shifts and prices.</span>}
        </div>}
    </>;
}
