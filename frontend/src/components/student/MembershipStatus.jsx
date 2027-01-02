import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
    Armchair, ArrowRight, Check, Clock3, Hourglass, LockKeyhole, LogOut, Phone,
    RefreshCw, UserRound, UsersRound,
} from 'lucide-react';
import Brand from '../portal/Brand';
import { shiftDescription } from '../portal/studentStatus';
import { useAuth } from '../../context/AuthContext';
import './membership.css';

const screens = {
    pending: {
        icon: Hourglass, label: 'Seat allocation', title: 'Allocation pending',
        description: 'Your account is active. The library team will assign your desk and shift.',
        steps: [
            ['Registration complete', 'You can sign in and view your profile.'],
            ['Waiting for a desk', 'The library team will confirm your seat and study hours.'],
            ['Mark attendance', 'Once assigned, your seat will appear in My seat and you can mark attendance.'],
        ],
    },
    waiting: {
        icon: UsersRound, label: 'Waiting list', title: 'Waiting for a vacancy',
        description: 'You’re on the waiting list for a permanent desk. You can still use your study tools and look for an open seat.',
        steps: [
            ['On the waiting list', 'The library has received your request.'],
            ['Waiting for a match', 'Staff will assign a desk when one is available for your shift.'],
            ['Check your assignment', 'Your new desk and shift will appear in My seat.'],
        ],
    },
    flexible: {
        icon: Armchair, label: 'Active membership', title: 'Flexible seating',
        description: 'Choose an available desk during your allotted hours. You don’t need a permanent seat.',
        steps: [
            ['Flexible access enabled', 'Your account is set up for open seating.'],
            ['Find an available desk', 'Check which desks are free for your shift.'],
            ['Finish your session', 'Release the desk when you leave so another student can use it.'],
        ],
    },
    inactive: {
        icon: LockKeyhole, label: 'Membership', title: 'Account inactive',
        description: 'Your library membership is paused. Contact the library to restore your desk, attendance and study access.',
        steps: [
            ['Your records are saved', 'Your attendance history, mock test credits and receipts are still on file.'],
            ['Contact the library', 'Share your student ID with the office and ask about reactivation.'],
            ['Check your status', 'Once the library reactivates your account, refresh to see your access.'],
        ],
    },
    review: {
        icon: Clock3, label: 'Membership review', title: 'Inactivation under review',
        description: 'A sub-admin requested that your membership be paused. Your desk has been released while the super admin reviews the request.',
        steps: [
            ['Request received', 'Your attendance history, credits and receipts are saved.'],
            ['Awaiting approval', 'The super admin will review the request. Contact the office if you have questions.'],
            ['Check the decision', 'Refresh your status to see whether your membership has changed.'],
        ],
    },
};

function RefreshStatus() {
    const [refreshing, setRefreshing] = useState(false);
    return <button className="ms-action" disabled={refreshing} onClick={() => {
        setRefreshing(true);
        // Recheck the signed-in student and seat together, including temporary assignments.
        window.location.reload();
    }}>
        <RefreshCw />{refreshing ? 'Checking…' : 'Refresh status'}
    </button>;
}

export default function MembershipStatus({ status, shift, embedded = false, back = false, onContinue }) {
    const { user, logout } = useAuth();
    const { label, icon: Icon, title, description, steps } = screens[status];
    const restricted = status === 'inactive' || status === 'review';
    const findSeat = !restricted && (embedded || status !== 'pending');
    const studentKey = user.id || user._id;
    const hours = shiftDescription(shift) || shiftDescription(user.flexShift);
    function continueToDashboard() {
        if (status === 'pending') sessionStorage.setItem('seenAllocation', studentKey);
        onContinue?.();
    }
    const id = user.studentId || user.enrollmentNumber || (studentKey && 'AL-' + studentKey.slice(-6).toUpperCase());
    const details = [
        ['Name', user.name], ['Student ID', id],
        ['Contact', user.mobile || user.phoneNumber || user.phone || user.email],
        ...(!restricted ? [
            ['Desk', { pending: 'Pending assignment', waiting: 'Waiting list', flexible: 'Any available desk' }[status]],
            [status === 'waiting' ? 'Preferred shift' : 'Study hours', hours],
        ] : [['Status', status === 'review' ? 'Pending review' : 'Inactive']]),
    ];
    const Heading = embedded ? 'h2' : 'h1';
    const Subtitle = embedded ? 'h3' : 'h2';
    const card = <section className="ms-card" aria-labelledby="ms-heading">
        <header className="ms-hero">
            <div>
                <span className="ms-label"><Icon aria-hidden="true" />{label}</span>
                <Heading id="ms-heading">{title}</Heading>
                <p>{description}</p>
            </div>
        </header>
        <div className="ms-body">
            <div>
                <Subtitle className="ms-subtitle">{status === 'flexible' ? 'Using a desk' : 'What happens next'}</Subtitle>
                <ol className="ms-steps">
                    {steps.map(([name, detail], i) => <li key={name} aria-current={i === 1 ? 'step' : undefined}>
                        <span aria-hidden="true">{i === 0 ? <Check /> : i === 1 ? <Clock3 /> : i + 1}</span>
                        <div><strong>{name}</strong><p>{detail}</p></div>
                    </li>)}
                </ol>
            </div>
            <div className="ms-student">
                <Subtitle className="ms-subtitle">Student details</Subtitle>
                <dl>{details.map(([key, value]) => value ? <div key={key}><dt>{key}</dt><dd>{value}</dd></div> : null)}</dl>
                {!restricted && <Link to="/student/profile"><UserRound />View profile</Link>}
            </div>
        </div>
        <footer className="ms-actions">
            <RefreshStatus />
            {restricted ? <>
                {back && <Link className="ms-action" to="/student">Back to dashboard</Link>}
                <a className="ms-action primary" href="https://www.apnalakshay.com/contact" target="_blank" rel="noopener noreferrer">
                    <Phone />Contact administration
                </a>
            </> : <>
                {findSeat && <Link className="ms-action primary" to="/student/find-seat">Find a seat<ArrowRight /></Link>}
                <Link className={'ms-action' + (findSeat ? '' : ' primary')} to="/student" onClick={continueToDashboard}>
                    {findSeat ? 'Dashboard' : <>Continue to dashboard<ArrowRight /></>}
                </Link>
            </>}
        </footer>
    </section>;
    if (embedded) return <div className="ms-panel">{card}</div>;
    return <div className="al-ui ms-page">
        <header className="ms-top"><Brand /><button onClick={() => logout()}><LogOut />Log out</button></header>
        <main className="ms-panel">{card}</main>
    </div>;
}
