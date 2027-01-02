import { useEffect, useState } from 'react';
import { Armchair } from 'lucide-react';
import api from '../../utils/api';
import useShifts from '../../hooks/useShifts';
import RoomPlan from '../portal/RoomPlan';
import { Badge } from '../portal/WorkspaceUI';
import { requestSeatOccupied } from '../portal/seatAvailability';
import { StudentDialog, Busy, Details } from '../portal/StudentDialog';
import { StudentLoading } from '../portal/StudentLoading';

export default function SeatChangeModal({ onClose, currentSeat, onSuccess, withShift = false }) {
    const { shifts, isCustom, loading: loadingShifts } = useShifts();
    const [floors, setFloors] = useState(null);
    const [floor, setFloor] = useState(0);
    const [seat, setSeat] = useState(null);
    const [shiftId, setShiftId] = useState('');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const [retry, setRetry] = useState(0);
    useEffect(() => {
        const controller = new AbortController();
        setError('');
        api.get('/public/seats', { signal: controller.signal }).then(({ data }) => {
            if (!controller.signal.aborted) setFloors(data.floors || []);
        }).catch(() => { if (!controller.signal.aborted) setError('Could not load the seat map.'); });
        return () => controller.abort();
    }, [retry]);
    const shift = shifts.find(s => s.id === shiftId);
    const mine = s => currentSeat?._id === s._id;
    const occupied = s => requestSeatOccupied(s, withShift ? shift : null);
    const back = () => { setSeat(null); setError(''); };
    const blocked = seat && (mine(seat) || occupied(seat));
    async function submit() {
        if (!seat || busy || blocked || (withShift && !shift)) return;
        setBusy(true);
        setError('');
        try {
            if (withShift) {
                await api.post('/student/request', {
                    type: 'seat',
                    description: 'Request to change to Seat ' + seat.number + ' with ' + shift.name,
                    requestedData: { requestedSeatId: seat._id, requestedShift: shiftId },
                });
            } else {
                await api.post('/student/request-seat-change', { requestedSeatId: seat._id });
            }
            onSuccess?.();
            onClose();
        } catch (err) {
            setError(err.response?.data?.message || 'Could not submit your request. Please try again.');
        } finally { setBusy(false); }
    }
    return <>
        <StudentDialog title={withShift ? 'Find available seat & shift' : 'Request seat change'}
            description={currentSeat ? 'Current seat · ' + currentSeat.number : 'Choose a desk on the map.'}
            size="wide" icon={Armchair} onClose={onClose} busy={busy}>
            {withShift && <label className="sd-field">Desired shift
                <select value={shiftId} disabled={loadingShifts} onChange={e => setShiftId(e.target.value)}>
                    <option value="">{loadingShifts ? 'Loading shifts…' : shifts.length ? 'Choose a shift' : 'No shifts available'}</option>
                    {shifts.map(s => <option key={s.id} value={s.id}>{s.name} ({s.startTime} – {s.endTime})</option>)}
                </select>
            </label>}
            {error && !seat ? <div className="sd-error sd-row" role="alert">
                {error}<button className="sd-btn" onClick={() => setRetry(n => n + 1)}>Try again</button>
            </div> : !floors || loadingShifts ? <StudentLoading inline variant="map" message="Loading seats…" /> :
                !floors.length ? <p className="sd-box">No seats to display.</p> : <>
                    <div className="sd-switch" role="group" aria-label="Floor">
                        {floors.map((f, index) => <button key={f._id} aria-pressed={floor === index}
                            onClick={() => setFloor(index)}>{f.name}</button>)}
                    </div>
                    {withShift && !shift ? <p className="sd-box">Choose a shift to see which seats are available.</p> :
                        floors[floor]?.rooms.map(room => <section key={room._id}>
                            <div className="sd-row mb-2"><h3 className="sd-heading">{room.name}</h3>
                                <span className="sd-sub">{room.seats.filter(s => !occupied(s)).length} available</span>
                            </div>
                            <RoomPlan room={room} shifts={shifts} onSelect={setSeat}
                                assigned={room.seats.filter(mine).map(s => s.number)}
                                statusFor={s => occupied(s) ? 'Occupied' : 'Available'}
                                legend={<div className="sd-wrap pt-3"><Badge tone="good">Available</Badge>
                                    <Badge tone="bad">Occupied</Badge><Badge tone="info">Your seat</Badge></div>} />
                        </section>)}
                </>}
        </StudentDialog>
        {seat && <StudentDialog size="small" title={'Seat ' + seat.number} icon={Armchair} onClose={back} busy={busy}
            description={mine(seat) ? 'Your current seat' : blocked ? 'Occupied' : 'Available'}
            footer={<>
                <button className="sd-btn" disabled={busy} onClick={back}>Back</button>
                {!blocked && <button className="sd-btn primary" disabled={busy} onClick={submit}>
                    {busy ? <Busy>Submitting…</Busy> : 'Request this seat'}
                </button>}
            </>}>
            {withShift ? <Details rows={[[ 'Shift', shift.name ], [ 'Hours', shift.startTime + ' – ' + shift.endTime ]]} /> :
                <Details rows={[...shifts.map(s => [s.name, '₹' + (seat.shiftPrices?.[s.id] ?? seat.basePrices?.[s.id] ?? 800)]),
                    ...(!isCustom && !shifts.some(s => s.id === 'full') ? [['Full day', '₹' + (seat.basePrices?.full || 1200)]] : [])]} />}
            {error && <p role="alert" className="sd-error">{error}</p>}
        </StudentDialog>}
    </>;
}
