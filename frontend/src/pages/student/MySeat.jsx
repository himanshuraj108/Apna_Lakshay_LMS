import { useStudentPrompt } from '../../components/portal/StudentDialog';
import { Panel, Badge, Empty } from '../../components/portal/WorkspaceUI';
import { Clock3, Wallet, Map } from 'lucide-react';
import { PageHeading } from '../../components/portal/StudentWorkspace';
import { StudentLoading } from '../../components/portal/StudentLoading';
import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import MembershipStatus from '../../components/student/MembershipStatus';
import { studentStatus } from '../../components/portal/studentStatus';
import useShifts from '../../hooks/useShifts';
import { useAuth } from '../../context/AuthContext';
import api from '../../utils/api';
import RoomPlan from '../../components/portal/RoomPlan';
import { shiftPrice } from '../../components/portal/seatAvailability';

const MySeat = () => {
    const { ask, notify } = useStudentPrompt();
    const { user } = useAuth();
    const [seatData, setSeatData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [releasing, setReleasing] = useState(false);
    const { shifts, getShiftTimeRange } = useShifts();

    useEffect(() => { fetchSeatData(); }, []);

    const fetchSeatData = async () => {
        try {
            const response = await api.get('/student/seat');
            setSeatData(response.data);
        } catch {
            setSeatData(null);
        } finally { setLoading(false); }
    };

    const handleReleaseSeat = async () => {
        if (!await ask('Release this desk?', 'You can choose another available desk later.', 'Release desk')) return;
        setReleasing(true);
        try {
            await api.delete('/walkin/occupy');
            await fetchSeatData();
        } catch (err) {
            notify(err?.response?.data?.message || 'Failed to release seat');
        } finally {
            setReleasing(false);
        }
    };

    if (loading) return <StudentLoading />;

    if (!seatData) return <div className="al-page">
        <PageHeading />
        <div className="al-notice" role="alert">
            Could not load your seat details.
            <button onClick={() => { setLoading(true); fetchSeatData(); }}>Try again</button>
        </div>
    </div>;

    const status = studentStatus(user, seatData);
    if (status !== 'assigned') return <div className="al-page">
        <PageHeading />
        <MembershipStatus status={status} shift={seatData.flexShift} embedded />
    </div>;

    const displaySeats = [];
    if (seatData.seat && !seatData.seat.isTemporary && (seatData.seat.shifts?.length > 0 || (seatData.seat.shift && seatData.seat.shift !== 'N/A'))) {
        const allShifts = seatData.seat.shifts || (seatData.seat.shift ? [{ name: seatData.seat.shift }] : []);
        const seatNums = seatData.seat.seatNumbers || [seatData.seat.number];
        if (seatNums.length > 1) {
            seatNums.forEach((sn, i) => {
                const deskShifts = allShifts.filter(m => m.seatNumber === sn || (!m.seatNumber && i === 0));
                const label = seatData.seat.room?.roomId ? `${seatData.seat.room.roomId} - ${sn}` : sn;
                displaySeats.push({
                    isTemp: false,
                    isWalkinClaim: Boolean(seatData.seat.isWalkinClaim || seatData.todayWalkin),
                    seat: seatData.seat,
                    number: label,
                    shifts: deskShifts.length > 0 ? deskShifts : allShifts,
                    price: seatData.seat.price,
                    floor: seatData.seat.floor,
                    room: seatData.seat.room,
                });
            });
        } else {
            displaySeats.push({
                isTemp: false,
                isWalkinClaim: Boolean(seatData.seat.isWalkinClaim || seatData.todayWalkin),
                seat: seatData.seat,
                number: seatData.seat.room?.roomId ? `${seatData.seat.room.roomId} - ${seatData.seat.number}` : seatData.seat.number,
                shifts: allShifts,
                price: seatData.seat.price ?? (allShifts.length === 1
                    ? seatData.seat.shiftPrices?.[seatData.seat.shiftId ?? allShifts[0]._id] ??
                        seatData.seat.basePrices?.[seatData.seat.shiftId ?? allShifts[0]._id]
                    : null),
                floor: seatData.seat.floor,
                room: seatData.seat.room,
            });
        }
    }
    if (seatData.tempAssignments && seatData.tempAssignments.length > 0) {
        seatData.tempAssignments.forEach(ta => {
            displaySeats.push({
                isTemp: true,
                seat: ta.seat,
                number: ta.seat?.room?.roomId ? `${ta.seat.room.roomId} - ${ta.seat.number}` : ta.seat?.room?.name ? `${ta.seat.room.name} - ${ta.seat.number}` : ta.seat?.number || '?',
                shifts: [{ name: ta.shift?.name, startTime: ta.shift?.startTime, endTime: ta.shift?.endTime }],
                price: 0,
                floor: ta.seat?.floor,
                room: ta.seat?.room,
                note: ta.note
            });
        });
    } else if (seatData.seat && seatData.seat.isTemporary) {
        displaySeats.push({
            isTemp: true,
            seat: seatData.seat,
            number: seatData.seat.room?.roomId ? `${seatData.seat.room.roomId} - ${seatData.seat.number}` : seatData.seat.number,
            shifts: seatData.seat.shifts || (seatData.seat.shift ? [{ name: seatData.seat.shift }] : []),
            price: 0,
            floor: seatData.seat.floor,
            room: seatData.seat.room,
            note: seatData.seat.tempNote
        });
    }

    // Use the primary seat for pricing and map view (if available, else first temp seat)
    const primarySeat = displaySeats[0]?.seat || seatData.seat;
    const room = primarySeat?.room;
    const ordered = [...displaySeats].sort((a, b) => {
        const first = seat => (seat.shifts || []).map(s => s.startTime || '').sort()[0] || '';
        return first(a).localeCompare(first(b));
    });
    return (
        <div>
            <div className="al-page">
                <PageHeading><Link className="ws-btn" to="/student/view-seats"><Map />Seat map</Link></PageHeading>
                <div className="ws-layout ws-seat-layout">
                    <div className="ws-stack">
                        {ordered.map((ds, index) =>
                            <Panel key={index} className="ws-assignment">
                                <div className="ws-pad">
                                    <div className="ws-row">
                                        <span className="ws-label">{ds.isTemp ? 'Temporary seat' : ds.isWalkinClaim ? 'Flexible desk' : 'Assigned seat'}</span>
                                        <Badge tone={ds.isTemp ? 'warn' : 'good'}>{ds.isWalkinClaim ? 'Checked in' : ds.isTemp ? 'Temporary' : 'Active'}</Badge>
                                    </div>
                                    <h2>{ds.number}</h2>
                                    <span>{[ds.floor?.name, ds.room?.name || ds.room?.roomId].filter(Boolean).join(' · ')}</span>
                                </div>
                                <div className="ws-list">
                                    {ds.shifts?.map((s, i) =>
                                        <div key={i} className="ws-line"><Clock3 /><b>{s.name}</b>
                                            <span>{s.startTime && s.endTime && s.startTime + ' – ' + s.endTime}</span></div>)}
                                    {!ds.isWalkinClaim && !ds.isTemp && ds.price != null && <div className="ws-line"><Wallet />Monthly fee<strong>₹{ds.price}</strong></div>}
                                    {ds.isTemp && ds.note && <p className="ws-line">{ds.note}</p>}
                                    {ds.isWalkinClaim && <div className="ws-actions ws-pad">
                                        <button className="ws-btn" onClick={handleReleaseSeat} disabled={releasing}>{releasing ? 'Releasing…' : 'Release desk'}</button>
                                        <Link className="ws-btn ws-primary" to="/student/find-seat">Change desk</Link>
                                    </div>}
                                </div>
                            </Panel>)}
                        {seatData.seat && shifts.length > 0 && <Panel title="Shift prices">
                            <div className="ws-list">
                                {shifts.map(shift => {
                                    const shiftIdStr = (shift._id || shift.id || '').toString();
                                    const isCurrent = seatData.seat.shifts
                                        ? seatData.seat.shifts.some(s => s._id && s._id.toString() === shiftIdStr)
                                        : (seatData.seat.shiftId && seatData.seat.shiftId.toString() === shiftIdStr) || seatData.seat.shift === shift.name;
                                    return <div className="ws-line" key={shiftIdStr}>
                                        <div><b>{shift.name}</b><p className="ws-caption">{getShiftTimeRange(shift)}</p></div>
                                        {isCurrent && <Badge tone="good">Current</Badge>}<b>{shiftPrice(seatData.seat, shiftIdStr)}</b>
                                    </div>;
                                })}
                            </div>
                        </Panel>}
                    </div>
                    <Panel title={room?.name || 'Room layout'}>
                        {room?.seats?.some(s => s && typeof s === 'object') ? (
                            <RoomPlan room={room} shifts={shifts} assigned={seatData.seat?.seatNumbers?.length
                                ? seatData.seat.seatNumbers : [primarySeat.number]} />
                        ) : <Empty icon={Map} title="Room layout unavailable">View the seat map to check other rooms.
                            <Link className="ws-btn" to="/student/view-seats">Explore floors</Link>
                        </Empty>}
                    </Panel>
                </div>
            </div>
        </div>
    );
};

export default MySeat;
