import { useEffect, useRef, useState } from 'react';
import { LockKeyhole, LogOut, ShieldCheck } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import Brand from '../portal/Brand';
import api from '../../utils/api';
import '../../pages/subadmin/staff.css';

export default function SubAdminPinGuard({ children }) {
    const { user, logout, isSubAdminVerified, setSubAdminVerified } = useAuth();
    const locked = user?.role === 'subadmin' && user.hasPin !== false && !isSubAdminVerified;
    const [pin, setPin] = useState('');
    const [attempts, setAttempts] = useState(0);
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);
    const input = useRef(null);
    useEffect(() => {
        if (locked && !busy) input.current?.focus();
    }, [locked, busy]);

    async function verify(value) {
        if (busy || value.length !== 4) return;
        setBusy(true);
        try {
            const { data } = await api.post('/admin/verify-subadmin-pin', { pin: value });
            if (!data.success) throw new Error();
            setSubAdminVerified(true);
            setAttempts(0);
        } catch (error) {
            if (error.response?.status !== 400) {
                setError('PIN verification is unavailable. Please try again.');
                return;
            }
            const remaining = 2 - attempts;
            setAttempts(attempts + 1);
            setError(remaining ? 'Verification failed. ' + remaining + (remaining === 1 ? ' attempt left.' : ' attempts left.') : 'Please sign in again.');
            if (!remaining) logout(true);
        } finally {
            setPin('');
            setBusy(false);
        }
    }

    if (!locked) return children;
    return <main className="al-ui sa-lock">
        <section>
            <div><Brand /><span><ShieldCheck />Sub-admin panel</span></div>
            <form onSubmit={e => { e.preventDefault(); verify(pin); }}>
                <LockKeyhole />
                <h1>Unlock your panel</h1>
                <p>Enter the four-digit PIN for {user.name}.</p>
                <label className="sa-digits">
                    <input ref={input} type="password" inputMode="numeric" autoComplete="off" aria-label="Sub-admin PIN"
                        readOnly={busy} value={pin} onChange={e => {
                            const value = e.target.value.replace(/\D/g, '').slice(0, 4);
                            setError(''); setPin(value);
                            if (value.length === 4) verify(value);
                        }} />
                    {[0, 1, 2, 3].map(i => <span key={i} aria-hidden="true">{pin[i] && '●'}</span>)}
                </label>
                {error && <div className="sa-error" role="alert">{error}</div>}
                <button type="submit" className="sa-btn sa-primary" disabled={busy || pin.length < 4}>
                    {busy ? 'Verifying…' : 'Unlock panel'}
                </button>
            </form>
            <button className="sa-link" type="button" onClick={() => logout()}><LogOut />Sign out</button>
        </section>
    </main>;
}
