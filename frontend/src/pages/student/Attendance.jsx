import { Metrics, Panel, Select, Results, Empty, Badge, shortDate } from '../../components/portal/WorkspaceUI';
import { CalendarDays, CalendarCheck, ChartNoAxesColumn, Clock3, Trophy, List } from 'lucide-react';
import { PageHeading } from '../../components/portal/StudentWorkspace';
import { StudentLoading } from '../../components/portal/StudentLoading';
import { useState, useEffect } from 'react';
import api from '../../utils/api';
import { IoCheckmarkCircle, IoCloseCircle, IoAlertCircleOutline } from 'react-icons/io5';
import { motion, AnimatePresence } from 'framer-motion';
import AttendanceScanner from '../../components/student/AttendanceScanner';

const Attendance = () => {
    const [filter, setFilter] = useState('all');
    const [attendanceData, setAttendanceData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [showAnalytics, setShowAnalytics] = useState(false);
    const [showScanner, setShowScanner] = useState(false);
    const [scanMessage, setScanMessage] = useState(null);
    const [showLocationPrompt, setShowLocationPrompt] = useState(false);
    const [loadingScanner, setLoadingScanner] = useState(false);

    useEffect(() => { fetchAttendance(); }, []);

    const getLocation = () =>
        new Promise((resolve, reject) => {
            if (!navigator.geolocation) { reject(new Error('Geolocation not supported.')); return; }
            navigator.geolocation.getCurrentPosition(
                (pos) => resolve({ latitude: pos.coords.latitude, longitude: pos.coords.longitude }),
                () => reject(new Error('Location access denied.')),
                { timeout: 10000, maximumAge: 0 }
            );
        });

    const handleOpenScanner = async () => {
        setLoadingScanner(true);
        try {
            let isLocationRequired = true;
            try {
                const settingsRes = await api.get('/public/settings');
                if (settingsRes.data.success && settingsRes.data.settings.locationAttendance === false) {
                    isLocationRequired = false;
                }
            } catch (err) { console.warn('Failed to fetch location settings'); }

            if (isLocationRequired) {
                try { await getLocation(); setShowScanner(true); }
                catch (geoErr) { setShowLocationPrompt(true); }
            } else { setShowScanner(true); }
        } finally { setLoadingScanner(false); }
    };

    const fetchAttendance = async () => {
        try {
            const response = await api.get('/student/attendance');
            setAttendanceData(response.data);
        } catch (error) { console.error('Error fetching attendance:', error); }
        finally { setLoading(false); }
    };

    const handleQrScan = async (token) => {
        setShowScanner(false);
        try {
            const response = await api.post('/student/attendance/qr-scan', { qrToken: token });
            if (response.data.success) {
                setScanMessage({ type: response.data.type || 'success', text: response.data.message });
                fetchAttendance();
                setTimeout(() => setScanMessage(null), 5000);
            }
        } catch (error) {
            setScanMessage({ type: 'error', text: error.response?.data?.message || 'Scan failed' });
            setTimeout(() => setScanMessage(null), 5000);
        }
    };

    if (loading) return <StudentLoading />;

    const { myAttendance = [], summary = {}, rankings = [], holidays = [] } = attendanceData || {};

    const getHolidayObjForDate = (dateStr) => {
        const d = new Date(dateStr); d.setHours(0, 0, 0, 0);
        return holidays.find(h => { const hd = new Date(h.date); hd.setHours(0, 0, 0, 0); return hd.getTime() === d.getTime(); }) || null;
    };

    const totalMinutes = myAttendance.reduce((acc, curr) => acc + (curr.duration || 0), 0);
    const totalHrs = Math.floor(totalMinutes / 60);
    const totalMins = totalMinutes % 60;
    const pct = summary.percentage || 0;
    const logs = myAttendance.slice().reverse().map(record => {
        const holiday = getHolidayObjForDate(record.date);
        const closed = !!holiday || record.status === 'holiday';
        const status = closed ? (record.entryTime ? 'present' : 'holiday') : record.status === 'present' ? 'present' : 'absent';
        const note = closed ? holiday?.name || record.notes?.replace('Holiday - ', '') || 'Holiday' : record.notes;
        return { ...record, status, note, holiday };
    });
    const filtered = logs.filter(item => filter === 'all' || item.status === filter);
    const now = new Date();
    const hours = Array.from({ length: now.getDate() }, (_, i) =>
        myAttendance.filter(r => new Date(r.date).toDateString() === new Date(now.getFullYear(), now.getMonth(), i + 1).toDateString())
            .reduce((sum, r) => sum + (r.duration || 0), 0) / 60);
    const maxHours = Math.max(1, ...hours);

    return (
        <div>

            {showScanner && <AttendanceScanner onScanSuccess={handleQrScan} onClose={() => setShowScanner(false)} />}

            {/* Location prompt modal */}
            {showLocationPrompt && (
                <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
                    <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }}
                        className="rounded-2xl p-6 max-w-sm w-full relative bg-white border border-amber-200 shadow-xl"
                        style={{}}>
                        <div className="absolute top-0 left-0 right-0 h-[2px] rounded-t-2xl"
                            style={{ background: 'linear-gradient(90deg, #f59e0b, transparent)' }} />
                        <button onClick={() => setShowLocationPrompt(false)}
                            className="absolute top-4 right-4 text-gray-400 hover:text-gray-800 transition-colors">
                            <IoCloseCircle size={22} />
                        </button>
                        <div className="w-12 h-12 rounded-2xl flex items-center justify-center mb-4"
                            style={{ background: 'rgba(245,158,11,0.12)' }}>
                            <IoAlertCircleOutline size={24} className="text-amber-400" />
                        </div>
                        <h3 className="text-gray-900 font-bold text-lg mb-2">Location Access Needed</h3>
                        <p className="text-gray-600 text-sm leading-relaxed mb-5">
                            Admin has enabled location restrictions. Please allow location access in your browser settings to mark attendance via QR scan.
                        </p>
                        <button onClick={() => setShowLocationPrompt(false)}
                            className="w-full py-3 rounded-xl font-bold text-sm transition-opacity hover:opacity-90"
                            style={{ background: 'linear-gradient(135deg, #f59e0b, #fb530e)', color: '#fff' }}>
                            I Understand
                        </button>
                    </motion.div>
                </div>
            )}

            <div className="al-page">

                {/* ── Header ───────────────────────────────────────── */}
                <PageHeading>
                    <button onClick={() => setShowAnalytics(!showAnalytics)} className="ws-primary">
                        {showAnalytics ? <List /> : <ChartNoAxesColumn />}
                        {showAnalytics ? 'Show Logs' : 'Analytics'}
                    </button>
                </PageHeading>

                {/* ── Scan toast ───────────────────────────────────── */}
                <AnimatePresence>
                    {scanMessage && (
                        <motion.div initial={{ opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }}
                            className="mb-5 p-4 rounded-2xl flex items-center gap-3"
                            style={{
                                background: scanMessage.type === 'error' ? 'rgba(239,68,68,0.08)' : 'rgba(34,197,94,0.08)',
                                border: scanMessage.type === 'error' ? '1px solid rgba(239,68,68,0.2)' : '1px solid rgba(34,197,94,0.2)',
                            }}>
                            {scanMessage.type === 'error'
                                ? <IoCloseCircle size={20} className="text-red-400 shrink-0" />
                                : <IoCheckmarkCircle size={20} className="text-green-400 shrink-0" />}
                            <p className="font-semibold text-sm text-gray-900">{scanMessage.text}</p>
                        </motion.div>
                    )}
                </AnimatePresence>

                <Metrics items={[
                    ['Attendance', pct + '%', ChartNoAxesColumn],
                    ['Days present', summary.present || 0, CalendarCheck],
                    ['Days logged', summary.total || 0, CalendarDays],
                    ['Study time', totalHrs + 'h ' + totalMins + 'm', Clock3],
                ]} />
                <div className="ws-layout">
                    <div className="ws-stack">
                        {showAnalytics ? (
                            <Panel title="Study hours" actions={<span className="ws-muted">{now.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}</span>}>
                                <div className="ws-chart">
                                    {hours.map((h, i) => (
                                        <div key={i} title={'Day ' + (i + 1) + ' · ' + h.toFixed(1) + ' hours'}>
                                            <span style={{ height: Math.max(1, h / maxHours * 85) + '%' }} />
                                            <small>{i % Math.ceil(hours.length / 10) === 0 ? i + 1 : ''}</small>
                                        </div>
                                    ))}
                                </div>
                                <p className="ws-muted ws-pad">Daily total for the current month. Each bar combines all visits that day.</p>
                            </Panel>
                        ) : (
                            <Panel title="Attendance log" actions={
                                <Select label="Attendance status" value={filter} onChange={setFilter}>
                                    <option value="all">All days</option><option value="present">Present</option>
                                    <option value="absent">Absent</option><option value="holiday">Holiday</option>
                                </Select>
                            }>
                                {!filtered.length ? <Empty icon={CalendarDays} title="No matching days">Visits will appear here after check-in.</Empty> :
                                    <Results rows={filtered} key={filter}>{rows =>
                                        <table className="ws-table adapt ws-log">
                                            <thead><tr><th>Date</th><th>Status</th><th>In</th><th>Out</th><th>Duration</th></tr></thead>
                                            <tbody>{rows.map(r => (
                                                <tr key={r._id || r.date}>
                                                    <td><strong>{shortDate(r.date)}</strong>
                                                        {r.note && <span className="ws-caption">{r.note}
                                                            {r.holiday?.isPartial && r.holiday.startTime && r.holiday.endTime && ' · ' + r.holiday.startTime + ' – ' + r.holiday.endTime}
                                                        </span>}
                                                    </td>
                                                    <td><Badge tone={{ present: 'good', holiday: 'warn', absent: 'bad' }[r.status]}>
                                                        {{ present: 'Present', holiday: 'Holiday', absent: 'Absent' }[r.status]}
                                                    </Badge></td>
                                                    <td data-label="Check-in">{r.entryTime || '—'}</td>
                                                    <td data-label="Check-out">{r.exitTime || '—'}</td>
                                                    <td data-label="Duration">{r.duration ? Math.floor(r.duration / 60) + 'h ' + r.duration % 60 + 'm' : '—'}</td>
                                                </tr>
                                            ))}</tbody>
                                        </table>
                                    }</Results>}
                            </Panel>
                        )}
                    </div>
                    <aside className="ws-stack">
                        <Panel className="ws-pad">
                            <div className="ws-row"><h2 className="ws-title">Attendance goal</h2>
                                <Badge tone={pct >= 76 ? 'good' : 'warn'}>{pct >= 76 ? 'On track' : 'Below target'}</Badge>
                            </div>
                            <div className="ws-progress"><span style={{ width: Math.min(pct, 100) + '%' }} /><i style={{ left: '76%' }} /></div>
                            <div className="ws-row ws-caption"><span>{pct}% attended</span><span>Target 76%</span></div>
                        </Panel>
                        <Panel title="Attendance ranking">
                            {!rankings.length ? <Empty icon={Trophy} title="No rankings yet" /> :
                                <Results rows={rankings} pageSize={6}>{rows =>
                                    <ol className="ws-list">{rows.map(r =>
                                        <li key={r.studentId} className={'ws-line' + (r.isMe ? ' me' : '')}>
                                            <span className="ws-caption">#{r.rank}</span><b>{r.name}{r.isMe && ' (you)'}</b><span>{r.percentage}%</span>
                                        </li>)}</ol>
                                }</Results>}
                        </Panel>
                    </aside>
                </div>
            </div>
        </div>
    );
};

export default Attendance;
