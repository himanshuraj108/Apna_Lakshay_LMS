import { useEffect, useState } from 'react';
import { Plus, Send } from 'lucide-react';
import api from '../../utils/api';
import { dateLabel, matches } from './staffData';
import { Dialog, Feedback, Heading, List, Results, SearchBox, Select, Submit, Tabs, Tag, useAction, useRecords } from './StaffUI';

const languages = [['En','English'], ['Hi','हिन्दी']];

function Compose({ close, action, reload }) {
    const source = useRecords('/admin/students');
    const recipients = (source.data?.students || []).filter(s => s.isActive);
    const [form, set] = useState({ title: '', message: '', sendToAll: true, recipientId: '', sendEmail: false });
    const [count, setCount] = useState(null);
    useEffect(() => {
        if (count > 0) {
            const timer = setTimeout(() => setCount(count - 1), 1000);
            return () => clearTimeout(timer);
        }
    }, [count]);
    const target = form.sendToAll ? 'All active students' : recipients.find(s => s._id === form.recipientId)?.name;
    return <Dialog title={count == null ? 'New notification' : 'Review notification'} action={action} close={close}>
        {count == null ? <form onSubmit={event => { event.preventDefault(); setCount(3); }}>
            <label>Audience<Select label="Audience" value={form.sendToAll ? 'all' : 'single'}
                set={value => set({ ...form, sendToAll: value === 'all', recipientId: '' })}
                options={[[ 'all','All active students'],['single','One student']]} /></label>
            {!form.sendToAll && <Results source={source}>
                <label>Recipient<select required value={form.recipientId} onChange={e => set({ ...form, recipientId: e.target.value })}>
                    <option value="">Select a student</option>
                    {recipients.map(s => <option key={s._id} value={s._id}>{s.name} · {s.studentId || s.mobile || s.email}</option>)}
                </select></label>
            </Results>}
            <label>Title<input required value={form.title} onChange={e => set({ ...form, title: e.target.value })} /></label>
            <label>Message<textarea required rows={5} value={form.message} onChange={e => set({ ...form, message: e.target.value })} /></label>
            <label className="sa-check"><input type="checkbox" checked={form.sendEmail} onChange={e => set({ ...form, sendEmail: e.target.checked })} />Also send by email</label>
            <button className="sa-btn sa-primary" disabled={!target || !form.title.trim() || !form.message.trim()}>Review message</button>
        </form> : <>
            <p>{target} · {form.sendEmail ? 'In-app and email' : 'In-app'}</p>
            <section className="sa-message"><h3>{form.title}</h3><p>{form.message}</p></section>
            <div className="sa-actions">
                <button className="sa-btn" disabled={action.busy} onClick={() => setCount(null)}>Edit</button>
                <Submit label={count > 0 ? 'Send in ' + count : 'Send notification'} action={action} disabled={count > 0}
                    onClick={() => action.run(() => api.post('/admin/notifications', form), data => {
                        close(); reload();
                        return form.sendEmail && !data.emailSent ? 'Notification sent. Email delivery was not confirmed.' : 'Notification sent.';
                    })} />
            </div>
        </>}
    </Dialog>;
}

function EditUpdate({ item, action, close, reload }) {
    function save(event) {
        event.preventDefault();
        const form = Object.fromEntries(new FormData(event.currentTarget));
        form.isActive = form.isActive === 'on';
        action.run(() => item ? api.put('/admin/updates/' + item._id, form) : api.post('/admin/updates', form),
            () => { close(); reload(); return 'Dashboard update saved.'; });
    }
    return <Dialog title={item ? 'Edit update' : 'New dashboard update'} wide close={close} action={action}>
        <form onSubmit={save}>
            <div className="sa-columns">
                {languages.map(([code, name]) => <div className="sa-fields" key={code}>
                    <h3>{name}</h3>
                    <label>Scrolling message<input required name={'ticker' + code} defaultValue={item?.['ticker' + code]} /></label>
                    <label>Title<input required name={'title' + code} defaultValue={item?.['title' + code]} /></label>
                    <label>Details<textarea required name={'content' + code} rows={5} defaultValue={item?.['content' + code]} /></label>
                </div>)}
            </div>
            <label className="sa-check"><input name="isActive" type="checkbox" defaultChecked={item?.isActive ?? true} />Show on student dashboard</label>
            <Submit action={action} label="Save update" />
        </form>
    </Dialog>;
}

