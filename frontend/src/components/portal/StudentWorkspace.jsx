import { createContext, Suspense, useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import api from '../../utils/api';
import PortalShell from './PortalShell';
import { StudentLoading } from './StudentLoading';
import { studentPages, studentPath, sectionFor } from './studentPages';
import books from './art/books.webp';
import notes from './art/notes.webp';
import videos from './art/videos.webp';
import target from './art/target.webp';

const art = { books, notes, videos, 'mock-test': target, planner: notes, 'ai/note-summarizer': notes };
export const NotificationContext = createContext(null);

const links = {
    planner: '/student/planner', 'ask-ai': '/student/doubt', discussion: '/student/chat',
    'my-report': '/student/report', 'id-card': '/student/profile#id-card',
};

export function PageHeading({ children }) {
    const path = studentPath(useLocation().pathname);
    const [title, description] = studentPages[path];
    const learning = sectionFor(path) === 'learning';
    return (
        <div className={'al-page-heading al-card' + (art[path] ? ' al-spot' : '')}>
            <div>
                <Link to={learning ? '/student?view=learning' : '/student'}>
                    {learning ? 'Learning hub' : 'Overview'} <ChevronRight />
                </Link>
                <h1>{title}</h1>
                <p>{description}</p>
            </div>
            {children && <div className="al-heading-tools">{children}</div>}
            {art[path] && <img alt="" src={art[path]} />}
        </div>
    );
}

export default function StudentWorkspace({ children }) {
    const { user, logout } = useAuth();
    const { pathname } = useLocation();
    const path = studentPath(pathname);
    const [config, setConfig] = useState([]);
    const [notifications, setNotifications] = useState(null);
    const inbox = path === 'notifications';
    useEffect(() => {
        let active = true;
        api.get('/student/card-config').then(({ data }) => {
            if (active) setConfig(data.quickActions || []);
        }).catch(() => {});
        return () => { active = false; };
    }, [user.id, user._id]);
    useEffect(() => {
        let active = true;
        if (inbox) setNotifications(null);
        api.get('/student/notifications').then(({ data }) => {
            if (active) setNotifications(data.notifications || []);
        }).catch(() => {
            if (active) setNotifications([]);
        });
        return () => { active = false; };
    }, [inbox, user.id, user._id]);
    const unread = notifications?.filter(item => !item.isRead).length;
    const actions = {};
    for (const [id, link] of Object.entries(links)) {
        const card = config.find(item => item.id === id);
        if (card?.visible !== false) actions[id] = { link, _isNew: card?.isNew };
    }
    return (
        <PortalShell title={studentPages[path]?.[0]} view={sectionFor(path)} user={user}
            unread={unread} actions={actions} onLogout={() => logout()}>
            <NotificationContext.Provider value={{ notifications, setNotifications }}>
                <Suspense key={pathname} fallback={<StudentLoading />}>{children}</Suspense>
            </NotificationContext.Provider>
        </PortalShell>
    );
}
