import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Check, ImageUp, Trash2, X, ZoomIn, ZoomOut } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { Empty } from '../../../components/portal/WorkspaceUI';
import { StudentLoading } from '../../../components/portal/StudentLoading';
import AdmissionForm from '../../../components/admin/AdmissionForm';
import PaymentReceipt from '../../../components/admin/PaymentReceipt';
import api, { BASE_URL } from '../../../utils/api';
import { ProfilePhoto } from './ProfileCard';
import { studyAvatars } from './profileData';

const titles = {
    photo: 'Profile photo', admission: 'Admission form', receipt: 'Payment receipt', qr: 'Entry QR code',
    shift: 'Request shift change', password: 'Change password', set: 'Set app PIN', change: 'Change app PIN',
    remove: 'Remove app PIN',
};

export default function ProfileDialogs({ mode, profile, member, qrValue, close, finish, openCombined }) {
    const dialog = useRef(null);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');

    // Close before React removes the dialog so the browser restores focus to its trigger.
    useLayoutEffect(() => {
        const element = dialog.current;
        element.showModal();
        return () => element.close();
    }, []);

    async function save(operation) {
        if (busy) return;
        setError('');
        setBusy(true);
        try {
            const result = await operation();
            if (result) finish(result);
        } catch (err) {
            setError(err.response?.data?.message || 'Could not save your changes. Please try again.');
        } finally {
            setBusy(false);
        }
    }

    const props = { mode, busy, save, setError, close };
    return (
        <dialog ref={dialog} className={'pf-dialog pf-dialog-' + mode} aria-labelledby="profile-dialog-title"
            onCancel={event => { event.preventDefault(); if (!busy) close(); }}
            onClick={event => { if (event.target === event.currentTarget && !busy) close(); }}>
            <div>
                <header>
                    <h2 id="profile-dialog-title">{titles[mode]}</h2>
                    <button disabled={busy} aria-label="Close" onClick={close}><X size={20} /></button>
                </header>
                <div className="pf-dialog-body">
                    {mode === 'photo' && <PhotoPicker profile={profile} {...props} />}
                    {mode === 'qr' && member.hasEntry && (
                        <div className="pf-entry">
                            <QRCodeSVG value={qrValue} size={224} level="H" />
                            <h3>{profile.name}</h3>
                            {member.seat && <strong>Seat {member.seat}</strong>}
                            <p className="ws-muted">Scan this code at the library for entry or exit.</p>
                        </div>
                    )}
                    {mode === 'admission' && <PaperPreview><AdmissionForm profile={profile} /></PaperPreview>}
                    {mode === 'receipt' && <ReceiptPreview profile={profile} />}
                    {mode === 'shift' && <ShiftForm profile={profile} member={member} openCombined={openCombined} {...props} />}
                    {['set', 'change', 'remove', 'password'].includes(mode) && <SecurityForm {...props} />}
                    {error && <p role="alert" className="pf-form-error">{error}</p>}
                </div>
            </div>
        </dialog>
    );
}

function Actions({ busy, close, label, disabled, danger }) {
    return (
        <div className="pf-form-actions">
            <button type="button" className="ws-btn" disabled={busy} onClick={close}>Cancel</button>
            <button type="submit" className={'ws-btn ' + (danger ? 'pf-danger' : 'ws-primary')} disabled={busy || disabled}>
                {busy ? 'Saving…' : label}
            </button>
        </div>
    );
}

