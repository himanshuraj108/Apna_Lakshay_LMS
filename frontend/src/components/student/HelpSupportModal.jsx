import { useEffect, useState } from 'react';
import { CheckCircle2, Headphones, LockKeyhole, Send } from 'lucide-react';
import { Busy, StudentDialog, useCloseAfterSuccess } from '../portal/StudentDialog';
import api from '../../utils/api';
import { useAuth } from '../../context/AuthContext';

const categories = [
    ['facility', 'Facilities (AC, chairs, Wi-Fi)'], ['electricity', 'Electricity or power'],
    ['seat', 'Seat problem'], ['billing', 'Billing or fees'], ['other', 'Other'],
];

export default function HelpSupportModal({ isOpen, onClose }) {
    const { user } = useAuth();
    const [category, setCategory] = useState('facility');
    const [message, setMessage] = useState('');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const [sent, setSent] = useState(false);
    const blocked = !user?.isActive ? 'Support requests are for active members. Visit the library desk to renew your membership.' :
        !user.seat ? 'You can send a support request once the library assigns your seat.' : '';
    useCloseAfterSuccess(sent && isOpen, onClose, 2800);
    useEffect(() => { if (!isOpen) { setError(''); setSent(false); } }, [isOpen]);
    if (!isOpen) return null;
    async function submit(e) {
        e.preventDefault();
        if (busy || !message.trim() || blocked) return;
        setBusy(true);
        setError('');
        try {
            await api.post('/student/request', { type: 'support', requestedData: { category, message } });
            setSent(true);
            setCategory('facility');
            setMessage('');
        } catch (err) {
            setError(err.response?.data?.message || 'Could not send your request. Please try again.');
        } finally { setBusy(false); }
    }
    if (blocked || sent) return <StudentDialog title={sent ? 'Request sent' : 'Support unavailable'}
        icon={sent ? CheckCircle2 : LockKeyhole} tone={sent ? 'success' : ''} size="small" onClose={onClose}
        footer={<button className="sd-btn" onClick={onClose}>Done</button>}>
        <p role="status">{sent ? 'The library team will review your request. You can follow it in Request history.' : blocked}</p>
    </StudentDialog>;
    return <StudentDialog title="Contact support" icon={Headphones} onClose={onClose} busy={busy}
        description="Send a request to the library team."
        footer={<>
            <button className="sd-btn" disabled={busy} onClick={onClose}>Cancel</button>
            <button form="support-request" className="sd-btn primary" disabled={busy || !message.trim()}>
                {busy ? <Busy>Sending…</Busy> : <><Send />Submit request</>}
            </button>
        </>}>
        <form id="support-request" className="sd-stack" onSubmit={submit}>
            <label className="sd-field">Issue category
                <select value={category} onChange={e => setCategory(e.target.value)} disabled={busy}>
                    {categories.map(([id, name]) => <option value={id} key={id}>{name}</option>)}
                </select>
            </label>
            <label className="sd-field">Description
                <textarea rows={5} placeholder="What happened? Include your seat number if relevant." required
                    value={message} readOnly={busy} onChange={e => setMessage(e.target.value)} />
            </label>
            {error && <p role="alert" className="sd-error">{error}</p>}
        </form>
    </StudentDialog>;
}
