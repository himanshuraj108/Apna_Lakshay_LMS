import { Tabs, Panel, Empty, Badge, Query, Select, shortDate } from '../../components/portal/WorkspaceUI';
import { Pencil, Trash2, Plus, ListChecks } from 'lucide-react';
import { PageHeading } from '../../components/portal/StudentWorkspace';
import { StudentLoading } from '../../components/portal/StudentLoading';
import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useAuth } from '../../context/AuthContext';
import Modal from '../../components/ui/Modal';
import PomodoroTimer from '../../components/PomodoroTimer';
import StudyAnalytics from '../../components/StudyAnalytics';
import AchievementBadge from '../../components/AchievementBadge';
import CalendarView from '../../components/CalendarView';
import ExamCountdown from '../../components/ExamCountdown';
import api from '../../utils/api';
import { IoLockClosed } from 'react-icons/io5';

const StudyPlanner = () => {
    const { user } = useAuth();
    const [view, setView] = useState('tasks');
    const [filter, setFilter] = useState('all');
    const [query, setQuery] = useState('');
    const [tasks, setTasks] = useState([]);
    const [stats, setStats] = useState(null);
    const [exams, setExams] = useState([]);
    const [loading, setLoading] = useState(true);

    const [showModal, setShowModal] = useState(false);
    const [editMode, setEditMode] = useState(false);
    const [selectedTask, setSelectedTask] = useState(null);
    const [formData, setFormData] = useState({
        title: '', description: '', priority: 'medium',
        dueDate: '', estimatedTime: 30, notes: '', attachments: ''
    });

    useEffect(() => { fetchData(); }, []);

    const fetchData = async () => {
        setLoading(true);
        try {
            const [tasksRes, statsRes, examsRes] = await Promise.all([
                api.get('/study/tasks'),
                api.get('/study/stats'),
                api.get('/study/exams')
            ]);
            if (tasksRes.data.success) setTasks(tasksRes.data.tasks);
            if (statsRes.data.success) setStats(statsRes.data.stats);
            if (examsRes.data.success) setExams(examsRes.data.exams);
        } catch (error) {
            console.error('Fetch error:', error);
        } finally { setLoading(false); }
    };

    const handleTaskSubmit = async (e) => {
        e.preventDefault();
        try {
            if (editMode && selectedTask) {
                const res = await api.patch(`/study/tasks/${selectedTask._id}`, formData);
                if (res.data.success) setTasks(prev => prev.map(t => t._id === selectedTask._id ? res.data.task : t));
            } else {
                const res = await api.post('/study/tasks', formData);
                if (res.data.success) setTasks(prev => [res.data.task, ...prev]);
            }
            setShowModal(false);
            resetForm();
        } catch (error) { console.error('Task save error:', error); }
    };

    const toggleComplete = async (task) => {
        try {
            const newStatus = !task.completed;
            setTasks(prev => prev.map(t => t._id === task._id ? { ...t, completed: newStatus } : t));
            const res = await api.patch(`/study/tasks/${task._id}`, { completed: newStatus });
            if (res.data.success) {
                setTasks(prev => prev.map(t => t._id === task._id ? res.data.task : t));
                const statsRes = await api.get('/study/stats');
                if (statsRes.data.success) setStats(statsRes.data.stats);
            }
        } catch { fetchData(); }
    };

    const deleteTask = async (taskId) => {
        try {
            setTasks(prev => prev.filter(t => t._id !== taskId));
            await api.delete(`/study/tasks/${taskId}`);
        } catch { fetchData(); }
    };

    const resetForm = () => {
        setFormData({ title: '', description: '', priority: 'medium', dueDate: '', estimatedTime: 30, notes: '', attachments: '' });
        setEditMode(false);
        setSelectedTask(null);
    };

    const openEditModal = (task) => {
        setEditMode(true);
        setSelectedTask(task);
        setFormData({
            title: task.title, description: task.description, priority: task.priority,
            dueDate: task.dueDate ? task.dueDate.split('T')[0] : '',
            estimatedTime: task.estimatedTime
        });
        setShowModal(true);
    };

    const completedTasks = tasks.filter(t => t.completed).length;
    const pendingTasks = tasks.length - completedTasks;
    const xpPct = ((stats?.totalXP || 0) % 1000) / 10;
    if (loading && !stats && !tasks.length) return <StudentLoading />;
    if (user && !user.isActive) return (
        <div className="min-h-screen flex items-center justify-center" style={{ background: '#f8f8f9', fontFamily: "'DM Sans','Inter',sans-serif" }}>
            <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }}
                className="max-w-md w-full text-center p-8 rounded-2xl mx-4"
                style={{ background: '#FFFFFF', border: '1.5px solid #d9dae0', boxShadow: '0 4px 20px rgba(35,43,57,0.07)' }}>
                <div className="w-20 h-20 rounded-2xl flex items-center justify-center mx-auto mb-6"
                    style={{ background: 'rgba(239,68,68,0.06)', border: '1px solid rgba(239,68,68,0.2)' }}>
                    <IoLockClosed size={38} style={{ color: '#ef4444' }} />
                </div>
                <h1 className="text-2xl font-black mb-2" style={{ color: '#11131e' }}>Access Restricted</h1>
                <p className="mb-6" style={{ color: '#575b67' }}>Your library membership is currently inactive. Please renew to access premium study tools.</p>
                <div className="rounded-xl p-4 mb-6 text-sm" style={{ background: '#fff3e8', border: '1px solid #ffd1b9', color: '#92400E' }}>
                    Contact the admin or visit the library office to reactivate your account.
                </div>
                <Link to="/student">
                    <motion.button whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}
                        className="w-full py-3 rounded-xl font-semibold transition-all"
                        style={{ background: '#FFFFFF', border: '1.5px solid #d9dae0', color: '#232b39' }}>
                        Back to Dashboard
                    </motion.button>
                </Link>
            </motion.div>
        </div>
    );

    const visible = tasks.filter(task =>
        (filter === 'all' || !!task.completed === (filter === 'done')) &&
        [task.title, task.description].join(' ').toLowerCase().includes(query.trim().toLowerCase())
    );
    return (
        <div>
            <div className="al-page">
                <PageHeading>
                    <button className="ws-accent" onClick={() => { resetForm(); setShowModal(true); }}><Plus />New task</button>
                </PageHeading>
                <div className="ws-layout">
                    <div className="ws-stack">
                        <Tabs label="Planner views" value={view} onChange={setView} items={[['tasks', 'Tasks'], ['calendar', 'Calendar'], ['analytics', 'Analytics']]} />
                        {view === 'tasks' && <Panel>
                            <div className="ws-toolrow">
                                <Query placeholder="Find a task" value={query} onChange={setQuery} />
                                <Select label="Task status" value={filter} onChange={setFilter}>
                                    <option value="all">All tasks ({tasks.length})</option>
                                    <option value="pending">Pending ({pendingTasks})</option>
                                    <option value="done">Completed ({completedTasks})</option>
                                </Select>
                            </div>
                            <div className="ws-list">
                                {visible.map(task =>
                                    <div key={task._id} className="ws-task">
                                        <input type="checkbox" checked={!!task.completed} onChange={() => toggleComplete(task)} aria-label={task.title} />
                                        <div>
                                            <h3>{task.title}</h3>
                                            {task.description && <p className="ws-muted">{task.description}</p>}
                                            <div className="ws-actions ws-caption">
                                                <Badge tone={{ high: 'bad', medium: 'warn', low: 'info' }[task.priority]}><span className="capitalize">{task.priority || 'medium'}</span></Badge>
                                                {task.dueDate && <span>{shortDate(task.dueDate)}</span>}
                                                {!!task.estimatedTime && <span>{task.estimatedTime} min</span>}
                                            </div>
                                        </div>
                                        <div className="ws-actions">
                                            <button className="ws-btn ws-icon" aria-label={'Edit ' + task.title} onClick={() => openEditModal(task)}><Pencil /></button>
                                            <button className="ws-btn ws-icon" aria-label={'Delete ' + task.title} onClick={() => deleteTask(task._id)}><Trash2 /></button>
                                        </div>
                                    </div>)}
                                {!visible.length && <Empty icon={ListChecks} title={tasks.length ? 'No matching tasks' : 'Plan your first task'}>
                                    {tasks.length ? 'Change the search or status filter.' : 'Use New task to add a deadline and estimated study time.'}
                                </Empty>}
                            </div>
                        </Panel>}
                        {view === 'calendar' && <CalendarView tasks={tasks} exams={exams} />}
                        {view === 'analytics' && <>
                            <StudyAnalytics stats={stats} />
                            <Panel title="Achievements">
                                <div className="ws-pad grid gap-3 sm:grid-cols-3">
                                    <AchievementBadge achievement={{ icon: '🔥', title: 'Week Warrior', description: 'Study for 7 days in a row', progress: stats?.currentStreak || 0, total: 7 }} locked={(stats?.currentStreak || 0) < 7} />
                                    <AchievementBadge achievement={{ icon: '⚡', title: 'Focus Master', description: 'Complete 250 mins of Focus', progress: stats?.totalFocusTime || 0, total: 250 }} locked={(stats?.totalFocusTime || 0) < 250} />
                                    <AchievementBadge achievement={{ icon: '🚀', title: 'Level 5', description: 'Reach Level 5 to unlock', progress: stats?.level || 1, total: 5 }} locked={(stats?.level || 1) < 5} />
                                </div>
                            </Panel>
                        </>}
                    </div>
                    <aside className="ws-stack ws-planner-tools">
                        <Panel className="ws-pad">
                            <div className="ws-row"><h2 className="ws-title">Level {stats?.level || 1}</h2>
                                <Badge tone="warn">{stats?.currentStreak || 0} day streak</Badge></div>
                            <div className="ws-progress"><span style={{ width: xpPct + '%' }} /></div>
                            <div className="ws-row ws-caption"><span>{stats?.totalXP || 0} XP earned</span><span>{1000 - (stats?.totalXP || 0) % 1000} to next level</span></div>
                        </Panel>
                        <PomodoroTimer onSessionComplete={fetchData} />
                        <ExamCountdown />
                    </aside>
                </div>
            </div>

            <Modal isOpen={showModal} onClose={() => setShowModal(false)} title={editMode ? 'Edit task' : 'New task'}>
                <form onSubmit={handleTaskSubmit} className="space-y-4">
                    <div>
                        <label className="block text-sm font-semibold mb-1.5" style={{ color: '#575b67' }}>Title</label>
                        <input type="text" value={formData.title}
                            onChange={e => setFormData({ ...formData, title: e.target.value })}
                            className="w-full rounded-xl px-4 py-2.5 outline-none transition-all"
                            style={{ background: '#f8f8f9', border: '1.5px solid #d9dae0', color: '#11131e' }}
                            onFocus={e => { e.target.style.borderColor='#fb530e'; e.target.style.boxShadow='0 0 0 3px rgba(251,83,14,0.1)'; }}
                            onBlur={e => { e.target.style.borderColor='#d9dae0'; e.target.style.boxShadow='none'; }}
                            placeholder="What do you want to accomplish?" required />
                    </div>
                    <div>
                        <label className="block text-sm font-semibold mb-1.5" style={{ color: '#575b67' }}>Description</label>
                        <textarea value={formData.description}
                            onChange={e => setFormData({ ...formData, description: e.target.value })}
                            className="w-full rounded-xl px-4 py-2.5 outline-none h-24 resize-none transition-all"
                            style={{ background: '#f8f8f9', border: '1.5px solid #d9dae0', color: '#11131e' }}
                            onFocus={e => { e.target.style.borderColor='#fb530e'; e.target.style.boxShadow='0 0 0 3px rgba(251,83,14,0.1)'; }}
                            onBlur={e => { e.target.style.borderColor='#d9dae0'; e.target.style.boxShadow='none'; }}
                            placeholder="Add details..." />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <label className="block text-sm font-semibold mb-1.5" style={{ color: '#575b67' }}>Priority</label>
                            <select value={formData.priority}
                                onChange={e => setFormData({ ...formData, priority: e.target.value })}
                                className="w-full rounded-xl px-4 py-2.5 outline-none transition-all"
                                style={{ background: '#f8f8f9', border: '1.5px solid #d9dae0', color: '#11131e' }}>
                                <option value="low">Low Priority</option>
                                <option value="medium">Medium Priority</option>
                                <option value="high">High Priority</option>
                            </select>
                        </div>
                        <div>
                            <label className="block text-sm font-semibold mb-1.5" style={{ color: '#575b67' }}>Est. Minutes</label>
                            <input type="number" value={formData.estimatedTime}
                                onChange={e => setFormData({ ...formData, estimatedTime: parseInt(e.target.value) })}
                                className="w-full rounded-xl px-4 py-2.5 outline-none transition-all"
                                style={{ background: '#f8f8f9', border: '1.5px solid #d9dae0', color: '#11131e' }}
                                min="5" step="5" />
                        </div>
                    </div>
                    <div>
                        <label className="block text-sm font-semibold mb-1.5" style={{ color: '#575b67' }}>Due Date</label>
                        <input type="date" value={formData.dueDate}
                            onChange={e => setFormData({ ...formData, dueDate: e.target.value })}
                            className="w-full rounded-xl px-4 py-2.5 outline-none transition-all"
                            style={{ background: '#f8f8f9', border: '1.5px solid #d9dae0', color: '#11131e' }} />
                    </div>
                    <div className="flex gap-3 pt-2">
                        <motion.button type="submit" whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}
                            className="flex-1 py-2.5 rounded-xl text-white font-semibold transition-all"
                            style={{ background: '#e74607' }}>
                            {editMode ? 'Update task' : 'Create Task'}
                        </motion.button>
                        <motion.button type="button" whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}
                            onClick={() => setShowModal(false)}
                            className="flex-1 py-2.5 rounded-xl font-semibold transition-all"
                            style={{ background: '#FFFFFF', border: '1.5px solid #d9dae0', color: '#575b67' }}>
                            Cancel
                        </motion.button>
                    </div>
                </form>
            </Modal>
        </div>
    );
};

export default StudyPlanner;
