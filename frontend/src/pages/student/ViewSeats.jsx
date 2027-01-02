import { Panel, Empty, Metrics, Select, Badge } from '../../components/portal/WorkspaceUI';
import { Clock3, Map, Armchair, CircleCheck, Users, RefreshCw } from 'lucide-react';
import { PageHeading } from '../../components/portal/StudentWorkspace';
import { StudentLoading } from '../../components/portal/StudentLoading';
import { useState, useEffect } from 'react';
import RoomPlan, { SeatDetails } from '../../components/portal/RoomPlan';
import { seatStatus } from '../../components/portal/seatAvailability';
import useShifts from '../../hooks/useShifts';
import api from '../../utils/api';

const ViewSeats = () => {
    const [floors, setFloors] = useState([]);
    const [loading, setLoading] = useState(true);
    const [selectedFloor, setSelectedFloor] = useState(0);
    const [selectedSeat, setSelectedSeat] = useState(null);
    const [roomId, setRoomId] = useState('all');
    const [error, setError] = useState(false);
    const { shifts, loading: loadingShifts } = useShifts();

    useEffect(() => { fetchFloors(); }, []);

    const fetchFloors = async () => {
        setLoading(true);
        setError(false);
        try {
            const response = await api.get('/public/seats');
            const next = response.data.floors || [];
            setFloors(next);
            const floor = next[selectedFloor] ? selectedFloor : 0;
            setSelectedFloor(floor);
            if (!next[floor]?.rooms.some(r => r._id === roomId)) setRoomId('all');
        } catch (error) { setError(true); }
        finally { setLoading(false); }
    };

    const currentFloor = floors[selectedFloor];
    const rooms = (currentFloor?.rooms || []).filter(room => roomId === 'all' || room._id === roomId);
    const counts = { Available: 0, Partial: 0, Occupied: 0 };
    for (const room of rooms) {
        for (const seat of room.seats) counts[seatStatus(seat, shifts)]++;
    }

    return (
        <div>
            <div className="al-page">
                <PageHeading>
                    <button className="ws-btn" onClick={fetchFloors} disabled={loading}><RefreshCw />Refresh</button>
                </PageHeading>
                {loading || loadingShifts ? <StudentLoading inline /> : error ?
                    <Panel><Empty title="Could not load the seat map">Use Refresh to try again.</Empty></Panel> : !currentFloor ?
                    <Panel><Empty icon={Map} title="No floors available">Check back when the library publishes a floor plan.</Empty></Panel> : <>
                    <Metrics items={[
                        ['Seats', counts.Available + counts.Partial + counts.Occupied, Armchair],
                        ['Available', counts.Available, CircleCheck],
                        ['Partial', counts.Partial, Clock3],
                        ['Occupied', counts.Occupied, Users],
                    ]} />
                    <div className="ws-toolrow">
                        <Select label="Floor" value={selectedFloor} onChange={id => { setSelectedFloor(Number(id)); setRoomId('all'); }}>
                            {floors.map((floor, i) => <option key={floor._id} value={i}>{floor.name}</option>)}
                        </Select>
                        <Select label="Room" value={roomId} onChange={setRoomId}>
                            <option value="all">All rooms</option>
                            {currentFloor.rooms.map(room => <option key={room._id} value={room._id}>{room.name}</option>)}
                        </Select>
                    </div>
                    <div className="ws-stack">
                        {rooms.map(room =>
                            <Panel key={room._id} title={room.name} actions={<Badge>{room.seats.length} seats</Badge>}>
                                <RoomPlan room={room} shifts={shifts} onSelect={setSelectedSeat} />
                            </Panel>)}
                        {!rooms.length && <Panel><Empty title="No rooms on this floor" /></Panel>}
                    </div>
                </>}
                {selectedSeat && <SeatDetails seat={selectedSeat} shifts={shifts} close={() => setSelectedSeat(null)} />}
            </div>
        </div>
    );
};

export default ViewSeats;
