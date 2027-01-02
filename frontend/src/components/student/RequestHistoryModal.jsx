import { useState, useEffect } from 'react';
import { History } from 'lucide-react';
import api from '../../utils/api';
import { StudentLoading } from '../portal/StudentLoading';
import { Busy, StudentDialog, useStudentPrompt } from '../portal/StudentDialog';
import { shortDate, Badge } from '../portal/WorkspaceUI';
import RequestFeedbackModal from './RequestFeedbackModal';

const statusLabels = { pending: 'Pending', approved: 'Approved', rejected: 'Rejected', withdrawn: 'Withdrawn' };
const tones = { pending: 'warn', approved: 'good', rejected: 'bad' };

export default function RequestHistoryModal({ isOpen, onClose }) {
    const [requests, setRequests] = useState(null);
    const [feedback, setFeedback] = useState(null);
    const [busy, setBusy] = useState('');
    const [error, setError] = useState('');
    const [refresh, setRefresh] = useState(0);
    const { ask } = useStudentPrompt();
    const reload = () => setRefresh(n => n + 1);
    useEffect(() => {
        if (!isOpen) return;
        const controller = new AbortController();
        setRequests(null);
        setError('');
        api.get('/student/request', { signal: controller.signal }).then(({ data }) => {
            if (!controller.signal.aborted) setRequests(data.requests || []);
        }).catch(() => { if (!controller.signal.aborted) setError('Could not load your requests.'); });
        return () => controller.abort();
    }, [isOpen, refresh]);
    async function withdraw(request) {
        if (!await ask('Withdraw request?', 'The library will no longer review this request.', 'Withdraw')) return;
        setBusy(request._id);
        try {
            await api.put('/student/request/' + request._id + '/withdraw');
            reload();
        } catch (err) { setError(err.response?.data?.message || 'Could not withdraw the request.'); }
        finally { setBusy(''); }
    }
    if (!isOpen) return null;
    return <>
        <StudentDialog title="Request history" icon={History} busy={!!busy} onClose={onClose}>
            {error && <div role="alert" className="sd-error sd-row">{error}<button className="sd-btn" onClick={reload}>Try again</button></div>}
            {!requests && !error && <StudentLoading inline variant="list" message="Loading requests…" />}
            {requests?.length === 0 && <p className="sd-box">You haven’t submitted any requests yet.</p>}
            {requests?.map(r => <article className="sd-record" key={r._id}>
                <div className="sd-row">
                    <h3 className="sd-heading capitalize">{r.type.replaceAll('_', ' ')} request</h3>
                    <Badge tone={tones[r.status]}>{r.status === 'approved' && r.type === 'support' ? 'Solved' : statusLabels[r.status] || r.status}</Badge>
                </div>
                <p className="sd-sub">{shortDate(r.createdAt)} · {new Date(r.createdAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Kolkata' })}</p>
                {r.requestedData?.category && <b className="capitalize">{r.requestedData.category}</b>}
                {r.requestedData?.seatNumber && <p>Seat {r.requestedData.seatNumber} {r.requestedData.room}</p>}
                {r.requestedData?.reason && <p>{r.requestedData.reason}</p>}
                {r.requestedData?.message && <p className="sd-copy">{r.requestedData.message}</p>}
                {r.adminResponse && <div className="sd-box"><b>Library response</b><p>{r.adminResponse}</p></div>}
                {r.status === 'pending' && <button className="sd-btn" onClick={() => withdraw(r)} disabled={!!busy}>
                    {busy === r._id ? <Busy>Withdrawing…</Busy> : 'Withdraw request'}</button>}
                {!!r.rating && <p>Your rating · {r.rating}/5</p>}
                {['approved','rejected'].includes(r.status) && !r.rating && !r.isRatingDismissed &&
                    <button className="sd-btn subtle" onClick={() => setFeedback(r)} disabled={!!busy}>Rate response</button>}
            </article>)}
        </StudentDialog>
        {feedback && <RequestFeedbackModal request={feedback} onClose={() => { setFeedback(null); reload(); }} />}
    </>;
}
