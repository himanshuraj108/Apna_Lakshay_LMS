import { useState } from 'react';
import { Camera, CameraOff, CheckCircle2, ChevronRight, LockKeyhole, MapPin, Scan } from 'lucide-react';
import { StudentDialog, Busy, Details } from './StudentDialog';
import { useLanguage } from '../../context/LanguageContext';

export function AttendanceButton({ loading, onCamera, onManual, manualEnabled, windowText }) {
    const [open, setOpen] = useState(false);
    const { language } = useLanguage();
    const close = () => setOpen(false);
    return <>
        <button className={windowText ? 'al-button' : 'al-button al-attendance-pulse'} disabled={loading} onClick={() => {
            if (!manualEnabled && !windowText) onCamera();
            else setOpen(true);
        }}>
            <Scan />{loading ? <Busy>Checking…</Busy> : language === 'hi' ? 'उपस्थिति दर्ज करें' : 'Mark attendance'}
        </button>
        {open && <StudentDialog title="Mark attendance" icon={windowText ? LockKeyhole : Scan}
            description={windowText ? 'Attendance is locked' : 'Choose how to check in or out.'} onClose={close}>
            {windowText ? <p className="sd-box">{windowText}</p> : <>
                <button className="sd-choice" aria-label="With camera" onClick={() => { close(); onCamera(); }}>
                    <span><Camera /></span><div>With camera<small>Scan the QR code at the entrance.</small></div><ChevronRight />
                </button>
                {manualEnabled && <button className="sd-choice" aria-label="Without camera" onClick={() => { close(); onManual(); }}>
                    <span><CameraOff /></span><div>Without camera<small>Use manual attendance for your shift.</small></div><ChevronRight />
                </button>}
            </>}
        </StudentDialog>}
    </>;
}

export function ManualAttendance({ onClose, locked, pinEnabled, value, setValue, error, submit, busy }) {
    const disabled = busy || !!locked || (pinEnabled && !value);
    return <StudentDialog size="small" title="Manual attendance" icon={locked ? LockKeyhole : Scan}
        onClose={onClose} busy={busy} description={locked ? 'Outside your attendance window' : 'Apna Lakshay Library'}
        footer={locked ? <button className="sd-btn" onClick={onClose}>Close</button> :
            <button className="sd-btn primary" form="al-manual-attendance" disabled={disabled}>
                {busy ? <Busy>Marking attendance…</Busy> : 'Mark attendance'}
            </button>}>
        <form className="sd-stack" id="al-manual-attendance" onSubmit={e => { e.preventDefault(); if (!disabled) submit(); }}>
            {locked ? <p className="sd-box">{locked}</p> : pinEnabled ?
                <label className="sd-field">Security PIN
                    <input type="password" inputMode="numeric" pattern="[0-9]*" autoComplete="off" data-initial-focus
                        value={value} onChange={e => setValue(e.target.value.replace(/\D/g, '').slice(0,8))}
                        placeholder="Enter PIN" readOnly={busy} required />
                    <small className="sd-sub">Ask the library staff for today’s PIN.</small>
                </label> : <p>Mark your attendance for the current shift without scanning a QR code.</p>}
            {error && <p className="sd-error" role="alert">{error}</p>}
        </form>
    </StudentDialog>;
}

export function AttendanceResultCard({ result, onClose }) {
    const { entryTime, exitTime, duration, notes } = result.attendance || {};
    const entry = result.type === 'entry';
    const already = result.type === 'already_marked';
    return <StudentDialog size="small" title={entry ? 'Entry marked' : already ? 'Attendance complete' : 'Exit marked'}
        icon={CheckCircle2} tone="success" description={already ? 'You already marked your entry and exit today.' : 'Your attendance has been recorded.'}
        onClose={onClose} footer={<button className="sd-btn primary" onClick={onClose}>Done</button>}>
        <Details rows={[
            ['Entry', entryTime], ['Exit', !entry && exitTime],
            ['Time in library', !entry && duration > 0 && Math.floor(duration / 60) + 'h ' + duration % 60 + 'm'],
            ['Notes', notes],
        ]} />
    </StudentDialog>;
}

export function LocationPromptModal({ onClose, onEnable, enabling }) {
    return <StudentDialog title="Allow location access" icon={MapPin} onClose={onClose} busy={enabling}
        footer={<>
            <button className="sd-btn" disabled={enabling} onClick={onClose}>Not now</button>
            <button className="sd-btn primary" disabled={enabling} onClick={onEnable}>{enabling ? <Busy>Requesting…</Busy> : 'Enable location'}</button>
        </>}>
        <p>Your location verifies that you’re at the library. Choose Allow when your browser asks for access.</p>
    </StudentDialog>;
}