function PhotoPicker({ profile, setError, save, busy, close }) {
    const input = useRef(null);
    const [file, setFile] = useState(null);
    const [preview, setPreview] = useState('');
    const [avatar, setAvatar] = useState('');
    const [remove, setRemove] = useState(false);
    const custom = profile.profileImage && !profile.profileImage.startsWith('/uploads/avatars/');

    useEffect(() => {
        if (!file) return;
        const url = URL.createObjectURL(file);
        setPreview(url);
        return () => URL.revokeObjectURL(url);
    }, [file]);

    function chooseFile(event) {
        const selected = event.target.files?.[0];
        if (!selected) return;
        event.target.value = '';
        if (!['image/jpeg', 'image/png'].includes(selected.type)) return setError('Choose a JPG or PNG image.');
        if (selected.size > 4 * 1024 * 1024) return setError('Choose a file no larger than 4 MB.');
        setError('');
        setRemove(false);
        setAvatar('');
        setFile(selected);
    }

    function chooseAvatar(path) {
        setError('');
        setFile(null);
        setPreview('');
        setAvatar(path);
        setRemove(!path);
    }

    function submit(event) {
        event.preventDefault();
        save(async () => {
            if (file) {
                const data = new FormData();
                data.append('profileImage', file);
                const response = await api.post('/student/profile/image', data);
                return { message: 'Profile photo updated.', profileImage: response.data.imagePath };
            }
            if (remove) {
                await api.delete('/student/profile/image');
                return { message: 'Profile photo removed.', profileImage: null };
            }
            const { data } = await api.put('/student/profile', { avatar });
            if (data.user?.profileImage && data.user.profileImage !== avatar) {
                setError('The selected avatar couldn’t be saved. Try uploading a photo instead.');
                return null;
            }
            return { message: 'Avatar updated.', profileImage: avatar };
        });
    }

    return (
        <form className="ws-stack" onSubmit={submit}>
            <div className="pf-photo-editor">
                <div className="pf-photo-preview">
                    {preview ? <img alt="Selected photo" src={preview} /> :
                        <ProfilePhoto profile={{ ...profile, profileImage: remove ? null : avatar || profile.profileImage }} />}
                </div>
                <div>
                    <input type="file" ref={input} id="image-upload" accept="image/jpeg,image/png" onChange={chooseFile} hidden />
                    <button className="ws-btn" type="button" disabled={busy} onClick={() => input.current.click()}>
                        <ImageUp />Upload photo
                    </button>
                    <p className="ws-caption">JPG or PNG, up to 4 MB</p>
                </div>
            </div>
            {custom && !remove ? (
                <button className="pf-remove" type="button" disabled={busy} onClick={() => chooseAvatar('')}>
                    <Trash2 size={16} />Remove photo
                </button>
            ) : (
                <fieldset disabled={busy}>
                    <legend>Choose a study avatar</legend>
                    <div className="pf-avatars">
                        {studyAvatars(profile.gender).map((path, index) => {
                            const selected = !file && !remove && (avatar || profile.profileImage) === path;
                            return (
                                <button type="button" key={path} aria-label={'Study avatar ' + (index + 1)}
                                    aria-pressed={selected} onClick={() => chooseAvatar(path)}>
                                    <img alt="" src={BASE_URL + path} />
                                    {selected && <Check size={16} />}
                                </button>
                            );
                        })}
                    </div>
                </fieldset>
            )}
            <Actions label={remove ? 'Confirm removal' : 'Save photo'} close={close} busy={busy}
                danger={remove} disabled={!file && !avatar && !remove} />
        </form>
    );
}

function SecurityForm({ mode, busy, close, save, setError }) {
    const password = mode === 'password';
    const remove = mode === 'remove';
    const label = { password: 'Change password', set: 'Set PIN', change: 'Change PIN', remove: 'Remove PIN' }[mode];

    function submit(event) {
        event.preventDefault();
        const { currentPassword, replacement, confirm } = Object.fromEntries(new FormData(event.currentTarget));
        if (!remove && replacement !== confirm) return setError(password ? 'Passwords do not match.' : 'PINs do not match.');
        save(async () => {
            if (password) {
                await api.put('/student/password', { currentPassword, newPassword: replacement });
                return { message: 'Password changed.' };
            }
            if (remove) {
                await api.delete('/student/pin', { data: { currentPassword } });
                return { message: 'App PIN removed.', pin: false };
            }
            await api.post('/student/pin/set', { currentPassword, pin: replacement });
            return { message: mode === 'set' ? 'App PIN enabled.' : 'App PIN updated.', pin: true };
        });
    }

    return (
        <form className="ws-stack" onSubmit={submit}>
            {!password && <p className="ws-muted">{remove ? 'Enter your password to disable quick PIN login.' :
                'Choose a 4–6 digit PIN for quick login.'}</p>}
            <label className="ws-field">Current password
                <input name="currentPassword" type="password" autoComplete="current-password" required />
            </label>
            {!remove && ['replacement', 'confirm'].map((name, index) => (
                <label className="ws-field" key={name}>
                    {index === 0 ? 'New ' : 'Confirm new '}{password ? 'password' : 'PIN'}
                    <input type="password" name={name} required autoComplete="new-password"
                        {...(password ? {} : { inputMode: 'numeric', pattern: '[0-9]{4,6}', maxLength: 6, minLength: 4 })} />
                </label>
            ))}
            <Actions label={label} close={close} busy={busy} danger={remove} />
        </form>
    );
}

