import { useState } from 'react';
import { CheckCircle2, MessageCircle, Star } from 'lucide-react';
import { StudentDialog, Busy, useCloseAfterSuccess } from '../portal/StudentDialog';
import api from '../../utils/api';

export default function RequestFeedbackModal({ request, onClose }) {
    const [rating, setRating] = useState(0);
    const [feedback, setFeedback] = useState('');
    const [pending, setPending] = useState('');
    const [error, setError] = useState('');
    const sent = pending === 'sent';
    useCloseAfterSuccess(sent, onClose, 2000);
    if (!request) return null;
    async function submit(dismissed) {
        if (pending || (!dismissed && !rating)) return;
        setPending(dismissed ? 'dismiss' : 'send');
        setError('');
        try {
            await api.post('/student/request/' + request._id + '/rate', {
                rating: dismissed ? null : rating, feedback: dismissed ? null : feedback, dismissed,
            });
            if (dismissed) onClose();
            else setPending('sent');
        } catch (err) {
            setError(err.response?.data?.message || 'Could not save your choice. Please try again.');
            setPending('');
        }
    }
    if (sent) return <StudentDialog title="Thank you" icon={CheckCircle2} tone="success" onClose={onClose} size="small">
        <p role="status">Your feedback has been submitted.</p>
    </StudentDialog>;
    return <StudentDialog title="How did we do?" icon={MessageCircle} size="small" onClose={() => submit(true)} busy={!!pending}
        footer={<>
            <button className="sd-btn" onClick={() => submit(true)} disabled={!!pending}>{pending === 'dismiss' ? 'Saving…' : 'Skip'}</button>
            <button className="sd-btn primary" onClick={() => submit(false)} disabled={!rating || !!pending}>
                {pending === 'send' ? <Busy>Sending…</Busy> : 'Submit feedback'}
            </button>
        </>}>
        <p>Your {request.type.replaceAll('_', ' ')} request was marked <b>{request.status}</b>.</p>
        <div className="sd-rating" role="group" aria-label="Rating">
            {[1,2,3,4,5].map(n => <button key={n} aria-pressed={n === rating} aria-label={n + ' out of 5'}
                disabled={!!pending} onClick={() => setRating(n)}><Star fill={n <= rating ? 'currentColor' : 'none'} /></button>)}
        </div>
        {rating > 0 && <label className="sd-field">Feedback (optional)
            <textarea rows={3} value={feedback} onChange={e => setFeedback(e.target.value)} readOnly={!!pending} />
        </label>}
        {error && <p className="sd-error" role="alert">{error}</p>}
    </StudentDialog>;
}
