import { Empty, Panel, Tabs, Query, Results } from '../../components/portal/WorkspaceUI';
import { CheckCheck } from 'lucide-react';
import { PageHeading, NotificationContext } from '../../components/portal/StudentWorkspace';
import { StudentLoading } from '../../components/portal/StudentLoading';
import { useState, useContext } from 'react';
import api from '../../utils/api';
import { IoCash, IoMegaphoneOutline, IoGridOutline, IoDocumentTextOutline, IoCalendarOutline, IoChatbubbleOutline } from 'react-icons/io5';

const typeConfig = {
    fee:          { bg: 'bg-green-50',  border: 'border-green-200',  text: 'text-green-700',  icon: <IoCash />, label: 'Payment'    },
    seat:         { bg: 'bg-orange-50',   border: 'border-orange-200',   text: 'text-orange-700',   icon: <IoGridOutline />, label: 'Seat'       },
    request:      { bg: 'bg-red-50',    border: 'border-red-200',    text: 'text-red-700',    icon: <IoDocumentTextOutline />, label: 'Request'    },
    announcement: { bg: 'bg-amber-50',  border: 'border-amber-200',  text: 'text-amber-700',  icon: <IoMegaphoneOutline />, label: 'Notice'     },
    attendance:   { bg: 'bg-cyan-50',   border: 'border-cyan-200',   text: 'text-cyan-700',   icon: <IoCalendarOutline />, label: 'Attendance' },
    general:      { bg: 'bg-orange-50',   border: 'border-orange-100',   text: 'text-orange-600',   icon: <IoChatbubbleOutline />, label: 'General'    },
};

const Notifications = () => {
    const { notifications: items, setNotifications } = useContext(NotificationContext);
    const loading = items === null;
    const notifications = items || [];
    const [filter, setFilter] = useState('all');
    const [q, setQ] = useState('');

    const markAsRead = async (id) => {
        try {
            await api.put(`/student/notifications/${id}/read`);
            setNotifications(previous => (previous || []).map(n => n._id === id ? { ...n, isRead: true } : n));
        } catch (error) {
            console.error('Error marking as read:', error);
        }
    };

    const markAllAsRead = async () => {
        try {
            const unreadIds = notifications.filter(n => !n.isRead).map(n => n._id);
            await Promise.all(unreadIds.map(id => api.put(`/student/notifications/${id}/read`)));
            setNotifications(previous => (previous || []).map(n => ({ ...n, isRead: true })));
        } catch (error) {
            console.error('Error marking all as read:', error);
        }
    };

    const filtered = filter === 'unread' ? notifications.filter(n => !n.isRead)
        : filter === 'read' ? notifications.filter(n => n.isRead)
            : notifications;
    const unreadCount = notifications.filter(n => !n.isRead).length;
    const matches = filtered.filter(n => [n.title, n.message, typeConfig[n.type]?.label].join(' ').toLowerCase().includes(q.trim().toLowerCase()));
    return (
        <div className="al-page al-reading">
            <PageHeading>
                {unreadCount > 0 && <button onClick={markAllAsRead} className="ws-primary"><CheckCheck />Mark All Read</button>}
            </PageHeading>
            <Panel>
                <div className="ws-toolrow">
                    <Tabs label="Notification status" value={filter} onChange={setFilter}
                        items={[[ 'all', 'All', notifications.length ], ['unread', 'Unread', unreadCount], ['read', 'Read']]} />
                    <Query value={q} onChange={setQ} placeholder="Search notifications" />
                </div>
                {loading ? <StudentLoading inline /> : !matches.length ?
                    <Empty title={q ? 'No results' : 'You’re up to date'}>{q ? 'Try a different title or keyword.' : 'There are no notifications in this view.'}</Empty> :
                    <Results rows={matches} key={q + filter}>{rows => <div className="ws-list">
                        {rows.map(n => {
                            const cfg = typeConfig[n.type] || typeConfig.general;
                            return <button key={n._id} onClick={() => !n.isRead && markAsRead(n._id)} className={'ws-inbox' + (n.isRead ? '' : ' unread')}>
                                <span className="ws-symbol">{cfg.icon}</span>
                                <span>
                                    <span className="ws-row ws-caption">{cfg.label}
                                        <time>{new Date(n.createdAt).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</time>
                                    </span>
                                    <strong>{n.title}</strong>
                                    <span className="ws-muted">{n.message}</span>
                                </span>
                                {!n.isRead && <i aria-label="Unread" />}
                            </button>;
                        })}
                    </div>}</Results>}
            </Panel>
        </div>
    );
};

export default Notifications;
