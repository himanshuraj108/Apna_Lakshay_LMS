import { PageHeading, NotificationContext } from '../../components/portal/StudentWorkspace';
import { StudentLoading } from '../../components/portal/StudentLoading';
import { useState, useContext } from 'react';
import { motion } from 'framer-motion';
import api from '../../utils/api';
import {
    IoNotificationsOutline, IoCash, IoMegaphoneOutline, IoCheckmarkDoneOutline, IoGridOutline,
    IoDocumentTextOutline, IoCalendarOutline, IoChatbubbleOutline,
} from 'react-icons/io5';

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

    return (
        <div>
            <div className="al-page al-reading">

                {/* Header */}
                <PageHeading>
                    {unreadCount > 0 && (
                        <motion.button whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }} onClick={markAllAsRead}
                            className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition-all shadow-sm"
                            style={{ background: '#FFFFFF', border: '1.5px solid #d9dae0', color: '#232b39' }}>
                            <IoCheckmarkDoneOutline size={16} /> Mark All Read
                        </motion.button>
                    )}
                </PageHeading>

                {/* Filter Tabs */}
                <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}
                    className="flex gap-2 mb-8 p-1 rounded-2xl w-fit"
                    style={{ background: '#f1f2f5', border: '1.5px solid #d9dae0' }}>
                    {[
                        { key: 'all', label: 'All', count: notifications.length },
                        { key: 'unread', label: 'Unread', count: unreadCount },
                        { key: 'read', label: 'Read', count: notifications.length - unreadCount }
                    ].map(({ key, label, count }) => (
                        <button key={key} onClick={() => setFilter(key)}
                            className="px-4 py-2 rounded-xl text-sm font-semibold transition-all"
                            style={filter === key
                                ? { background: '#FFFFFF', color: '#c43c06', border: '1.5px solid #ffd1b9', boxShadow: '0 2px 8px rgba(251,83,14,0.10)' }
                                : { background: 'transparent', color: '#575b67', border: '1.5px solid transparent' }}>
                            {label} <span className="opacity-60 ml-1">({count})</span>
                        </button>
                    ))}
                </motion.div>

                {/* List */}
                {loading ? <StudentLoading inline /> : filtered.length === 0 ? (
                    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}
                        className="text-center py-20 rounded-2xl"
                        style={{ background: '#FFFFFF', border: '1.5px solid #d9dae0', boxShadow: '0 4px 20px rgba(35,43,57,0.07)' }}>
                        <IoNotificationsOutline size={56} className="mx-auto mb-4" style={{ color: '#ffd1b9' }} />
                        <p className="font-medium" style={{ color: '#575b67' }}>No notifications here</p>
                    </motion.div>
                ) : (
                    <div className="space-y-3">
                        {filtered.map((n, idx) => {
                            const cfg = typeConfig[n.type] || typeConfig.general;
                            return (
                                <motion.div key={n._id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: idx * 0.04 }}
                                    onClick={() => !n.isRead && markAsRead(n._id)}
                                    className="relative rounded-2xl overflow-hidden cursor-pointer transition-all duration-300"
                                    style={!n.isRead
                                        ? { background: '#FFFFFF', border: '1.5px solid #ffd1b9', boxShadow: '0 4px 20px rgba(35,43,57,0.07)' }
                                        : { background: '#FFFFFF', border: '1.5px solid #d9dae0', boxShadow: '0 2px 8px rgba(35,43,57,0.04)' }}>
                                    {/* Unread bar */}
                                    {!n.isRead && <div className="absolute left-0 top-0 bottom-0 w-1" style={{ background: 'linear-gradient(to bottom, #fb530e, #c43c06)' }} />}

                                    <div className="p-5 flex gap-4">
                                        {/* Icon */}
                                        <div className={`shrink-0 w-12 h-12 rounded-2xl flex items-center justify-center text-xl ${cfg.bg} border ${cfg.border}`}>
                                            {cfg.icon}
                                        </div>
                                        {/* Content */}
                                        <div className="flex-1 min-w-0">
                                            <div className="flex items-start justify-between gap-4 mb-1">
                                                <div className="flex items-center gap-2 flex-wrap">
                                                    <span className={`text-[10px] font-bold uppercase tracking-widest px-2 py-0.5 rounded-full ${cfg.bg} ${cfg.text} border ${cfg.border}`}>
                                                        {cfg.label}
                                                    </span>
                                                    {!n.isRead && (
                                                        <span className="text-[10px] font-bold uppercase tracking-widest px-2 py-0.5 rounded-full animate-pulse"
                                                            style={{ background: '#FFF7ED', color: '#c43c06', border: '1.5px solid #ffd1b9' }}>
                                                            NEW
                                                        </span>
                                                    )}
                                                </div>
                                                <span className="text-xs whitespace-nowrap shrink-0" style={{ color: '#575b67' }}>
                                                    {new Date(n.createdAt).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}
                                                </span>
                                            </div>
                                            <h3 className="font-bold leading-tight mb-1.5" style={{ color: !n.isRead ? '#11131e' : '#4B3A2A' }}>{n.title}</h3>
                                            <p className="text-sm leading-relaxed" style={{ color: '#575b67' }}>{n.message}</p>
                                        </div>
                                    </div>
                                </motion.div>
                            );
                        })}
                    </div>
                )}
            </div>
        </div>
    );
};

export default Notifications;
