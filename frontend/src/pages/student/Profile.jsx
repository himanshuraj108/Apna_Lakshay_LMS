import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
    Armchair, ArrowUpRight, ChartNoAxesColumn, CheckCircle2, ChevronRight, CircleAlert, Clock3, FileText,
    Fingerprint, KeyRound, LockKeyhole, LogOut, Mail, MapPin, Phone, Receipt, RefreshCw, Send,
    ShieldCheck, Target, UserRound, Users, X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import api from '../../utils/api';
import { Empty, Panel, Tabs } from '../../components/portal/WorkspaceUI';
import { StudentLoading } from '../../components/portal/StudentLoading';
import SeatChangeModal from '../../components/student/SeatChangeModal';
import CombinedSeatShiftModal from '../../components/student/CombinedSeatShiftModal';
import ProfileCard from './profile/ProfileCard';
import ProfileDialogs from './profile/ProfileDialogs';
import StudyActivity from './profile/StudyActivity';
import { memberInfo } from './profile/profileData';
import './profile/profile.css';

const EXAM_TARGETS = [
    { value: 'ssc_cgl', label: 'SSC CGL' },
    { value: 'ssc_chsl', label: 'SSC CHSL' },
    { value: 'ssc_gd', label: 'SSC GD Constable' },
    { value: 'ssc_mts', label: 'SSC MTS' },
    { value: 'ssc_cpo', label: 'SSC CPO' },
    { value: 'upsc_cse', label: 'UPSC CSE' },
    { value: 'upsc_cds', label: 'UPSC CDS' },
    { value: 'ibps_po', label: 'IBPS PO' },
    { value: 'ibps_clerk', label: 'IBPS Clerk' },
    { value: 'sbi_po', label: 'SBI PO' },
    { value: 'sbi_clerk', label: 'SBI Clerk' },
    { value: 'rrb_ntpc', label: 'RRB NTPC' },
    { value: 'jee_main', label: 'JEE Main' },
    { value: 'neet_ug', label: 'NEET UG' },
    { value: 'bpsc_pre', label: 'BPSC CCE Prelims (BPSE)' },
    { value: 'class_6', label: 'Class 6' },
    { value: 'class_7', label: 'Class 7' },
    { value: 'class_8', label: 'Class 8' },
    { value: 'class_9', label: 'Class 9' },
    { value: 'class_10', label: 'Class 10' },
    { value: 'class_11', label: 'Class 11' },
    { value: 'class_12', label: 'Class 12' },
    { value: 'generic', label: 'General Aptitude & Knowledge' }
];

const sections = [
    ['details', 'Personal details', UserRound],
    ['activity', 'Activity', ChartNoAxesColumn],
    ['requests', 'Requests', Send],
    ['security', 'Security', ShieldCheck],
];

function ActionRow({ icon: Icon, title, detail, action }) {
    return (
        <button type="button" className="pf-action" onClick={action}>
            <span className="pf-icon"><Icon /></span>
            <span><strong>{title}</strong>{detail && <small>{detail}</small>}</span>
            <ChevronRight />
        </button>
    );
}

