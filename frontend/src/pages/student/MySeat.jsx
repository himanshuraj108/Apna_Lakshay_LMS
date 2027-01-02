import { useStudentPrompt } from '../../components/portal/StudentDialog';
import { Panel, Badge, Empty } from '../../components/portal/WorkspaceUI';
import { Clock3, Wallet, Map } from 'lucide-react';
import { PageHeading } from '../../components/portal/StudentWorkspace';
import { StudentLoading } from '../../components/portal/StudentLoading';
import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import useShifts from '../../hooks/useShifts';
import { useAuth } from '../../context/AuthContext';
import api from '../../utils/api';
import { IoLocationOutline, IoTimeOutline, IoSadOutline, IoDesktopOutline } from 'react-icons/io5';
import RoomPlan from '../../components/portal/RoomPlan';
import { shiftPrice } from '../../components/portal/seatAvailability';

/* ─── Background ─────────────────────────────────────────────────── */

/* ─── Detail chip ──────────────────────────────────────────────────── */
const DetailChip = ({ icon: Icon, label, value, accentColor }) => (
    <div className="relative flex items-center gap-3.5 rounded-2xl overflow-hidden"
        style={{ padding: '14px 16px', background: '#FFFFFF', border: '1.5px solid #d9dae0', boxShadow: '0 4px 20px rgba(35,43,57,0.07)' }}>
        <div className="absolute left-0 top-3 bottom-3 w-[3px] rounded-full" style={{ background: accentColor }} />
        <div className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0" style={{ background: `${accentColor}18` }}>
            <Icon size={17} style={{ color: accentColor }} />
        </div>
        <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-wider mb-0.5" style={{ color: '#575b67' }}>{label}</p>
            <p className="font-bold text-sm truncate" style={{ color: '#11131e' }}>{value}</p>
        </div>
    </div>
);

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
        } catch (error) { console.error('Error fetching seat:', error); }
        finally { setLoading(false); }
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

    const flexShift = seatData?.flexShift || user?.flexShift;
    const isWaiting = seatData?.isWaiting || user?.studentType === 'waitingList' || seatData?.studentType === 'waitingList';
    const isWalkin = !isWaiting && (seatData?.isWalkin || user?.studentType === 'walkin' || Boolean(flexShift?.startTime));

    /* ── No seat ─────────────────────────────────────────────────── */
    if (!seatData?.seat && (!seatData?.tempAssignments || seatData.tempAssignments.length === 0)) {
        if (isWaiting) {
            const shiftTimeStr = flexShift?.startTime && flexShift?.endTime
                ? `${flexShift.startTime} – ${flexShift.endTime}`
                : '';
            return (
                <div>
                    <div className="al-page al-reading">
                        <PageHeading />
                        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
                            className="p-8 rounded-2xl relative overflow-hidden"
                            style={{ background: '#FFFFFF', border: '1.5px solid #d9dae0', boxShadow: '0 4px 20px rgba(124,58,237,0.08)' }}>
                            <div className="absolute top-0 left-0 right-0 h-[3px]" style={{ background: 'linear-gradient(90deg, #6d28d9, #8b5cf6)' }} />
                            <div className="flex items-center gap-3 mb-6">
                                <div className="w-12 h-12 rounded-2xl flex items-center justify-center shadow-xs"
                                    style={{ background: 'linear-gradient(135deg, #6d28d9, #8b5cf6)', color: '#FFFFFF' }}>
                                    <IoTimeOutline size={24} />
                                </div>
                                <div>
                                    <div className="flex items-center gap-2">
                                        <h2 className="text-xl font-black text-[#11131e]">Waiting List Queue</h2>
                                        <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-md bg-purple-100 text-purple-700 border border-purple-200">
                                            In Queue
                                        </span>
                                    </div>
                                    <p className="text-xs text-stone-500 mt-0.5">Awaiting Physical Desk Vacancy</p>
                                </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-6">
                                <DetailChip
                                    icon={IoTimeOutline}
                                    label="Demanded Timing"
                                    value={shiftTimeStr ? `${flexShift?.label ? `${flexShift.label}: ` : ''}${shiftTimeStr}` : 'Preferred Shift'}
                                    accentColor="#7C3AED"
                                />
                                <DetailChip
                                    icon={IoLocationOutline}
                                    label="Desk Status"
                                    value="Awaiting Allotment"
                                    accentColor="#6D28D9"
                                />
                            </div>

                            <div className="p-4 rounded-xl mb-6" style={{ background: '#F5F3FF', border: '1px solid #DDD6FE' }}>
                                <p className="text-xs font-semibold text-purple-950 leading-relaxed">
                                    Your application is currently on the waiting list. Library administration will assign your physical desk and shift as soon as a vacancy is available.
                                </p>
                            </div>

                            <div className="flex flex-col sm:flex-row gap-3">
                                <Link to="/student/find-seat" className="flex-1">
                                    <motion.button whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}
                                        className="w-full py-3.5 rounded-xl font-bold text-sm text-white flex items-center justify-center gap-2 cursor-pointer shadow-md"
                                        style={{ background: 'linear-gradient(135deg, #6d28d9, #8b5cf6)' }}>
                                        <IoDesktopOutline size={16} />
                                        <span>Find a Seat</span>
                                    </motion.button>
                                </Link>
                                <Link to="/student" className="flex-1">
                                    <motion.button whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}
                                        className="w-full py-3.5 rounded-xl font-bold text-sm flex items-center justify-center gap-2 cursor-pointer shadow-sm"
                                        style={{ background: '#FFFFFF', border: '1.5px solid #DDD6FE', color: '#6D28D9' }}>
                                        <span>Dashboard</span>
                                    </motion.button>
                                </Link>
                            </div>
                        </motion.div>
                    </div>
                </div>
            );
        }
        if (isWalkin) {
            const shiftTimeStr = flexShift?.startTime && flexShift?.endTime
                ? `${flexShift.startTime} – ${flexShift.endTime}`
                : '';
            return (
                <div>
                    <div className="al-page al-reading">
                        <PageHeading />
                        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
                            className="p-8 rounded-2xl relative overflow-hidden"
                            style={{ background: '#FFFFFF', border: '1.5px solid #d9dae0', boxShadow: '0 4px 20px rgba(35,43,57,0.07)' }}>
                            <div className="absolute top-0 left-0 right-0 h-[3px]" style={{ background: 'linear-gradient(90deg, #fb530e, #c43c06)' }} />
                            <div className="flex items-center gap-3 mb-6">
                                <div className="w-12 h-12 rounded-2xl flex items-center justify-center shadow-xs"
                                    style={{ background: '#e74607', color: '#FFFFFF' }}>
                                    <IoDesktopOutline size={24} />
                                </div>
                                <div>
                                    <div className="flex items-center gap-2">
                                        <h2 className="text-xl font-black text-[#11131e]">Flexible Seating</h2>
                                        <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-md bg-orange-100 text-orange-700 border border-orange-200">
                                            Flex Scholar
                                        </span>
                                    </div>
                                    <p className="text-xs text-stone-500 mt-0.5">Open Seating Membership</p>
                                </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-6">
                                <DetailChip
                                    icon={IoTimeOutline}
                                    label="Allowed Hours"
                                    value={shiftTimeStr ? `${flexShift.label ? `${flexShift.label}: ` : ''}${shiftTimeStr}` : 'Demanded Window'}
                                    accentColor="#c43c06"
                                />
                                <DetailChip
                                    icon={IoLocationOutline}
                                    label="Desk Space"
                                    value="Any Available Desk"
                                    accentColor="#10B981"
                                />
                            </div>

                            <div className="p-4 rounded-xl mb-6" style={{ background: '#f8f8f9', border: '1px solid #ffd1b9' }}>
                                <p className="text-xs font-semibold text-orange-950 leading-relaxed">
                                    You have a flexible seating allotment. You can choose any unoccupied desk during your allotted shift time.
                                </p>
                            </div>

                            <Link to="/student/find-seat">
                                <motion.button whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}
                                    className="w-full py-3.5 rounded-xl font-bold text-sm text-white flex items-center justify-center gap-2 cursor-pointer shadow-md"
                                    style={{ background: '#e74607' }}>
                                    <IoDesktopOutline size={16} />
                                    <span>Find a Seat</span>
                                </motion.button>
                            </Link>
                        </motion.div>
                    </div>
                </div>
            );
        }

        return (
            <div>
                <div className="al-page al-reading">
                    <PageHeading />
                    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
                        className="text-center py-16 px-6 rounded-2xl"
                        style={{ background: '#FFFFFF', border: '1.5px solid #d9dae0', boxShadow: '0 4px 20px rgba(35,43,57,0.07)' }}>
                        <div className="w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-4"
                            style={{ background: '#FEF3C7' }}>
                            <IoSadOutline size={30} style={{ color: '#F59E0B' }} />
                        </div>
                        <h2 className="text-xl font-bold mb-2" style={{ color: '#11131e' }}>No Seat Assigned</h2>
                        <p className="text-sm mb-6" style={{ color: '#575b67' }}>Contact admin to get a seat allocated or search for open desks.</p>
                        <Link to="/student/find-seat">
                            <motion.button whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}
                                className="px-6 py-3 rounded-xl font-bold text-sm text-white inline-flex items-center justify-center gap-2 cursor-pointer shadow-md"
                                style={{ background: '#e74607' }}>
                                <IoDesktopOutline size={16} />
                                <span>Find a Seat</span>
                            </motion.button>
                        </Link>
                    </motion.div>
                </div>
            </div>
        );
    }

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