export default function Notifications() {
    const [tab, setTab] = useState('notifications');
    const [query, search] = useState('');
    const [filter, setFilter] = useState('');
    const [modal, setModal] = useState(null);
    const action = useAction();
    const source = useRecords('/admin/' + tab);
    const history = tab === 'notifications';
    const items = (source.data?.[tab] || []).filter(item =>
        (!history || !filter || item.isBroadcast === (filter === 'broadcast')) &&
        matches(query, item.title, item.message, item.recipient?.name, item.titleEn, item.tickerEn, item.titleHi));
    const props = { close: () => setModal(null), reload: source.reload, action };
    return <>
        <Heading title="Notifications" text="Message students or publish a bilingual dashboard update." source={source}>
            <button className="sa-btn sa-primary" onClick={() => setModal({ edit: true })}>
                {history ? <><Send />New notification</> : <><Plus />New update</>}
            </button>
        </Heading>
        <Feedback action={action} />
        <section className="sa-panel">
            <Tabs label="Communication" value={tab} set={v => { setTab(v); search(''); }}
                items={[[ 'notifications','Sent messages'],['updates','Dashboard updates']]} />
            <div className="sa-tools">
                <SearchBox value={query} set={search} placeholder="Search messages" />
                {history && <Select label="Delivery" value={filter} set={setFilter}
                    options={[[ '', 'All messages'], ['broadcast','Broadcast'], ['direct','Direct']]} />}
            </div>
            <Results source={source}>
                <List rows={items} reset={tab + query + filter} empty={history ? 'No messages found' : 'No updates found'}
                    render={item => <section className="sa-post" key={item._id}>
                        <div className="sa-section">
                            <Tag tone={history || item.isActive ? 'good' : ''}>{history ?
                                (item.isBroadcast ? 'Broadcast · ' + item.recipientCount : item.recipient?.name || 'Direct') :
                                (item.isActive ? 'Published' : 'Hidden')}</Tag>
                            <span>{dateLabel(item.createdAt)}</span>
                        </div>
                        <h3>{item.title || item.titleEn}</h3>
                        <p className="sa-copy">{item.message || item.tickerEn}</p>
                        {!history && <p lang="hi">{item.tickerHi}</p>}
                        <div className="sa-actions">
                            {!history && <>
                                <button className="sa-btn" onClick={() => setModal({ edit: true, item })}>Edit</button>
                                <button className="sa-btn" onClick={() => setModal({ toggle: true, item })}>{item.isActive ? 'Hide' : 'Publish'}</button>
                            </>}
                            <button className="sa-link" onClick={() => setModal({ item })}>Delete</button>
                        </div>
                    </section>} />
            </Results>
        </section>
        {modal && (modal.edit ? history ? <Compose {...props} /> : <EditUpdate item={modal.item} {...props} /> :
            <Dialog title={modal.toggle ? 'Change update visibility' : 'Confirm deletion'} close={props.close} action={action}>
                <p>{modal.item.title || modal.item.titleEn}</p>
                <Submit action={action} danger={!modal.toggle} label={modal.toggle ? modal.item.isActive ? 'Hide update' : 'Publish update' : 'Confirm delete'}
                    onClick={() => action.run(() => modal.toggle ? api.put('/admin/updates/' + modal.item._id + '/toggle') :
                        api.delete('/admin/' + tab + '/' + modal.item._id, history ? { data: { ids: modal.item.ids } } : {}),
                    () => { props.close(); source.reload(); return modal.toggle ? 'Visibility updated.' : 'Deleted.'; })} />
            </Dialog>)}
    </>;
}
