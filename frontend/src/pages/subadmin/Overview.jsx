import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Armchair, ArrowUpRight, CalendarClock, ClipboardList, RefreshCw, Users, Wallet } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { StaffLoading } from './StaffLoading';
import { Dialog, Stats, useRecords } from './StaffUI';
import { activeHolidays, dateLabel, rupees } from './staffData';

const storageKey = 'lms_subadmin_ack_holidays_v1';
const holidayId = h => h._id + '_' + (h.updatedAt || h.date || '');

function Holidays({ holidays }) {
    const [read, setRead] = useState(() => {
        try { return JSON.parse(localStorage.getItem(storageKey)) || {}; } catch { return {}; }
    });
    const [mode, setMode] = useState('auto');
    const latest = holidays.filter(h => !read[holidayId(h)]);
    const shown = mode === 'all' ? holidays : latest;
    const groups = new Map();
    for (const h of shown) {
        const key = h.batchId || [h.name, h.isPartial, h.startTime, h.endTime, h.description].join('-');
        if (!groups.has(key)) groups.set(key, { ...h, dates: [] });
        groups.get(key).dates.push(dateLabel(h.dateIST || h.date));
    }
    function confirm() {
        const next = { ...read };
        holidays.forEach(h => { next[holidayId(h)] = true; });
        setRead(next);
        setMode('auto');
        try { localStorage.setItem(storageKey, JSON.stringify(next)); } catch { /* In-memory acknowledgement */ }
    }
    if (!holidays.length) return null;
    return <>
        <button className="sa-holiday" onClick={() => setMode('all')}>
            <CalendarClock /><strong>{holidays[0].name}</strong>
            {dateLabel(holidays[0].dateIST || holidays[0].date)}<span>View holiday schedule</span>
        </button>
        {mode !== 'later' && shown.length > 0 && <Dialog title="Holiday schedule" close={() => setMode('later')}>
            {[...groups].map(([key, item]) => <section className="sa-message" key={key}>
                <h3>{item.name}</h3>
                <strong>{item.isPartial ? item.startTime + ' – ' + item.endTime : 'Closed all day'}</strong>
                <p>{item.dates.join(' · ')}</p>
                {item.description && <p>{item.description.replaceAll('---', '\n')}</p>}
            </section>)}
            <p>Holiday absences do not reduce attendance. Students who check in are counted as present.</p>
            <div className="sa-actions">
                <button className="sa-btn" onClick={() => setMode('later')}>Remind me later</button>
                <button className="sa-btn sa-primary" onClick={confirm}>Got it</button>
            </div>
        </Dialog>}
    </>;
}

export default function Overview({ links, icons }) {
    const { user } = useAuth();
    const base = useRecords('/admin/dashboard');
    const live = useRecords('/admin/dashboard/live');
    const [now, setNow] = useState(new Date());
    useEffect(() => {
        const timer = setInterval(() => setNow(new Date()), 30000);
        return () => clearInterval(timer);
    }, []);
    const data = { ...base.data?.data, ...live.data?.metrics };
    const busy = base.loading || live.loading;
    const today = now.toLocaleString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata' });
    return <>
        <div className="sa-welcome">
            <p>{today} · {now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Kolkata' })}</p>
            <h1>Welcome, {user.name?.split(' ')[0]}</h1>
            <button className="sa-btn" onClick={() => { base.reload(); live.reload(); }} disabled={busy}>
                <RefreshCw />Refresh overview
            </button>
        </div>
        <Holidays holidays={activeHolidays(data.activeHolidays, now)} />
        {(base.error || live.error) && <p className="sa-error" role="alert">Some figures couldn’t load. Refresh the overview to retry.</p>}
        {busy && !base.data && !live.data ? <StaffLoading inline /> : <>
            <Stats items={[
                ['Occupied seats', data.occupiedSeats == null ? '—' : data.occupiedSeats + ' / ' + data.totalSeats, Armchair,
                    data.acVacantSeats != null && data.acVacantSeats + ' AC and ' + data.nonAcVacantSeats + ' non-AC vacant'],
                ['Active students', data.activeStudents, Users, data.totalStudents != null && data.totalStudents + ' registered'],
                ['Collected today', rupees(data.todayFeesCollected), Wallet, data.feesCollected != null && rupees(data.feesCollected) + ' collected overall'],
                ['Pending requests', data.pendingRequests, ClipboardList, 'Awaiting review'],
            ]} />
            <div className="sa-section"><h2>Your modules</h2><span>{links.length} enabled</span></div>
            {links.length ? <div className="sa-modules">
                {links.map(({ key, title, path, description }) => {
                    const Icon = icons[key];
                    return <Link to={path} key={key}>
                        <span className="sa-symbol"><Icon /></span><div><h3>{title}</h3><p>{description}</p></div><ArrowUpRight />
                    </Link>;
                })}
            </div> : <section className="sa-panel sa-empty"><h2>No modules assigned</h2>Contact the library administrator to enable tools for this account.</section>}
        </>}
    </>;
}
