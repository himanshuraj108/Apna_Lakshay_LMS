import { createContext, lazy, Suspense, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import api from '../../utils/api';
import PortalShell from './PortalShell';
import { StudentLoading, StudentIDLoading } from './StudentLoading';
import { studentPages, studentPath, sectionFor } from './studentPages';
import MembershipStatus from '../student/MembershipStatus';
import { studentStatus } from './studentStatus';
import './workspace.css';

export const NotificationContext = createContext(null);

const WorkspaceIDCard = lazy(() => import('./WorkspaceIDCard'));

const links = {
    planner: '/student/planner', 'ask-ai': '/student/doubt', discussion: '/student/chat',
    'my-report': '/student/report',
};

export function PageHeading({ children }) {
    const path = studentPath(useLocation().pathname);
    const [title, description] = studentPages[path];
    const learning = sectionFor(path) === 'learning';
    return (
        <header className="ws-heading">
            <div>
                <Link to={learning ? '/student?view=learning' : '/student'} className="ws-back">
                    {learning ? 'Learning hub' : 'Overview'} <ChevronRight />
                </Link>
                <h1>{title}</h1>
                <p>{description}</p>
            </div>
            {children && <div className="ws-actions">{children}</div>}
        </header>
    );
}

export default function StudentWorkspace({ children }) {
    const { user, logout } = useAuth();
    const { pathname, search, hash } = useLocation();
    const navigate = useNavigate();
    const [showIDCard, setShowIDCard] = useState(false);
    const path = studentPath(pathname);
    const [config, setConfig] = useState(null);
    const [notifications, setNotifications] = useState(null);
    const inbox = path === 'notifications';
    useEffect(() => {
        let active = true;
        api.get('/student/card-config').then(({ data }) => {
            if (active) setConfig(data.quickActions || []);
        }).catch(() => { if (active) setConfig([]); });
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
        const card = config?.find(item => item.id === id);
        if (card?.visible !== false) actions[id] = { link, _isNew: card?.isNew };
    }
    const idCard = config?.find(item => item.id === 'id-card');
    if (user.isActive && idCard?.visible !== false) {
        actions['id-card'] = { action: () => setShowIDCard(true), _isNew: idCard?.isNew };
    }
    // Old bookmarks used the profile anchor for the ID action.
    const bookmarked = path === 'profile' && hash === '#id-card';
    const closeIDCard = () => {
        setShowIDCard(false);
        if (bookmarked) navigate({ pathname, search }, { replace: true });
    };
    // Keep restricted pages from starting chat connections or requesting study data.
    if (user.role === 'student' && user.isActive === false &&
        ['seat', 'attendance', 'chat', 'planner', 'doubt'].includes(path)) {
        return <MembershipStatus status={studentStatus(user)} back />;
    }
    return (
        <>
            <PortalShell title={studentPages[path]?.[0]} view={sectionFor(path)} user={user}
                unread={unread} actions={actions} onLogout={() => logout()}>
                <NotificationContext.Provider value={{ notifications, setNotifications }}>
                    <Suspense key={pathname} fallback={<StudentLoading />}>{children}</Suspense>
                </NotificationContext.Provider>
            </PortalShell>
            {config && actions['id-card'] && (showIDCard || bookmarked) && (
                <Suspense fallback={<StudentIDLoading onClose={closeIDCard} />}>
                    <WorkspaceIDCard key={user.id || user._id} user={user} onClose={closeIDCard} />
                </Suspense>
            )}
        </>
    );
}
