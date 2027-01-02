import { useState } from 'react';
import { CalendarCheck, HandCoins, Plus, Wallet } from 'lucide-react';
import api from '../../utils/api';
import { dayKey, dateLabel, matches, rupees, label } from './staffData';
import { Dialog, Feedback, Heading, List, Results, SearchBox, Select, Stats, Submit, Tabs, Tag, useAction, useRecords } from './StaffUI';

const formatTime = value => value ? new Date(value).toLocaleTimeString('en-IN', {
    timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit',
}) : '—';

function SlotForm({ slot, action, close, finish }) {
    const seats = useRecords('/walkin/all-seats');
    const [ids, setIds] = useState(() => (slot?.eligibleSeats || []).map(s => s._id || s));
    const [query, search] = useState('');
    const visible = (seats.data?.seats || []).filter(s => matches(query, s.number, s.room, s.floor)).map(s => s._id);
    const all = visible.length && visible.every(id => ids.includes(id));
    function submit(e) {
        e.preventDefault();
        const form = Object.fromEntries(new FormData(e.currentTarget));
        const body = { ...form, isActive: form.isActive === 'on', feePerSession: Number(form.feePerSession), eligibleSeats: ids };
        action.run(() => slot ? api.put('/walkin/slots/' + slot._id, body) : api.post('/walkin/slots', body), finish);
    }
    return <Dialog title={slot ? 'Edit slot' : 'New slot'} action={action} close={close}>
        <form onSubmit={submit}>
            <label>Slot name<input name="name" defaultValue={slot?.name} required /></label>
            <div className="sa-columns">
                <label>Start time<input name="startTime" type="time" defaultValue={slot?.startTime} required /></label>
                <label>End time<input name="endTime" type="time" defaultValue={slot?.endTime} required /></label>
            </div>
            <label>Session fee (₹)<input name="feePerSession" type="number" min="0" defaultValue={slot?.feePerSession || 0} required /></label>
            <label className="sa-check"><input type="checkbox" name="isActive" defaultChecked={slot?.isActive !== false} />Active</label>
            <h3>Eligible seats ({ids.length})</h3>
            <SearchBox placeholder="Seat or room" value={query} set={search} />
            <Results source={seats}>
                <button className="sa-link" type="button" onClick={() => setIds(all ?
                    ids.filter(id => !visible.includes(id)) : [...new Set([...ids, ...visible])])}>
                    {all ? 'Clear visible' : 'Select visible'} ({visible.length})
                </button>
                <div className="sa-choices">
                    {(seats.data?.seats || []).filter(s => visible.includes(s._id)).map(s => <label key={s._id} className="sa-check">
                        <input type="checkbox" checked={ids.includes(s._id)} onChange={e => setIds(e.target.checked ?
                            [...ids, s._id] : ids.filter(id => id !== s._id))} />Seat {s.number} · {[s.room, s.floor].filter(Boolean).join(' · ')}
                    </label>)}
                </div>
            </Results>
            <Submit action={action} label="Save slot" disabled={seats.loading || !!seats.error} />
        </form>
    </Dialog>;
}

const sections = [['slots','Time slots'], ['absences','Absences'], ['requests','Requests'], ['revenue','Revenue']];

