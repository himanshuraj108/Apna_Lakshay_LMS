import { StudentLoading } from './StudentLoading';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
    Armchair, ArrowRight, ArrowUpRight, BookOpen, Camera, CameraOff, Check, CirclePlay,
    FilePenLine, Flame, FlaskConical, Scan, Wallet, X, Zap,
} from 'lucide-react';
import api from '../../utils/api';
import { useLanguage } from '../../context/LanguageContext';
import target from './art/target.webp';

const shortcutIcons = { 'mock-test': FlaskConical, books: BookOpen, notes: FilePenLine, videos: CirclePlay };
export function learningTitle(card, language) {
    if (language === 'hi') return card.label;
    return { 'mock-test': 'AI mock test', videos: 'Video lessons' }[card.id] || card.label;
}

function AttendanceButton({ loading, onCamera, onManual, manualEnabled, windowText }) {
    const dialog = useRef(null);
    const { language } = useLanguage();
    return (
        <>
            <button className={windowText ? 'al-button' : 'al-button al-attendance-pulse'} disabled={loading} onClick={() => {
                if (!manualEnabled && !windowText) onCamera();
                else dialog.current.showModal();
            }}>
                <Scan />{loading ? 'Checking…' : language === 'hi' ? 'उपस्थिति दर्ज करें' : 'Mark attendance'}
            </button>
            <dialog className="al-attendance" ref={dialog} aria-label="Mark attendance">
                <div className="al-row">
                    <h2>Mark attendance</h2>
                    <button aria-label="Close" onClick={() => dialog.current.close()}><X /></button>
                </div>
                {windowText ? <p>{windowText}</p> : (
                    <>
                        <button onClick={() => { dialog.current.close(); onCamera(); }}><Camera />With camera</button>
                        {manualEnabled && <button onClick={() => { dialog.current.close(); onManual(); }}><CameraOff />Without camera</button>}
                    </>
                )}
            </dialog>
        </>
    );
}

function TodayPlan({ today, to }) {
    const [tasks, setTasks] = useState(null);
    const [error, setError] = useState('');
    const [saving, setSaving] = useState(null);
    useEffect(() => {
        const controller = new AbortController();
        api.get('/study/tasks', { signal: controller.signal }).then(({ data }) => {
            const due = data.tasks.filter(task => task.dueDate && new Date(task.dueDate)
                .toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }) === today);
            setTasks(due.slice(0, 3));
        }).catch(() => {
            if (!controller.signal.aborted) setError('Could not load your plan. Open the planner to try again.');
        });
        return () => controller.abort();
    }, [today]);
    const toggle = async task => {
        setSaving(task._id);
        setError('');
        try {
            const { data } = await api.patch('/study/tasks/' + task._id, { completed: !task.completed });
            if (!data.success || !data.task) throw new Error();
            setTasks(items => items.map(item => item._id === task._id ? data.task : item));
        } catch {
            setError('Task was not saved. Try again.');
        } finally {
            setSaving(null);
        }
    };
    return (
        <section className="al-card al-plan">
            <div className="al-row">
                <h2>Today’s plan</h2>
                <Link to={to}>Open planner <ArrowUpRight /></Link>
            </div>
            {error && <p role="alert">{error}</p>}
            {!tasks && !error && <StudentLoading inline variant="compact" message="Loading your plan…" />}
            {tasks?.length === 0 && <p>No tasks due today. <Link to={to}>Add a task</Link></p>}
            {tasks?.map(task => (
                <label key={task._id}>
                    <input type="checkbox" checked={!!task.completed} disabled={saving !== null} onChange={() => toggle(task)} />
                    <span title={task.title}>{task.title}</span>
                    {task.estimatedTime > 0 && <small>{task.estimatedTime} min</small>}
                </label>
            ))}
        </section>
    );
}

function Metrics({ data, streak, onHolidays }) {
    const { attendance, fee, onlinePaymentEnabled } = data;
    const percentage = Number(attendance?.percentage) || 0;
    const amount = fee?.status === 'partial' ? fee.outstanding ?? fee.amount : fee?.amount;
    const canPay = fee?.status && fee.status !== 'paid' && onlinePaymentEnabled;
    return (
        <div className="al-metrics">
            <div className="al-card al-metric">
                <Link to="/student/attendance">
                    <h3>Attendance</h3>
                    <div><strong>{percentage}%</strong> <span>{attendance?.present || 0} of {attendance?.total || 0} days</span></div>
                </Link>
                {onHolidays && <button className="al-holidays" onClick={onHolidays}>Holidays</button>}
                <i aria-hidden="true" style={{ '--progress': Math.min(100, Math.max(0, percentage)) + '%' }} />
            </div>
            <div className="al-card al-metric">
                <Link to="/student/fees">
                    <h3>Library fee</h3>
                    <div>
                        <strong>{amount != null ? '₹' + Number(amount).toLocaleString('en-IN') : '—'}</strong>
                        {fee?.status && <span className={'al-status ' + fee.status}>{fee.status === 'paid' && <Check />}{fee.status}</span>}
                    </div>
                </Link>
                {canPay ? <Link className="al-pay" to="/student/fees?pay=now">Pay now</Link> : <Wallet />}
            </div>
            <Link className="al-card al-metric" to="/student?view=leaderboard">
                <div><h3>Study streak</h3><strong>{streak == null ? '—' : streak + (streak === 1 ? ' day' : ' days')}</strong></div>
                <Flame />
            </Link>
        </div>
    );
}

export default function Overview({ name, minutes, desks, today, data, streak, attendance, onHolidays,
    planner, challenge, resources, children }) {
    const { language } = useLanguage();
    const greeting = minutes < 720 ? 'Good morning' : minutes < 1020 ? 'Good afternoon' : 'Good evening';
    const first = name?.trim().split(/\s+/)[0] || '';
    const shortcuts = [...resources].sort((a, b) => Number(b.id === 'mock-test') - Number(a.id === 'mock-test'));
    return (
        <>
            <section className="al-hero">
                <h1>{language === 'hi' ? 'नमस्ते' : greeting}{first && ', ' + first[0].toUpperCase() + first.slice(1).toLowerCase()}</h1>
                <div className="al-desks">
                    {desks.map((desk, i) => (
                        <div key={i}>
                            <Link to="/student/seat"><Armchair />{desk.label}</Link>
                            {desk.details && <span>{desk.details}</span>}
                        </div>
                    ))}
                </div>
                <div className="al-actions">
                    <AttendanceButton {...attendance} />
                    <Link to="/student/view-seats">View seat map <ArrowRight /></Link>
                </div>
            </section>
            {children}
            <Metrics data={data} streak={streak} onHolidays={onHolidays} />
            <div className="al-day">
                <section className="al-card al-challenge">
                    <img src={target} alt="" />
                    <div className="al-kicker"><Zap /> Daily challenge</div>
                    <h2>{challenge.title}</h2>
                    <p>{challenge.description}</p>
                    {challenge.action && (
                        <button className="al-button al-dark" onClick={challenge.action}>{challenge.label} <ArrowRight /></button>
                    )}
                </section>
                {planner && <TodayPlan to={planner.link} today={today} />}
            </div>
            {resources.length > 0 && <section>
                <h2>Quick access</h2>
                <div className="al-shortcuts">
                    {shortcuts.map(card => {
                        const Icon = shortcutIcons[card.id];
                        return (
                            <Link key={card.id} to={card.to} className="al-card">
                                <Icon />{learningTitle(card, language)}<ArrowUpRight />
                            </Link>
                        );
                    })}
                </div>
            </section>}
        </>
    );
}
