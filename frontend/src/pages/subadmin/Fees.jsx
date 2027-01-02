import { useState } from 'react';
import { CalendarDays, HandCoins, Wallet } from 'lucide-react';
import api from '../../utils/api';
import { balance, collections, dateLabel, dayKey, label, matches, rupees } from './staffData';
import { Dialog, Facts, Feedback, Heading, List, Results, SearchBox, Select, Stats, Submit, Tabs, Tag, useAction, useRecords } from './StaffUI';

function Payment({ fee, action, close, reload }) {
    const [mode, setMode] = useState('paid');
    const [amount, setAmount] = useState('');
    const due = balance(fee);
    const partial = mode === 'partial';
    const voiding = mode === 'cancelled';
    const invalid = partial && (!amount || Number(amount) <= 0 || Number(amount) >= due);
    function submit(event) {
        event.preventDefault();
        if (invalid) return;
        action.run(() => api.put('/admin/fees/' + fee._id + '/' + mode,
            partial ? { partialAmount: Number(amount) } : undefined), () => {
            close(); reload();
            return voiding ? 'Invoice cancelled.' : 'Payment recorded.';
        });
    }
    return <Dialog title="Record payment" close={close} action={action}>
        <Facts items={[
            ['Student', fee.student.name], ['Due date', dateLabel(fee.dueDate)], ['Invoice', rupees(fee.amount)],
            ['Already paid', rupees(fee.partialPaid || 0)], ['Balance', rupees(due)],
        ]} />
        {fee.note && <p>{fee.note}</p>}
        <form onSubmit={submit}>
            <label>Action<Select label="Payment type" value={mode} set={setMode}
                options={[[ 'paid', 'Full settlement'], ['partial', 'Partial payment'], ['cancelled', 'Cancel invoice']]} /></label>
            {partial && <label>Amount received (₹)
                <input type="number" min="0.01" step="0.01" value={amount} onChange={e => setAmount(e.target.value)} required />
                {amount && invalid ? <small>Enter an amount below {rupees(due)}. Use full settlement for the entire balance.</small> :
                    <small>Remaining balance {rupees(due - Number(amount))}</small>}
            </label>}
            {voiding && <p role="alert">This cancels the invoice without recording a payment.</p>}
            <Submit action={action} disabled={invalid || (!voiding && due <= 0)} danger={voiding}
                label={voiding ? 'Confirm cancellation' : 'Record ' + rupees(partial ? Number(amount) : due)} />
        </form>
    </Dialog>;
}

export default function Fees() {
    const [query, search] = useState('');
    const [tab, setTab] = useState('due');
    const [sort, setSort] = useState('due');
    const [payment, select] = useState(null);
    const source = useRecords('/admin/fees?includeInactive=false');
    const action = useAction();
    const today = dayKey();
    const month = today.slice(0, 7);
    const fees = (source.data?.fees || []).filter(f => f.student && f.student.isActive !== false &&
        (['pending', 'partial', 'overdue'].includes(f.status) || f.student.showInFeeManagement !== false));
    const dues = fees.filter(f => ['pending', 'partial'].includes(f.status));
    const period = tab === 'today' ? today : month;
    const sum = key => rupees(fees.reduce((total, f) => total + collections(f, key), 0));
    const rows = (tab === 'due' ? dues : fees.filter(f => collections(f, period) > 0))
        .filter(f => matches(query, f.student.name, f.student.mobile, f.student.studentId, f.student.seat?.number, f.seatNumber))
        .sort((a, b) => sort === 'name' ? a.student.name.localeCompare(b.student.name) :
            sort === 'balance' ? balance(b) - balance(a) : new Date(a.dueDate) - new Date(b.dueDate));
    return <>
        <Heading title="Fees" text="Record collections and review outstanding balances." source={source} />
        <Feedback action={action} />
        <Results source={source}>
            <Stats items={[
                ['Collected today', sum(today), HandCoins], ['Collected this month', sum(month), CalendarDays],
                ['Pending balance', rupees(dues.reduce((v,f) => v + balance(f), 0)), Wallet],
            ]} />
            <section className="sa-panel">
                <Tabs label="Fee records" value={tab} set={setTab} items={[
                    ['due', 'Unpaid', dues.length], ['today', 'Today'], ['month', 'This month'],
                ]} />
                <div className="sa-tools">
                    <SearchBox placeholder="Name, mobile, ID or seat" value={query} set={search} />
                    <Select label="Sort invoices" value={sort} set={setSort} options={[
                        ['due','Due date'], ['name','Name A–Z'], ['balance','Highest balance'],
                    ]} />
                </div>
                <List rows={rows} reset={query + tab + sort} render={fee => <div className="sa-row" key={fee._id}>
                    <div><strong>{fee.student.name}</strong><small>{fee.student.mobile} · Due {dateLabel(fee.dueDate)}</small></div>
                    <div><strong>{rupees(tab === 'due' ? balance(fee) : collections(fee, period))}</strong>
                        <small>{tab === 'due' ? 'Due' : 'Collected'} · Invoice {rupees(fee.amount)}</small></div>
                    <Tag tone={fee.status === 'paid' ? 'good' : 'warn'}>{label(fee.status)}</Tag>
                    {balance(fee) > 0 && <button className="sa-btn" onClick={() => select(fee)}>Collect fee</button>}
                </div>} />
            </section>
        </Results>
        {payment && <Payment fee={payment} action={action} close={() => select(null)} reload={source.reload} />}
    </>;
}