export default function Walkins() {
    const [tab, setTab] = useState('slots');
    const [date, setDate] = useState(dayKey());
    const [filter, setFilter] = useState('pending');
    const [from, setFrom] = useState('');
    const [to, setTo] = useState('');
    const [modal, open] = useState(null);
    const action = useAction();
    const paths = { slots: 'slots', absences: 'absence?date=' + date, requests: 'requests?status=' + filter, revenue: 'requests?status=completed' };
    const source = useRecords('/walkin/' + paths[tab]);
    const rows = tab === 'revenue' ? (source.data?.requests || []).filter(r =>
        (!from || r.date.slice(0, 10) >= from) && (!to || r.date.slice(0, 10) <= to)) : source.data?.[tab] || [];
    const revenue = tab === 'revenue' ? rows.reduce((sum, r) => sum + Number(r.feeCharged || 0), 0) : 0;
    const close = () => open(null);
    const finish = () => { close(); source.reload(); return 'Walk-in records updated.'; };
    const item = modal?.item;
    function confirm(event) {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        action.run(() => modal.type === 'delete' ? api.delete('/walkin/slots/' + item._id) :
            api.patch('/walkin/requests/' + item._id + '/' + modal.type, modal.type === 'approve'
                ? { feeCharged: Number(form.get('fee')) } : { rejectionReason: form.get('reason') }), finish);
    }
    return <>
        <Heading title="Walk-ins" text="Plan available sessions and review attendance and revenue." source={source}>
            {tab === 'slots' && <button className="sa-btn sa-primary" onClick={() => open({ type: 'slot' })}><Plus />New slot</button>}
        </Heading>
        <Feedback action={action} />
        <section className="sa-panel">
            <Tabs label="Walk-in records" items={sections} value={tab} set={setTab} />
            {tab !== 'slots' && <div className="sa-tools">
                {tab === 'absences' && <input type="date" aria-label="Absence date" value={date} onChange={e => e.target.value && setDate(e.target.value)} />}
                {tab === 'requests' && <Select label="Request status" value={filter} set={setFilter}
                    options={['pending','approved','rejected','completed','cancelled'].map(v => [v,label(v)])} />}
                {tab === 'revenue' && <>
                    <label>From<input type="date" value={from} max={to} onChange={e => setFrom(e.target.value)} /></label>
                    <label>To<input type="date" value={to} min={from} onChange={e => setTo(e.target.value)} /></label>
                    <button className="sa-btn" onClick={() => { setFrom(''); setTo(''); }}>Clear dates</button>
                </>}
            </div>}
            <Results source={source}>
                {tab === 'revenue' && <div className="sa-tools"><Stats items={[
                    ['Collected', rupees(revenue), Wallet], ['Sessions', rows.length, CalendarCheck],
                    ['Average fee', rupees(rows.length ? Math.round(revenue / rows.length) : 0), HandCoins],
                ]} /></div>}
                <List rows={rows} reset={tab + date + filter + from + to} render={r => <div className="sa-row" key={r._id}>
                    {tab === 'slots' ? <>
                        <div><strong>{r.name}</strong><small>{r.startTime} – {r.endTime}</small>{r.rejectionReason && <small>{r.rejectionReason}</small>}</div>
                        <div><b>{rupees(r.feePerSession)}</b><small>{r.eligibleSeats?.length || 0} seats selected</small></div>
                        <Tag tone={r.isActive ? 'good' : ''}>{r.isActive ? 'Active' : 'Paused'}</Tag>
                        <div className="sa-actions">
                            <button className="sa-btn" onClick={() => open({ type: 'slot', item: r })}>Edit</button>
                            <button className="sa-link" onClick={() => open({ type: 'delete', item: r })}>Delete</button>
                        </div>
                    </> : <>
                        <div><strong>{r.student?.name}</strong><small>{r.student?.mobile || r.student?.studentId}</small></div>
                        {tab === 'absences' ? <><span>{r.note}</span><span>{r.markedBy?.name || 'Student'}</span></> : <>
                            <div><b>Seat {r.seat?.number} · {r.walkinSlot?.name}</b><small>{dateLabel(r.date)} · {r.startTime} – {r.endTime}</small>{r.rejectionReason && <small>{r.rejectionReason}</small>}</div>
                            {tab === 'revenue' ? <div><b>{formatTime(r.checkedInAt)} – {formatTime(r.checkedOutAt)}</b><small>Entry and exit</small></div> :
                                <Tag>{label(r.status)}</Tag>}
                            {r.status === 'pending' ? <div className="sa-actions">
                                <button className="sa-btn" onClick={() => open({ type: 'approve', item: r })}>Approve</button>
                                <button className="sa-link" onClick={() => open({ type: 'reject', item: r })}>Reject</button>
                            </div> : <b>{rupees(r.feeCharged)}</b>}
                        </>}
                    </>}
                </div>} />
            </Results>
        </section>
        {modal && (modal.type === 'slot' ? <SlotForm slot={item} action={action} close={close} finish={finish} /> :
            <Dialog title={label(modal.type) + (modal.type === 'delete' ? ' slot' : ' request')} action={action} close={close}>
                <form onSubmit={confirm}>
                    <p>{item.name || item.student?.name} · {item.startTime} – {item.endTime}</p>
                    {modal.type === 'approve' && <label>Fee (₹)<input type="number" min="0" required name="fee" defaultValue={item.walkinSlot?.feePerSession || 0} /></label>}
                    {modal.type === 'reject' && <label>Reason<textarea name="reason" /></label>}
                    <Submit action={action} danger={modal.type !== 'approve'} label={'Confirm ' + modal.type} />
                </form>
            </Dialog>)}
    </>;
}
