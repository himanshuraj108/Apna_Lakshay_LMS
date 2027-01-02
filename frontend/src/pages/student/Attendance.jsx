import MembershipStatus from '../../components/student/MembershipStatus';
import { LocationPromptModal } from '../../components/portal/AttendanceDialogs';
import { Notice } from '../../components/portal/StudentDialog';
import { Metrics, Panel, Select, Results, Empty, Badge, shortDate } from '../../components/portal/WorkspaceUI';
import { CalendarDays, CalendarCheck, ChartNoAxesColumn, Clock3, Trophy, List } from 'lucide-react';
import { PageHeading } from '../../components/portal/StudentWorkspace';
import { StudentLoading } from '../../components/portal/StudentLoading';
import { useState, useEffect } from 'react';
import api from '../../utils/api';
import AttendanceScanner from '../../components/student/AttendanceScanner';

const Attendance = () => {
    const [filter, setFilter] = useState('all');
    const [attendanceData, setAttendanceData] = useState(null);
    const [access, setAccess] = useState(null);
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
                try { await getLocation(); setShowLocationPrompt(false); setShowScanner(true); }
                catch (geoErr) { setShowLocationPrompt(true); }
            } else { setShowLocationPrompt(false); setShowScanner(true); }
        } finally { setLoadingScanner(false); }
    };

    const fetchAttendance = async () => {
        try {
            const response = await api.get('/student/attendance');
            setAttendanceData(response.data);
            setAccess(null);
        } catch (error) {
            const { status, data } = error.response || {};
            if (status === 403 && data?.message?.includes('Pending seat allocation')) setAccess('pending');
            else if (status === 403 && data?.message?.includes('membership is inactive')) setAccess('inactive');
            else setAccess('error');
        } finally { setLoading(false); }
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
    if (access) return <div className="al-page">
        <PageHeading />
        {access === 'error' ? <div role="alert" className="al-notice">
            Could not load your attendance.
            <button onClick={() => { setLoading(true); fetchAttendance(); }}>Try again</button>
        </div> : <MembershipStatus status={access} embedded back />}
    </div>;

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

            {showLocationPrompt && <LocationPromptModal onClose={() => setShowLocationPrompt(false)}
                onEnable={handleOpenScanner} enabling={loadingScanner} />}
            {scanMessage && <Notice error={scanMessage.type === 'error'} onClose={() => setScanMessage(null)}>{scanMessage.text}</Notice>}

            <div className="al-page">

                {/* ── Header ───────────────────────────────────────── */}
                <PageHeading>
                    <button onClick={() => setShowAnalytics(!showAnalytics)} className="ws-primary">
                        {showAnalytics ? <List /> : <ChartNoAxesColumn />}
                        {showAnalytics ? 'Show Logs' : 'Analytics'}
                    </button>
                </PageHeading>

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
