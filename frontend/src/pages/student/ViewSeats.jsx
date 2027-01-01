import { PageHeading } from '../../components/portal/StudentWorkspace';
import { StudentLoading } from '../../components/portal/StudentLoading';
import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import StudentRoomGrid from '../../components/student/StudentRoomGrid';
import SeatDetailsModal from '../../components/student/SeatDetailsModal';
import api from '../../utils/api';
import { IoGridOutline, IoCheckmarkCircle, IoCloseCircle } from 'react-icons/io5';

const ViewSeats = () => {
    const [floors, setFloors] = useState([]);
    const [loading, setLoading] = useState(true);
    const [selectedFloor, setSelectedFloor] = useState(0);
    const [seatDetailsModal, setSeatDetailsModal] = useState({ isOpen: false, seat: null });

    useEffect(() => { fetchFloors(); }, []);

    const fetchFloors = async () => {
        try {
            const response = await api.get('/public/seats');
            setFloors(response.data.floors);
        } catch (error) { console.error('Error fetching floors:', error); }
        finally { setLoading(false); }
    };

    const handleSeatClick = (seat) => setSeatDetailsModal({ isOpen: true, seat });
    const currentFloor = floors[selectedFloor];
    const totalSeats = currentFloor?.rooms.reduce((a, r) => a + r.seats.length, 0) || 0;
    const occupied = currentFloor?.rooms.reduce((a, r) => a + r.seats.filter(s => s.isOccupied).length, 0) || 0;
    const available = totalSeats - occupied;

    const statCards = [
        { label: 'Total Seats', value: totalSeats, icon: IoGridOutline,     accent: '#6366F1', accentBg: 'rgba(99,102,241,0.08)', accentBorder: 'rgba(99,102,241,0.2)' },
        { label: 'Occupied',    value: occupied,    icon: IoCloseCircle,     accent: '#EF4444', accentBg: 'rgba(239,68,68,0.08)',  accentBorder: 'rgba(239,68,68,0.2)'  },
        { label: 'Available',   value: available,   icon: IoCheckmarkCircle, accent: '#10B981', accentBg: 'rgba(16,185,129,0.08)', accentBorder: 'rgba(16,185,129,0.2)' },
    ];

    return (
        <div>
            <div className="al-page">
                <PageHeading />

                {loading ? <StudentLoading inline /> : (
                    <>
                        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}
                            className="flex gap-2 mb-6 p-1 rounded-2xl border w-fit overflow-x-auto"
                            style={{ background: '#f1f2f5', borderColor: '#d9dae0' }}>
                            {floors.map((floor, index) => (
                                <button key={floor._id} onClick={() => setSelectedFloor(index)}
                                    className="px-5 py-2.5 rounded-xl text-sm font-semibold transition-all whitespace-nowrap"
                                    style={selectedFloor === index
                                        ? { background: '#FFFFFF', color: '#c43c06', border: '1.5px solid #ffd1b9', boxShadow: '0 2px 8px rgba(35,43,57,0.1)' }
                                        : { color: '#575b67', border: '1.5px solid transparent' }}>
                                    {floor.name}
                                </button>
                            ))}
                        </motion.div>

                        {currentFloor && (
                            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }}
                                className="grid grid-cols-3 gap-4 mb-6">
                                {statCards.map(({ label, value, icon: Icon, accent, accentBg, accentBorder }, idx) => (
                                    <motion.div key={label} initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.1 + idx * 0.06 }}
                                        className="relative rounded-2xl p-4 overflow-hidden"
                                        style={{ background: '#FFFFFF', border: '1.5px solid #d9dae0', boxShadow: '0 2px 12px rgba(35,43,57,0.06)' }}>
                                        <div className="absolute top-0 left-0 right-0 h-[3px] rounded-t-2xl"
                                            style={{ background: "linear-gradient(90deg," + accent + "," + accent + "80,transparent)" }} />
                                        <div className="flex items-center gap-3 mt-1">
                                            <div className="p-2 rounded-xl shrink-0" style={{ background: accentBg, border: "1px solid " + accentBorder }}>
                                                <Icon size={16} style={{ color: accent }} />
                                            </div>
                                            <div>
                                                <p className="text-[11px] uppercase tracking-wider font-semibold" style={{ color: '#575b67' }}>{label}</p>
                                                <p className="text-2xl font-black" style={{ color: '#11131e' }}>{value}</p>
                                            </div>
                                        </div>
                                    </motion.div>
                                ))}
                            </motion.div>
                        )}

                        {currentFloor && (
                            <div className="space-y-5">
                                {currentFloor.rooms.map((room, idx) => (
                                    <motion.div key={room._id} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 + idx * 0.08 }}
                                        className="rounded-2xl p-5"
                                        style={{ background: '#FFFFFF', border: '1.5px solid #d9dae0', boxShadow: '0 2px 12px rgba(35,43,57,0.06)' }}>
                                        <div className="flex items-center gap-3 mb-4">
                                            <div className="p-1.5 rounded-lg" style={{ background: '#e74607' }}>
                                                <IoGridOutline size={14} className="text-white" />
                                            </div>
                                            <h3 className="font-bold" style={{ color: '#11131e' }}>{room.name}</h3>
                                            <span className="ml-auto text-xs px-2 py-1 rounded-lg font-semibold"
                                                style={{ background: '#fff3e8', border: '1px solid #ffd1b9', color: '#c43c06' }}>
                                                {room.seats.filter(s => !s.isOccupied).length} free
                                            </span>
                                        </div>
                                        <StudentRoomGrid room={room} onSeatClick={handleSeatClick} />
                                    </motion.div>
                                ))}
                            </div>
                        )}

                        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.4 }}
                            className="mt-6 flex flex-wrap items-center gap-3 sm:gap-6 p-4 rounded-2xl w-fit"
                            style={{ background: '#FFFFFF', border: '1.5px solid #d9dae0', boxShadow: '0 2px 8px rgba(35,43,57,0.05)' }}>
                            <span className="text-xs uppercase tracking-widest font-bold" style={{ color: '#575b67' }}>Legend</span>
                            {[{ color: '#22C55E', label: 'Available' }, { color: '#EF4444', label: 'Occupied' }, { color: '#fb530e', label: 'Your Seat' }].map(({ color, label }) => (
                                <div key={label} className="flex items-center gap-2">
                                    <span className="w-4 h-4 rounded-md" style={{ background: color, opacity: 0.85 }} />
                                    <span className="text-xs" style={{ color: '#575b67' }}>{label}</span>
                                </div>
                            ))}
                        </motion.div>
                    </>
                )}
                <SeatDetailsModal isOpen={seatDetailsModal.isOpen} onClose={() => setSeatDetailsModal({ isOpen: false, seat: null })} seat={seatDetailsModal.seat} />
            </div>
        </div>
    );
};

export default ViewSeats;
