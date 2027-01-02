import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Check, ChevronDown, Clock3, Layers, Map, RefreshCw } from 'lucide-react';
import LibraryPage, { SeatLoading } from '../../components/public/LibraryPage';
import RoomPlan, { SeatDetails } from '../../components/portal/RoomPlan';
import { Empty } from '../../components/portal/WorkspaceUI';
import useShifts from '../../hooks/useShifts';
import api from '../../utils/api';
import MaintenancePage from './MaintenancePage';
import { deskAvailability, roomTotals } from './availability';
import './publicSeats.css';

function Filter({ icon: Icon, name, value, change, children }) {
    return (
        <label className="lib-select">
            {name}
            <span>
                <Icon />
                <select aria-label={name} value={value} onChange={event => change(event.target.value)}>
                    {children}
                </select>
                <ChevronDown />
            </span>
        </label>
    );
}

function Summary({ totals, shift }) {
    return (
        <div className="lib-legend" aria-live="polite">
            <span><i />{totals.Available} available</span>
            {!shift && <span className="partial"><i />{totals.Partial} partial</span>}
            <span className="taken"><i />{totals.Occupied} {shift ? 'unavailable' : 'occupied'}</span>
        </div>
    );
}

function FloorPlan({ floors, shifts, refresh }) {
    const [floorId, setFloor] = useState('');
    const [roomId, setRoom] = useState('');
    const [shiftId, setShift] = useState('');
    const [seat, selectSeat] = useState(null);
    const floor = floors.find(f => f._id === floorId) || floors[0];
    const rooms = floor.rooms || [];
    const room = rooms.find(r => r._id === roomId) || rooms[0];
    const shift = shifts.find(s => s.id === shiftId);
    const statusFor = desk => deskAvailability(desk, shifts, shift);
    const counts = rooms.map(item => roomTotals(item, statusFor));
    const total = counts.reduce((sum, item) => sum + item.total, 0);
    const available = counts.reduce((sum, item) => sum + item.Available, 0);
    const summary = counts[rooms.indexOf(room)];

    return (
        <div className="lib-seats">
            <aside className="ws-panel lib-filters">
                <div className="lib-filter-fields">
                    <Filter icon={Layers} name="Floor" value={floor._id} change={id => { setFloor(id); setRoom(''); }}>
                        {floors.map(item => <option key={item._id} value={item._id}>{item.name}</option>)}
                    </Filter>
                    {shifts.length > 0 && (
                        <Filter icon={Clock3} name="Shift" value={shift?.id || ''} change={setShift}>
                            <option value="">All shifts</option>
                            {shifts.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
                        </Filter>
                    )}
                </div>
                <div className="lib-room-label">
                    <h2>Rooms</h2>
                    <span>{available} of {total} available</span>
                </div>
                <div className="lib-rooms" role="group" aria-label="Rooms">
                    {rooms.map((item, i) => (
                        <button key={item._id} aria-pressed={item === room} onClick={() => setRoom(item._id)}>
                            <span><strong>{item.name}</strong>
                                <small>{counts[i].Available} of {counts[i].total} available</small>
                            </span>
                            {item === room && <Check />}
                        </button>
                    ))}
                </div>
            </aside>
            <div className="ws-panel lib-plan">
                <header>
                    <div>
                        <h2>{room?.name || floor.name}</h2>
                        {room && <p>{summary.total} seats · {shift ? shift.name + ' · ' + shift.startTime + ' – ' + shift.endTime : 'All shifts'}</p>}
                    </div>
                    <button className="ws-btn" onClick={refresh}><RefreshCw />Refresh</button>
                </header>
                {!room ? <Empty title="No rooms on this floor">Choose a different floor.</Empty> : (
                    <>
                        <Summary totals={summary} shift={shift} />
                        <RoomPlan room={room} shifts={shifts} statusFor={statusFor} onSelect={selectSeat}
                            legend={<p className="lib-plan-note">{shift ? 'Availability is shown for the selected shift.' :
                                'Partial seats are booked for some shifts. Select a seat to see the available times.'}</p>} />
                    </>
                )}
            </div>
            {seat && <SeatDetails seat={seat} shifts={shifts} close={() => selectSeat(null)}>
                <div className="lib-desk-footer">
                    <span>{room.name}</span>
                    <Link to="/contact">Contact the library <ArrowRight /></Link>
                </div>
            </SeatDetails>}
        </div>
    );
}

export default function PublicSeatView() {
    const [floors, setFloors] = useState([]);
    const [maintenance, setMaintenance] = useState(false);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(false);
    const [attempt, setAttempt] = useState(0);
    const { shifts, loading: loadingShifts, refreshShifts } = useShifts();

    useEffect(() => {
        const controller = new AbortController();
        setLoading(true);
        setError(false);
        api.get('/public/seats', { signal: controller.signal }).then(({ data }) => {
            if (controller.signal.aborted) return;
            if (data.maintenance) return setMaintenance(true);
            if (!Array.isArray(data.floors)) throw new Error('Missing seat data');
            setFloors(data.floors);
        }).catch(() => {
            if (!controller.signal.aborted) setError(true);
        }).finally(() => {
            if (!controller.signal.aborted) setLoading(false);
        });
        return () => controller.abort();
    }, [attempt]);

    const refresh = () => {
        setAttempt(value => value + 1);
        refreshShifts();
    };

    if (maintenance) return <MaintenancePage />;
    const busy = loading || loadingShifts;
    return (
        <LibraryPage title="Available seats">
            <div className="lib-intro">
                <h1>Available seats</h1>
                <p>Choose a room and select a seat to see shift times and fees.</p>
            </div>
            {busy && <SeatLoading />}
            {!busy && error && <div className="ws-panel"><Empty icon={Map} title="Couldn’t load the seat map">
                <button className="ws-btn" onClick={refresh}><RefreshCw />Try again</button>
            </Empty></div>}
            {!busy && !error && !floors.length && <div className="ws-panel"><Empty icon={Map} title="No floor plans available">
                <Link className="lib-link" to="/contact">Contact the library <ArrowRight /></Link>
                <button className="ws-btn" onClick={refresh}><RefreshCw />Refresh</button>
            </Empty></div>}
            {floors.length > 0 && <div hidden={busy || error}>
                <FloorPlan floors={floors} shifts={shifts} refresh={refresh} />
            </div>}
        </LibraryPage>
    );
}
