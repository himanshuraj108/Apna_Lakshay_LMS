import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
    Armchair, Bell, BookOpen, CalendarCheck, CalendarDays, ChartColumn, ChevronDown, ChevronRight,
    Headset, IdCard, LayoutGrid, LogOut, Menu, MessageSquare, NotebookText, PanelLeft,
    Settings, Trophy, Users, UserRound, Wallet, X,
} from 'lucide-react';
import { BASE_URL, getDeterministicAvatar } from '../../utils/api';
import Brand from './Brand';
import './portal.css';

export const views = {
    overview: 'Overview',
    learning: 'Learning hub',
    leaderboard: 'Leaderboard',
    support: 'Help & support',
};

function Profile({ user, report, onLogout }) {
    const [failed, setFailed] = useState(false);
    const popup = useRef(null);
    const image = user.profileImage && user.profileImage !== '/uploads/avatars/avatar1.svg'
        ? user.profileImage : getDeterministicAvatar(user._id || user.id, user.gender);
    useEffect(() => {
        const close = event => {
            if (popup.current && (event.key === 'Escape' || !popup.current.contains(event.target))) popup.current.open = false;
        };
        document.addEventListener('pointerdown', close);
        document.addEventListener('keydown', close);
        return () => {
            document.removeEventListener('pointerdown', close);
            document.removeEventListener('keydown', close);
        };
    }, []);
    return (
        <details className="al-profile" ref={popup}>
            <summary aria-label="Account menu">
                {failed ? <b>{user.name?.[0] || 'S'}</b> :
                    <img src={image.startsWith('http') ? image : BASE_URL + image} alt="" onError={() => setFailed(true)} />}
                <span>{user.name?.split(' ')[0]?.toLowerCase()}</span><ChevronDown />
            </summary>
            <div className="al-card" onClick={() => { popup.current.open = false; }}>
                <Link to="/student/profile"><UserRound />My profile</Link>
                {report && <Link to={report.link}><ChartColumn />My report</Link>}
                <Link to="/student/wallet"><Wallet />Wallet</Link>
                <button onClick={onLogout}><LogOut />Log out</button>
            </div>
        </details>
    );
}

export default function PortalShell({ title, user, view, unread, actions, onLogout, children }) {
    const { pathname, hash } = useLocation();
    const [collapsed, setCollapsed] = useState(false);
    const drawer = useRef(null);
    useEffect(() => { if (!hash) window.scrollTo(0, 0); }, [view, pathname, hash]);
    const item = (id, label, Icon) => {
        const config = actions[id];
        if (!config) return null;
        const content = <><Icon />{label}{config._isNew && <small>New</small>}</>;
        return config.action
            ? <button onClick={config.action}>{content}</button>
            : <Link to={config.link} aria-current={pathname + hash === config.link ? 'page' : undefined}>{content}</Link>;
    };
    const link = (key, Icon) => (
        <Link to={key === 'overview' ? '/student' : '/student?view=' + key}
            aria-current={view === key ? 'page' : undefined}>
            <Icon />{views[key]}
            {key === 'support' && actions.support?.badge > 0 && <small>{actions.support.badge}</small>}
        </Link>
    );
    const navigation = (
        <nav className="al-side" aria-label="Student navigation" onClick={e => {
            if (e.target.closest('a,button')) drawer.current.close();
        }}>
            <div className="al-brand-row">
                <Link to="/student"><Brand /></Link>
                <button className="al-mobile" aria-label="Close navigation"><X /></button>
            </div>
            <h2>Library</h2>
            {link('overview', LayoutGrid)}
            <Link to="/student/seat" aria-current={view === 'seat' && !hash ? 'page' : undefined}><Armchair />My seat</Link>
            <Link to="/student/attendance" aria-current={view === 'attendance' && !hash ? 'page' : undefined}><CalendarCheck />Attendance</Link>
            <Link to="/student/fees" aria-current={view === 'fees' && !hash ? 'page' : undefined}><Wallet />Fees</Link>
            {item('id-card', 'ID card', IdCard)}
            <h2>Study</h2>
            {link('learning', BookOpen)}
            {item('planner', 'Study planner', NotebookText)}
            {item('ask-ai', 'Doubt board', MessageSquare)}
            {item('discussion', 'Discussions', Users)}
            {link('leaderboard', Trophy)}
            <div className="al-spacer" />
            {link('support', Headset)}
            <Link to="/student/profile" aria-current={view === 'profile' && !hash ? 'page' : undefined}><Settings />Settings</Link>
        </nav>
    );
    return (
        <div className={'al-ui al-shell' + (collapsed ? ' al-collapsed' : '')}>
            <aside className="al-desktop">{navigation}</aside>
            <dialog className="al-drawer" ref={drawer} aria-label="Navigation"
                onClick={e => { if (e.target === drawer.current) drawer.current.close(); }}>
                {navigation}
            </dialog>
            <div className="al-workspace">
                <header className="al-header">
                    <button className="al-desktop" aria-label="Toggle sidebar" aria-expanded={!collapsed}
                        onClick={() => setCollapsed(value => !value)}><PanelLeft /></button>
                    <button className="al-mobile" aria-label="Open navigation" onClick={() => drawer.current.showModal()}><Menu /></button>
                    {title ? (
                        <nav className="al-desktop ws-crumb" aria-label="Breadcrumb">
                            <Link to="/student">Overview</Link>
                            {view === 'learning' && <><ChevronRight /><Link to="/student?view=learning">Learning hub</Link></>}
                            <ChevronRight /><span aria-current="page">{title}</span>
                        </nav>
                    ) : <strong className="al-desktop">{views[view]}</strong>}
                    <Link to="/student" className="al-mobile"><Brand /></Link>
                    <div className="al-date"><CalendarDays />
                        {new Date().toLocaleDateString('en-IN', {
                            weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata',
                        })}
                    </div>
                    <Link className="al-bell" to="/student/notifications" aria-label={unread == null ? 'Notifications' : 'Notifications, ' + unread + ' unread'}>
                        <Bell />{unread > 0 && <span>{unread > 99 ? '99+' : unread}</span>}
                    </Link>
                    <Profile user={user} report={actions['my-report']} onLogout={onLogout} />
                </header>
                <main className={title ? 'al-page-body' : 'al-content'}>{children}</main>
            </div>
        </div>
    );
}
