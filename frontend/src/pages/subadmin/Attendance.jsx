import { useState } from 'react';
import { CalendarCheck, ChevronLeft, ChevronRight, LockKeyhole, ScanLine, UserMinus } from 'lucide-react';
import api from '../../utils/api';
import { dayKey, label, matches } from './staffData';
import { Dialog, Feedback, Heading, List, Results, SearchBox, Select, Stats, Submit, Tag, useAction, useRecords } from './StaffUI';

export default function Attendance() {
    const today = dayKey();
    const [date, setDate] = useState(today);
    const [status, setStatus] = useState('');
    const [query, setQuery] = useState('');
    const [bulk, setBulk] = useState('');
    const action = useAction();
    const source = useRecords('/admin/attendance/seat-view/' + date, date === today ? 10000 : 0, action.busy);
    const roster = source.data?.students || [];
    const rows = roster.filter(s => (!status || (status === 'self' ? s.selfMarked : s.status === status)) &&
        matches(query, s.name, s.email, s.seatNumber, s.shiftName));
    const eligible = rows.filter(s => !s.selfMarked && s.status !== bulk);
    const adjust = step => setDate(dayKey(new Date(date).getTime() + step * 86400000));
    const mark = (students, next) => action.run(() => api.post('/admin/attendance', {
        date, attendanceData: students.map(s => ({ studentId: s._id, status: next })),
    }), () => {
        setBulk(''); source.reload();
        return 'Attendance saved for ' + students.length + (students.length === 1 ? ' student.' : ' students.');
    });
    return <>
        <Heading title="Attendance" text="Student check-ins are locked. Today’s roster updates every 10 seconds." source={source} />
        <div className="sa-tools sa-date-tools">
            <button className="sa-icon" onClick={() => adjust(-1)} aria-label="Previous day"><ChevronLeft /></button>
            <input type="date" aria-label="Attendance date" max={today} value={date} onChange={e => {
                if (e.target.value && e.target.value <= today) setDate(e.target.value);
            }} />
            <button className="sa-icon" disabled={date >= today} onClick={() => adjust(1)} aria-label="Next day"><ChevronRight /></button>
            <button className="sa-btn" onClick={() => setDate(today)}>Today</button>
        </div>
        <Feedback action={action} />
        {action.error && !bulk && <p className="sa-error" role="alert">{action.error}</p>}
        <Results source={source}>
            <Stats items={[
                ['Present', roster.filter(s => s.status === 'present').length, CalendarCheck],
                ['Absent', roster.filter(s => s.status === 'absent').length, UserMinus],
                ['Self check-ins', roster.filter(s => s.selfMarked).length, ScanLine],
            ]} />
            <section className="sa-panel">
                <div className="sa-tools">
                    <SearchBox value={query} set={setQuery} placeholder="Name, shift or seat" />
                    <Select label="Attendance status" value={status} set={setStatus}
                        options={[[ '', 'All students'], ['present', 'Present'], ['absent', 'Absent'], ['self', 'Self check-ins'], ['holiday', 'Holiday']]} />
                    {['present','absent'].map(next => <button key={next} className="sa-btn"
                        disabled={action.busy || !rows.some(s => !s.selfMarked && s.status !== next)}
                        onClick={() => { action.clear(); setBulk(next); }}>Mark all {next}</button>)}
                </div>
                <List rows={rows} reset={date + query + status} render={s => <div className="sa-row" key={s._id}>
                    <div><strong>{s.name}</strong><small>{s.seatNumber ? 'Seat ' + s.seatNumber : 'No seat'} · {s.shiftName}</small></div>
                    <div><b>{s.entryTime || s.exitTime ? [s.entryTime || '—', s.exitTime].filter(Boolean).join(' – ') : 'No check-in'}</b>
                        <small>{s.exitTime ? 'Entry and exit' : s.entryTime ? 'Entry' : ''}{s.distanceMeters != null && ' · ' + Math.round(s.distanceMeters) + ' m'}</small></div>
                    <Tag tone={s.status === 'present' ? 'good' : 'warn'}>{label(s.status)}</Tag>
                    {s.selfMarked ? <span className="sa-phone"><LockKeyhole />Self check-in</span> :
                        <button className="sa-btn" disabled={action.busy} onClick={() => mark([s], s.status === 'present' ? 'absent' : 'present')}>
                            {s.status === 'present' ? 'Mark absent' : 'Mark present'}
                        </button>}
                </div>} />
            </section>
        </Results>
        {bulk && <Dialog title="Confirm attendance" close={() => setBulk('')} action={action}>
            <p>Mark {eligible.length} {eligible.length === 1 ? 'student' : 'students'} matching your filters as {bulk} for {date}? Self check-ins will stay unchanged.</p>
            <Submit action={action} label={'Confirm ' + bulk} disabled={!eligible.length} onClick={() => mark(eligible, bulk)} />
        </Dialog>}
    </>;
}
