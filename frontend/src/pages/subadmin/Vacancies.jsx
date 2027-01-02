import { useState } from 'react';
import { Bell, Snowflake } from 'lucide-react';
import api from '../../utils/api';
import { matches, rupees } from './staffData';
import { Dialog, Feedback, Heading, List, Results, SearchBox, Select, Submit, Tabs, Tag, useAction, useRecords } from './StaffUI';

function VacancyAlert({ shift, close, action }) {
    const { shiftId, shiftName, shiftTime } = shift;
    const [startTime = '', endTime = ''] = (shiftTime || '').split(/\s+[–-]\s+/);
    const source = useRecords('/admin/shifts/waitlist-candidates?' + new URLSearchParams({ shiftId, shiftName, startTime, endTime }));
    const [selected, setSelected] = useState([]);
    const [search, setSearch] = useState('');
    const [match, setMatch] = useState(false);
    const [email, sendEmail] = useState(true);
    const [app, sendApp] = useState(true);
    const rows = (source.data?.students || []).filter(s => (!match || s.isShiftMatch) && matches(search, s.name, s.mobile, s.email));
    const all = rows.length && rows.every(s => selected.includes(s._id));
    function submit(e) {
        e.preventDefault();
        const form = new FormData(e.currentTarget);
        action.run(() => api.post('/admin/shifts/notify-vacancy', {
            shiftId, shiftName, shiftTime, startTime, endTime, studentIds: selected,
            availableCount: Number(form.get('count')), customMessage: form.get('message').trim() || undefined,
            sendEmail: email, sendInApp: app,
        }), data => { close(); return data.message || 'Waiting list notified.'; });
    }
    return <Dialog title="Notify waiting list" close={close} action={action}>
        <p>{shiftName} · {shiftTime}</p>
        <form onSubmit={submit}>
            <label>Available seats<input name="count" type="number" min="1" max={shift.vacant} defaultValue={shift.vacant} required /></label>
            <SearchBox value={search} set={setSearch} placeholder="Find recipients" />
            <label className="sa-check"><input type="checkbox" checked={match} onChange={e => setMatch(e.target.checked)} />Only matching shifts</label>
            <Results source={source}>
                <button type="button" className="sa-link" onClick={() => setSelected(all ?
                    selected.filter(id => !rows.some(s => s._id === id)) : [...new Set([...selected, ...rows.map(s => s._id)])])}>
                    {all ? 'Clear visible' : 'Select visible'} ({rows.length})
                </button>
                <div className="sa-choices">{rows.map(s => <label key={s._id} className="sa-check">
                    <input type="checkbox" checked={selected.includes(s._id)} onChange={e => setSelected(e.target.checked ?
                        [...selected, s._id] : selected.filter(id => id !== s._id))} />
                    {s.name} · {s.mobile || s.email}
                </label>)}{!rows.length && 'No matching students'}</div>
            </Results>
            <label>Optional message<textarea name="message" rows={2} /></label>
            <div className="sa-actions">
                <label className="sa-check"><input type="checkbox" checked={app} onChange={e => sendApp(e.target.checked)} />In-app</label>
                <label className="sa-check"><input type="checkbox" checked={email} onChange={e => sendEmail(e.target.checked)} />Email</label>
            </div>
            <Submit action={action} disabled={!selected.length || (!app && !email)} label={'Notify selected (' + selected.length + ')'} />
        </form>
    </Dialog>;
}

export default function Vacancies() {
    const source = useRecords('/admin/vacant-seats');
    const [query, search] = useState('');
    const [floor, setFloor] = useState('');
    const [shiftId, setShift] = useState('');
    const [ac, setAc] = useState('');
    const [view, setView] = useState('grid');
    const [alert, open] = useState(null);
    const action = useAction();
    const slots = source.data?.vacantSlots || [];
    const shifts = source.data?.shiftSummary || [];
    const shift = shifts.find(s => s.shiftId === shiftId);
    const rows = slots.filter(s => (!shift || s.shiftId === shift.shiftId) && (!floor || s.floorName === floor) &&
        (!ac || (ac === 'ac' ? s.hasAc : !s.hasAc)) && matches(query, s.roomName, s.floorName, s.seatNumber, s.shiftName));
    const floors = [...new Set(slots.map(s => s.floorName))];
    return <>
        <Heading title="Vacant seats" source={source} text="Select a shift to check availability or notify students.">
            {shift?.vacant > 0 && <button className="sa-btn sa-primary" onClick={() => open(shift)}><Bell />Notify waiting list</button>}
        </Heading>
        <Feedback action={action} />
        <Results source={source}>
            <div className="sa-shifts">
                {shifts.map(item => <button key={item.shiftId} aria-pressed={item === shift} onClick={() => setShift(item === shift ? '' : item.shiftId)}>
                    <b>{item.shiftName}</b><small>{item.shiftTime}</small>
                    <strong>{item.vacant} <small>of {item.total} available</small></strong>
                    <small>{item.fullCount ?? 0} full shift · {item.partialCount ?? 0} partial</small>
                </button>)}
            </div>
            <section className="sa-panel">
                <div className="sa-tools">
                    <SearchBox placeholder="Seat, room or shift" value={query} set={search} />
                    <Select label="Floor" value={floor} set={setFloor} options={[[ '', 'All floors'], ...floors.map(f => [f,f])]} />
                    <Select label="Cooling" value={ac} set={setAc} options={[[ '', 'All rooms'], ['ac','AC'], ['non','Non-AC']]} />
                    <Select label="View" value={view} set={setView} options={[[ 'grid','Grid'],['list','List']]} />
                </div>
                <Tabs label="Vacancy filter" value={shift?.shiftId || ''} set={setShift}
                    items={[[ '', 'All shifts', slots.length], ...shifts.map(s => [s.shiftId, s.shiftName])]} />
                <List rows={rows} reset={[query, shiftId, floor, ac, view].join('|')} className={view === 'grid' ? 'sa-cards' : ''}
                    render={slot => <div key={slot.seatId + slot.shiftId} className={view === 'grid' ? 'sa-id-entry' : 'sa-row'}>
                        <div><strong>Seat {slot.seatNumber}</strong><small>{slot.roomName} · {slot.floorName}</small></div>
                        <div><b>{slot.shiftName}</b><small>{slot.isPartial ? slot.partialTiming : slot.shiftTime}</small>
                            {slot.occupiedTiming && <small>Booked {slot.occupiedTiming}</small>}</div>
                        <Tag tone={slot.isPartial ? 'warn' : 'good'}>{slot.hasAc && <Snowflake />}{slot.isPartial ? 'Partial' : 'Full shift'}</Tag>
                        <b>{rupees(slot.price)}</b>
                    </div>} />
            </section>
        </Results>
        {alert && <VacancyAlert shift={alert} close={() => open(null)} action={action} />}
    </>;
}
