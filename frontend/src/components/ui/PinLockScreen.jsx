import { useState, useEffect, useRef } from 'react';
import { Delete, LockKeyhole } from 'lucide-react';
import Brand from '../portal/Brand';
import { Busy } from '../portal/StudentDialog';
import { useAuth } from '../../context/AuthContext';
import api from '../../utils/api';

const SESSION_KEY = 'pin_unlocked';

export default function PinLockScreen({ children, checkingFallback = null }) {
    const { user, logout } = useAuth();

    const [pinLength, setPinLength] = useState(4);
    const [locked, setLocked] = useState(false);
    const [checking, setChecking] = useState(true);

    const [pin, setPin] = useState('');
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);
    const [attempts, setAttempts] = useState(0);
    const [cooldown, setCooldown] = useState(0);

    const inputRef = useRef(null);

    useEffect(() => {
        if (!user || user.role !== 'student') { setChecking(false); return; }
        const alreadyUnlocked = sessionStorage.getItem(SESSION_KEY) === 'true';
        if (alreadyUnlocked) { setChecking(false); return; }
        const check = async () => {
            try {
                const res = await api.get('/student/pin/status');
                if (res.data.success && res.data.appPinEnabled) {
                    setPinLength(res.data.appPinLength || 4);
                    setLocked(true);
                }
            } catch { /* fail open */ } finally { setChecking(false); }
        };
        check();
    }, [user]);

    useEffect(() => {
        if (locked && !checking && !loading && !cooldown) inputRef.current?.focus();
    }, [locked, checking, loading, cooldown]);

    useEffect(() => {
        if (!cooldown) return;
        const timer = setTimeout(() => setCooldown(n => n - 1), 1000);
        return () => clearTimeout(timer);
    }, [cooldown]);

    const handleUnlock = async (pinVal) => {
        const activePin = pinVal || pin;
        if (cooldown > 0 || loading) return;
        if (!activePin || activePin.length < pinLength) { setError(`Enter your ${pinLength}-digit PIN`); return; }
        setLoading(true); setError('');
        try {
            await api.post('/student/pin/verify', { pin: activePin });
            sessionStorage.setItem(SESSION_KEY, 'true');
            setLocked(false);
        } catch (err) {
            const newAttempts = attempts + 1;
            setAttempts(newAttempts);
            setPin('');
            setError(err?.response?.data?.message || 'Incorrect PIN');
            if (newAttempts >= 3) {
                const wait = Math.min(30, newAttempts * 5);
                setCooldown(wait);
                setError('');
            }
        } finally { setLoading(false); }
    };

    const disabled = loading || cooldown > 0;
    const changePin = value => {
        if (disabled) return;
        const next = value.replace(/\D/g, '').slice(0, pinLength);
        setPin(next);
        setError('');
        if (next.length === pinLength) handleUnlock(next);
    };

    if (checking) return checkingFallback;
    if (!locked) return children;

    // Mount the student routes (including any top-layer dialogs) only after unlock.
    return <main className="al-ui sd-lock">
        <section aria-labelledby="unlock-heading">
            <Brand />
            <div className="sd-lock-intro">
                <LockKeyhole aria-hidden="true" />
                <h1 id="unlock-heading">Unlock your account</h1>
                <p>Enter your {pinLength}-digit app PIN to continue.</p>
            </div>
            <input ref={inputRef} type="password" inputMode="numeric" autoComplete="off" aria-label="App PIN"
                aria-describedby="unlock-status" aria-invalid={!!error} value={pin} disabled={disabled}
                maxLength={pinLength} onChange={e => changePin(e.target.value)} />
            <div id="unlock-status" role="status">
                {loading ? <Busy>Checking PIN…</Busy> : cooldown ? 'Too many attempts. Try again in ' + cooldown + 's.' : error}
            </div>
            <div className="sd-keys">
                {['1','2','3','4','5','6','7','8','9','Clear','0','Delete'].map(key =>
                    <button key={key} disabled={disabled} aria-label={key} onClick={() =>
                        changePin(key === 'Clear' ? '' : key === 'Delete' ? pin.slice(0,-1) : pin + key)}>
                        {key === 'Delete' ? <Delete /> : key}
                    </button>)}
            </div>
            <button className="sd-signout" disabled={loading} onClick={() => logout()}>Log out</button>
        </section>
    </main>;
}
