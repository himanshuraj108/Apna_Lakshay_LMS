import { useEffect } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { Armchair, ArrowRight, Headset, MapPin } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import Brand from '../portal/Brand';
import Footer from '../layout/Footer';
import '../portal/workspace.css';
import './library.css';

const links = [
    ['/public-seats', Armchair, 'Available seats'],
    ['/location', MapPin, 'Library map'],
    ['/contact', Headset, 'Contact'],
];

export function LibraryHeader() {
    const { user } = useAuth();
    const home = !user ? '/login' : user.role === 'admin' ? '/admin' :
        user.role === 'subadmin' ? '/sub-admin' : '/student';
    return (
        <header className="lib-header">
            <div>
                <Link to={home}><Brand /></Link>
                <nav aria-label="Library information">
                    {links.map(([to, Icon, name]) => (
                        <NavLink key={to} to={to}><Icon />{name}</NavLink>
                    ))}
                </nav>
                <Link className="al-button al-dark" to={home}>{user ? 'Dashboard' : 'Log in'}<ArrowRight /></Link>
            </div>
        </header>
    );
}

export default function LibraryPage({ title, children, className = '' }) {
    const { pathname } = useLocation();
    useEffect(() => {
        const original = document.title;
        document.title = title + ' · Apna Lakshay';
        if (!window.location.hash) window.scrollTo(0, 0);
        return () => { document.title = original; };
    }, [pathname, title]);
    return (
        <div className={'al-ui al-page-body lib-page ' + className}>
            <LibraryHeader />
            <main className="lib-main">{children}</main>
            <Footer compact />
        </div>
    );
}

export function LibraryLoading({ path }) {
    if (path === '/' || path === '/login') {
        return (
            <div className="al-ui lib-login-loading" role="status">
                <span className="sr-only">Loading login…</span>
                <div aria-hidden="true"><Brand /></div>
                <div aria-hidden="true">
                    <i className="lib-placeholder" /><i className="lib-placeholder" />
                    <i className="lib-placeholder" /><i className="lib-placeholder" />
                </div>
            </div>
        );
    }
    const seats = path === '/public-seats';
    return (
        <div className="al-ui al-page-body lib-page">
            <LibraryHeader />
            <main className="lib-main" role="status">
                <span className="sr-only">Loading library information…</span>
                <div aria-hidden="true" className="lib-placeholder lib-intro" />
                {seats ? <SeatLoading /> : <div aria-hidden="true" className="lib-placeholder lib-body-placeholder" />}
            </main>
        </div>
    );
}

export function SeatLoading() {
    return (
        <div className="lib-loading" role="status">
            <span className="sr-only">Loading seat availability…</span>
            <div aria-hidden="true"><i /><i /><i /><i /></div>
            <div aria-hidden="true"><i />{Array.from({ length: 28 }, (_, i) => <i key={i} />)}</div>
        </div>
    );
}