function PersonalDetails({ profile, focus, saveExam, saving }) {
    const input = useRef(null);
    useEffect(() => {
        if (!focus) return;
        input.current.focus({ preventScroll: true });
        input.current.scrollIntoView({ block: 'center' });
    }, [focus]);

    const fields = [
        [UserRound, 'Full name', profile.name],
        [Users, 'Gender', profile.gender && profile.gender[0].toUpperCase() + profile.gender.slice(1)],
        [Mail, 'Email address', profile.email],
        [Phone, 'Mobile number', profile.mobile || profile.phone],
        [MapPin, 'Address', profile.address],
    ];
    return (
        <div className="pf-details">
            <dl>
                {fields.map(([Icon, label, value]) => (
                    <div key={label}>
                        <dt><Icon size={17} />{label}</dt>
                        <dd>{value || <span>Not provided</span>}</dd>
                    </div>
                ))}
            </dl>
            <div className="pf-target">
                <div>
                    <label htmlFor="exam-target"><Target size={18} />Exam target</label>
                    <p>Personalises your daily challenges.</p>
                </div>
                <select id="exam-target" ref={input} value={profile.examTarget || 'generic'}
                    onChange={event => saveExam(event.target.value)} disabled={saving}>
                    {profile.examTarget && !EXAM_TARGETS.some(opt => opt.value === profile.examTarget) &&
                        <option value={profile.examTarget}>{profile.examTarget}</option>}
                    {EXAM_TARGETS.map(opt => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
                </select>
            </div>
        </div>
    );
}

function Requests({ active, open }) {
    if (!active) return (
        <Empty title="Requests unavailable">
            Contact the library to reactivate your membership.
            <Link to="/contact" className="ws-link">Contact admin <ArrowUpRight size={16} /></Link>
        </Empty>
    );
    return (
        <div className="pf-options">
            <ActionRow icon={Clock3} title="Change shift" detail="See available times for your current seat." action={() => open('shift')} />
            <ActionRow icon={Armchair} title="Change seat" detail="Choose a different desk from the seat map." action={() => open('seat')} />
            <ActionRow icon={RefreshCw} title="Change seat and shift" detail="Request a new desk and study time together." action={() => open('combined')} />
            <p>Library staff review each request. You’ll receive a notification when they respond.</p>
        </div>
    );
}

function AccountSecurity({ enabled, open, logout, refresh }) {
    return (
        <div className="pf-options">
            {enabled === null ? <StudentLoading inline variant="compact" message="Checking PIN status…" /> :
                enabled === undefined ? <ActionRow icon={RefreshCw} title="Retry PIN status" detail="PIN settings couldn’t load." action={refresh} /> :
                    <>
                        <ActionRow icon={Fingerprint} title={enabled ? 'Change app PIN' : 'Set app PIN'}
                            detail={enabled ? 'Quick login is enabled.' : 'Use a 4–6 digit PIN for quick login.'}
                            action={() => open(enabled ? 'change' : 'set')} />
                        {enabled && <ActionRow icon={LockKeyhole} title="Remove app PIN"
                            detail="Turn off quick PIN login." action={() => open('remove')} />}
                    </>}
            <ActionRow icon={KeyRound} title="Change password" detail="Update the password you use to sign in." action={() => open('password')} />
            <ActionRow icon={LogOut} title="Sign out" detail="End this session on your device." action={logout} />
        </div>
    );
}

function LibraryInfo({ member, open }) {
    return (
        <aside className="pf-aside">
            <Panel title="Library access" className="pf-access"
                actions={<Link to="/student/seat" className="ws-link">My seat <ArrowUpRight size={16} /></Link>}>
                <div>
                    <div><Armchair /><span>Seat</span><strong>{member.seat || 'Unassigned'}</strong></div>
                    <div><Clock3 /><span>Shift</span><strong>{member.shift || member.hours || 'Unassigned'}</strong></div>
                </div>
                {member.shift && member.hours && <p>Study hours <strong>{member.hours}</strong></p>}
            </Panel>
            <Panel title="Documents" className="pf-docs">
                <ActionRow icon={FileText} title="Admission form" action={() => open('admission')} />
                <ActionRow icon={Receipt} title="Payment receipt" action={() => open('receipt')} />
            </Panel>
        </aside>
    );
}

export default function Profile() {
    const { user, updateUser, logout } = useAuth();
    const { search } = useLocation();
    const [profile, setProfile] = useState(null);
    const [loading, setLoading] = useState(true);
    const [savingExam, setSavingExam] = useState(false);
    const [pinEnabled, setPinEnabled] = useState(null);
    const [section, setSection] = useState('details');
    const [dialog, setDialog] = useState('');
    const [notice, setNotice] = useState(null);
    const focusExam = new URLSearchParams(search).get('focus') === 'examTarget';

    useEffect(() => {
        fetchProfile();
        fetchPinStatus();
    }, []);
    useEffect(() => {
        if (focusExam) setSection('details');
    }, [focusExam]);
    useEffect(() => {
        if (!notice) return;
        const timer = setTimeout(() => setNotice(null), 4500);
        return () => clearTimeout(timer);
    }, [notice]);

    async function fetchProfile() {
        try {
            const { data } = await api.get('/auth/me');
            setProfile(data.user);
            updateUser(data.user);
        } catch {
            setNotice({ error: true, message: 'Could not refresh your profile.' });
        } finally {
            setLoading(false);
        }
    }

    async function fetchPinStatus() {
        setPinEnabled(null);
        try {
            const { data } = await api.get('/student/pin/status');
            setPinEnabled(data.success ? Boolean(data.appPinEnabled) : undefined);
        } catch {
            setPinEnabled(undefined);
        }
    }

    function patchProfile(changes) {
        setProfile(current => ({ ...current, ...changes }));
        updateUser(changes);
    }

    async function saveExam(examTarget) {
        setSavingExam(true);
        try {
            const { data } = await api.put('/student/profile', { examTarget });
            patchProfile({ examTarget: data.user?.examTarget ?? examTarget });
            setNotice({ message: 'Exam target updated.' });
        } catch (error) {
            setNotice({ error: true, message: error.response?.data?.message || 'Could not update your exam target.' });
        } finally {
            setSavingExam(false);
        }
    }

    function finish(result) {
        if ('pin' in result) setPinEnabled(result.pin);
        if ('profileImage' in result) {
            patchProfile({ profileImage: result.profileImage });
            fetchProfile();
        }
        setDialog('');
        setNotice({ message: result.message });
    }

    if (loading) return <StudentLoading />;
    if (!profile) return (
        <div className="al-page">
            <Panel><Empty title="Could not load your profile">
                <button className="ws-btn" onClick={() => { setNotice(null); setLoading(true); fetchProfile(); }}>Try again</button>
            </Empty></Panel>
        </div>
    );

    const member = memberInfo(profile);
    const qrValue = JSON.stringify({ token: user?.qrToken, id: user?.id || user?._id });
    const close = () => setDialog('');
    const requestSuccess = () => {
        finish({ message: 'Change request sent for review.' });
        fetchProfile();
    };

    return (
        <div className="al-page pf-page">
            <ProfileCard profile={profile} member={member} qrValue={qrValue} open={setDialog} />
            <div className="pf-layout">
                <Panel className="pf-settings">
                    <Tabs label="Profile settings" value={section} onChange={setSection}
                        items={sections.map(([id, title, Icon]) => [id, <><Icon aria-hidden="true" />{title}</>])} />
                    {section === 'details' && <PersonalDetails profile={profile} focus={focusExam}
                        saving={savingExam} saveExam={saveExam} />}
                    {section === 'activity' && <StudyActivity />}
                    {section === 'requests' && <Requests active={profile.isActive} open={setDialog} />}
                    {section === 'security' && <AccountSecurity enabled={pinEnabled} refresh={fetchPinStatus}
                        open={setDialog} logout={() => logout()} />}
                </Panel>
                <LibraryInfo member={member} open={setDialog} />
            </div>
            {dialog === 'seat' ? (
                <SeatChangeModal isOpen onClose={close} currentSeat={profile.seat} onSuccess={requestSuccess} />
            ) : dialog === 'combined' ? (
                <CombinedSeatShiftModal isOpen onClose={close} currentSeat={profile.seat} onSuccess={requestSuccess} />
            ) : dialog && (
                <ProfileDialogs mode={dialog} profile={profile} member={member} qrValue={qrValue}
                    close={close} finish={finish} openCombined={() => setDialog('combined')} />
            )}
            {notice && (
                <div className="pf-notice" role={notice.error ? 'alert' : 'status'}>
                    {notice.error ? <CircleAlert /> : <CheckCircle2 />}{notice.message}
                    <button aria-label="Dismiss" onClick={() => setNotice(null)}><X /></button>
                </div>
            )}
        </div>
    );
}