function PaperPreview({ children }) {
    const frame = useRef(null);
    const [scale, setScale] = useState(1);
    const [expanded, setExpanded] = useState(false);

    useEffect(() => {
        const paper = frame.current.querySelector('#admission-form-preview, #payment-receipt-preview');
        if (!paper) return;
        const observer = new ResizeObserver(([entry]) => {
            if (paper.offsetWidth) setScale(Math.min(1, entry.contentRect.width / paper.offsetWidth));
        });
        observer.observe(frame.current);
        return () => observer.disconnect();
    }, []);

    return (
        <>
            {scale < 1 && (
                <button className="ws-link pf-zoom" type="button" onClick={() => setExpanded(!expanded)}>
                    {expanded ? <><ZoomOut size={18} />Fit to screen</> : <><ZoomIn size={18} />View full size</>}
                </button>
            )}
            <div className="pf-paper" ref={frame} style={{ '--paper-scale': expanded ? 1 : scale }}>
                {children}
            </div>
        </>
    );
}

function ReceiptPreview({ profile }) {
    const [receipt, setReceipt] = useState();
    const [error, setError] = useState(false);
    useEffect(() => {
        let active = true;
        api.get('/student/fees').then(({ data }) => {
            const paid = (data.fees || []).filter(fee => fee.status === 'paid');
            paid.sort((a, b) => new Date(a.paidDate) - new Date(b.paidDate));
            if (active) setReceipt(paid[0] || data.fees?.[0] || null);
        }).catch(() => { if (active) setError(true); });
        return () => { active = false; };
    }, []);
    if (error) return <Empty title="Could not load the receipt">Reopen this window to try again.</Empty>;
    if (receipt === undefined) return <StudentLoading inline variant="compact" message="Loading payment receipt…" />;
    return receipt ? <PaperPreview><PaymentReceipt student={profile} fee={receipt} slNo={1} /></PaperPreview> :
        <Empty title="No receipt yet">Your receipt will appear after your first payment.</Empty>;
}

function ShiftForm({ profile, member, openCombined, save, busy, close }) {
    const [data, setData] = useState(null);
    const [shift, setShift] = useState('');
    const [error, setError] = useState(false);
    useEffect(() => {
        if (!profile.seat) return;
        let active = true;
        api.get('/student/available-shifts').then(({ data }) => {
            if (active) setData(data);
        }).catch(() => { if (active) setError(true); });
        return () => { active = false; };
    }, [profile.seat]);

    function submit(event) {
        event.preventDefault();
        if (!shift) return;
        save(async () => {
            await api.post('/student/request', { type: 'shift', requestedData: { shift } });
            return { message: 'Shift change sent for review.' };
        });
    }

    return (
        <form className="ws-stack" onSubmit={submit}>
            {member.shift && <p className="ws-muted">Current shift · {member.shift} {member.hours}</p>}
            {error ? <p role="alert">Could not load available shifts.</p> :
                profile.seat && !data ? <StudentLoading inline variant="compact" message="Loading shifts…" /> :
                    data?.availableShifts?.length ? (
                        <label className="ws-field">New shift
                            <select value={shift} onChange={event => setShift(event.target.value)} required>
                                <option value="">Choose a shift</option>
                                {data.availableShifts.map(item => (
                                    <option key={item._id} value={item._id}>{item.name} ({item.startTime} – {item.endTime})</option>
                                ))}
                            </select>
                        </label>
                    ) : <p>No other shifts are available for your current seat.</p>}
            {data?.occupiedShifts?.length > 0 && (
                <details>
                    <summary>Unavailable shifts ({data.occupiedShifts.length})</summary>
                    {data.occupiedShifts.map(item => (
                        <p className="ws-muted mt-2" key={item._id || item.name}>
                            {item.name} · {item.startTime} – {item.endTime} · {item.occupiedBy}
                        </p>
                    ))}
                </details>
            )}
            <button className="ws-link" type="button" disabled={busy} onClick={openCombined}>Change seat and shift together</button>
            <Actions label="Submit request" busy={busy} disabled={!shift} close={close} />
        </form>
    );
}
