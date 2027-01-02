import { useState } from 'react';
import api from '../../utils/api';
import useShifts from '../../hooks/useShifts';
import { dateLabel, label, matches, rupees } from './staffData';
import { Dialog, Facts, Feedback, Heading, List, Results, SearchBox, Select, Submit, Tabs, Tag, useAction, useRecords } from './StaffUI';

function Review({ item, shifts, action, close, reload }) {
    const [response, setResponse] = useState('');
    const [status, choose] = useState('approved');
    const [base, setBase] = useState(false);
    const [amount, setAmount] = useState('');
    const pending = item.status === 'pending';
    const approval = status === 'approved';
    const changeFee = ['seat_change', 'shift'].includes(item.type) && approval;
    const support = item.type === 'support';
    const inactive = item.type === 'inactivation';
    const needsReason = !approval && !inactive;
    function assignment(data) {
        const shift = data?.shift || data?.requestedShift;
        const name = shift?.name || shifts.find(s => s.id === shift)?.name || (typeof shift === 'string' && shift);
        return [data?.seatNumber, data?.room?.name || data?.room, data?.floor?.name || data?.floor, name].filter(Boolean).join(' · ');
    }
    function send(event) {
        event.preventDefault();
        action.run(() => api.put('/admin/requests/' + item._id, {
            status, adminResponse: response, useBaseFee: changeFee && base,
            updatedFee: changeFee && !base ? amount : undefined,
        }), () => { close(); reload(); return 'Request ' + status + '.'; });
    }
    const description = item.requestedData;
    return <Dialog title={label(item.type) + ' request'} action={action} close={close}>
        <Facts items={[
            ['Student', item.student?.name], ['Mobile', item.student?.mobile || item.student?.phoneNumber || item.currentData?.mobile],
            ['Email', item.student?.email],
            ['Submitted', dateLabel(item.createdAt)], ['Status', label(item.status)],
            ['Current', assignment(item.currentData)], ['Requested', assignment(description)],
            ['Submitted by', description?.subAdminName], ['Vacated seat', item.currentData?.vacatedSeat?.number || (typeof item.currentData?.vacatedSeat === 'string' && item.currentData.vacatedSeat) || null],
            ['Category', description?.category], ['Reviewed by', item.reviewedBy?.name],
            ['Reply', item.adminResponse], ['Rating', item.rating], ['Feedback', item.ratingFeedback],
        ]} />
        <p className="sa-copy">{description?.message || description?.reason || item.description}</p>
        {pending && <form onSubmit={send}>
            <label>Decision<Select label="Decision" value={status} set={choose}
                options={[[ 'approved', support ? 'Mark solved' : 'Approve'], ['rejected', 'Reject']]} /></label>
            {inactive && <p>{approval ? 'Confirm the student’s inactivation.' : 'Rejecting reactivates this student and restores their desk. Its current occupant may be moved or assigned a temporary seat.'}</p>}
            {changeFee && <>
                <label className="sa-check"><input type="checkbox" checked={base} onChange={e => setBase(e.target.checked)} />Use the new base fee</label>
                {!base && <label>Adjusted fee (₹)
                    <input type="number" min="0" value={amount} onChange={e => setAmount(e.target.value)}
                        placeholder={'Leave blank to keep ' + (item.studentPrice != null ? rupees(item.studentPrice) : 'the original fee')} />
                </label>}
            </>}
            <label>Response<textarea required={needsReason} value={response} onChange={e => setResponse(e.target.value)} rows={3} /></label>
            <Submit action={action} label={approval ? support ? 'Mark solved' : 'Approve request' : 'Reject request'} disabled={needsReason && !response.trim()} danger={!approval} />
        </form>}
    </Dialog>;
}

export default function Requests() {
    const source = useRecords('/admin/requests');
    const { shifts } = useShifts();
    const [category, change] = useState('student');
    const [filter, setFilter] = useState('pending');
    const [query, search] = useState('');
    const [selected, select] = useState(null);
    const action = useAction();
    const requests = source.data?.requests || [];
    const rows = requests.filter(r => (r.type === 'inactivation') === (category === 'staff') &&
        (!filter || r.status === filter) && matches(query, r.student?.name, r.student?.mobile, r.type, r.description, r.requestedData?.message));
    return <>
        <Heading title="Requests" text="Review seat changes, support tickets and inactivation requests." source={source} />
        <Feedback action={action} />
        <Results source={source}>
            <section className="sa-panel">
                <Tabs label="Request source" value={category} set={change} items={[
                    ['student','Students',requests.filter(r => r.type !== 'inactivation' && r.status === 'pending').length],
                    ['staff','Sub-admins',requests.filter(r => r.type === 'inactivation' && r.status === 'pending').length],
                ]} />
                <div className="sa-tools">
                    <SearchBox value={query} set={search} placeholder="Student, request type or message" />
                    <Select label="Request status" value={filter} set={setFilter}
                        options={[[ 'pending','Pending'], ['approved','Approved / solved'], ['rejected','Rejected'], ['', 'All requests']]} />
                </div>
                <List rows={rows} reset={query + category + filter} render={r => <div className="sa-row" key={r._id}>
                    <div><strong>{r.student?.name || 'Former student'}</strong><small>{r.student?.mobile || r.student?.email}</small></div>
                    <div><b>{label(r.type)}</b><small>{dateLabel(r.createdAt)}</small></div>
                    <Tag tone={r.status === 'pending' ? 'warn' : r.status === 'approved' ? 'good' : ''}>{r.type === 'support' && r.status === 'approved' ? 'Solved' : label(r.status)}</Tag>
                    <button className="sa-btn" onClick={() => select(r)}>{r.status === 'pending' ? 'Review' : 'Details'}</button>
                </div>} />
            </section>
        </Results>
        {selected && <Review item={selected} shifts={shifts} action={action} close={() => select(null)} reload={source.reload} />}
    </>;
}
