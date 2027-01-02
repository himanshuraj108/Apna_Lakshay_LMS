import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
    Armchair, Bell, CalendarCheck, ChevronRight, ClipboardList, Footprints, IdCard, LayoutDashboard,
    LockKeyhole, LogOut, Menu, PanelLeft, QrCode, ShieldCheck, Users, Wallet, X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import Brand from '../../components/portal/Brand';
import { StaffLoading } from '../subadmin/StaffLoading';
import { modules, currentModule, canOpen } from '../subadmin/staffData';
import Overview from '../subadmin/Overview';

const Students = lazy(() => import('../subadmin/Students'));
const views = {
    home: Overview, students: Students, id_cards: Students,
    attendance: lazy(() => import('../subadmin/Attendance')),
    fees: lazy(() => import('../subadmin/Fees')),
    requests: lazy(() => import('../subadmin/Requests')),
    notifications: lazy(() => import('../subadmin/Notifications')),
    vacant_seats: lazy(() => import('../subadmin/Vacancies')),
    walkin: lazy(() => import('../subadmin/Walkins')),
    kiosk: lazy(() => import('./QrKiosk')),
};
const icons = {
    home: LayoutDashboard, students: Users, id_cards: IdCard, attendance: CalendarCheck, fees: Wallet,
    requests: ClipboardList, notifications: Bell, vacant_seats: Armchair, walkin: Footprints, kiosk: QrCode,
};

function StaffNav({ current, links, close }) {
    const { user, logout, setSubAdminVerified } = useAuth();
    return <>
        <div className="sa-brand"><Link to="/sub-admin" onClick={close}><Brand /></Link>
            {close && <button className="sa-icon" onClick={close} aria-label="Close navigation"><X /></button>}
        </div>
        <div className="sa-role"><ShieldCheck />Sub-admin panel</div>
        <nav aria-label="Staff navigation">
            {[{ key: 'home', title: 'Overview', path: '/sub-admin' }, ...links].map(item => {
                const Icon = icons[item.key];
                return <Link key={item.key} to={item.path} onClick={close} aria-current={current === item.key ? 'page' : undefined}>
                    <Icon />{item.title}
                </Link>;
            })}
        </nav>
        <div className="sa-account">
            {user.hasPin !== false && <button onClick={() => setSubAdminVerified(false)}><LockKeyhole />Lock panel</button>}
            <button onClick={() => { close?.(); logout(); }}><LogOut />Sign out</button>
        </div>
    </>;
}

export default function SubAdminDashboard() {
    const { user } = useAuth();
    const { pathname, search } = useLocation();
    const drawer = useRef(null);
    const [collapsed, setCollapsed] = useState(false);
    const permissions = user.permissions || [];
    const links = modules.filter(item => permissions.includes(item.key));
    const current = currentModule(pathname, search);
    const View = views[current?.key];
    const initials = user.name?.split(' ').slice(0, 2).map(v => v[0]).join('').toUpperCase();
    useEffect(() => {
        window.scrollTo(0, 0);
        const title = document.title;
        document.title = (current?.title || 'Staff') + ' · Apna Lakshay';
        return () => { document.title = title; };
    }, [current?.key, current?.title]);
    const nav = { current: current?.key, links };
    return (
        <div className={'al-ui sa-root' + (collapsed ? ' sa-collapsed' : '')}>
            <aside className="sa-side"><StaffNav {...nav} /></aside>
            <dialog ref={drawer} className="sa-drawer" aria-label="Navigation"
                onClick={e => { if (e.target === drawer.current) drawer.current.close(); }}>
                <div><StaffNav {...nav} close={() => drawer.current.close()} /></div>
            </dialog>
            <div className="sa-work">
                <header className="sa-top">
                    <button className="sa-icon sa-desktop" aria-label="Toggle sidebar" aria-expanded={!collapsed}
                        onClick={() => setCollapsed(!collapsed)}><PanelLeft /></button>
                    <button className="sa-icon sa-mobile" aria-label="Open navigation" onClick={() => drawer.current.showModal()}><Menu /></button>
                    <Link to="/sub-admin" className="sa-mobile"><Brand /></Link>
                    <div className="sa-crumb"><Link to="/sub-admin">Sub-admin</Link><ChevronRight />{current?.title}</div>
                    <div className="sa-person"><span>{initials || 'AL'}</span><strong>{user.name}</strong></div>
                </header>
                <main className="sa-main">
                    <Suspense fallback={<StaffLoading inline />}>
                        {View && canOpen(current.key, permissions)
                            ? <View key={current.key} cards={current.key === 'id_cards'} links={links} icons={icons} />
                            : <div className="sa-panel sa-empty">
                                <LockKeyhole /><h1>Access required</h1>
                                <p>Ask the library administrator to enable this module for your account.</p>
                                <Link className="sa-btn" to="/sub-admin">Back to overview</Link>
                            </div>}
                    </Suspense>
                </main>
            </div>
        </div>
    );
}
