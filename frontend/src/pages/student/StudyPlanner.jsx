import { Busy, StudentDialog, useStudentPrompt } from '../../components/portal/StudentDialog';
import { Tabs, Panel, Empty, Badge, Query, Select, shortDate } from '../../components/portal/WorkspaceUI';
import { Pencil, Trash2, Plus, ListChecks } from 'lucide-react';
import { PageHeading } from '../../components/portal/StudentWorkspace';
import { StudentLoading } from '../../components/portal/StudentLoading';
import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useAuth } from '../../context/AuthContext';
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

    const { ask, notify } = useStudentPrompt();
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    const close = () => { setShowModal(false); setError(''); };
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
        if (saving || !formData.title.trim()) return;
        setSaving(true);
        setError('');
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
        } catch (err) { setError(err.response?.data?.message || 'Could not save this task. Please try again.'); }
        finally { setSaving(false); }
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
        } catch { notify('Could not update your planner.'); fetchData(); }
    };

    const deleteTask = async (taskId) => {
        if (!await ask('Delete task?', 'This task will be removed from your planner.', 'Delete task')) return;
        try {
            setTasks(prev => prev.filter(t => t._id !== taskId));
            await api.delete(`/study/tasks/${taskId}`);
        } catch { notify('Could not update your planner.'); fetchData(); }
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

            {showModal && <StudentDialog title={editMode ? 'Edit task' : 'New task'} icon={ListChecks} busy={saving} onClose={close}
                footer={<>
                    <button className="sd-btn" onClick={close} disabled={saving}>Cancel</button>
                    <button form="planner-task" className="sd-btn primary" disabled={saving || !formData.title.trim()}>
                        {saving ? <Busy>Saving…</Busy> : editMode ? 'Update task' : 'Create task'}
                    </button>
                </>}>
                <form id="planner-task" className="sd-stack" onSubmit={handleTaskSubmit}>
                    <label className="sd-field">Title<input required value={formData.title} data-initial-focus
                        placeholder="What do you want to accomplish?" onChange={e => setFormData({ ...formData, title: e.target.value })} /></label>
                    <label className="sd-field">Description (optional)
                        <textarea rows={3} placeholder="Add details…" value={formData.description || ''}
                            onChange={e => setFormData({ ...formData, description: e.target.value })} />
                    </label>
                    <div className="sd-grid">
                        <label className="sd-field">Priority<select value={formData.priority}
                            onChange={e => setFormData({ ...formData, priority: e.target.value })}>
                            <option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option>
                        </select></label>
                        <label className="sd-field">Estimated minutes<input type="number" min="5" step="5"
                            value={formData.estimatedTime ?? ''} onChange={e => setFormData({ ...formData, estimatedTime: e.target.value ? Number(e.target.value) : null })} /></label>
                    </div>
                    <label className="sd-field">Due date<input type="date" value={formData.dueDate}
                        onChange={e => setFormData({ ...formData, dueDate: e.target.value })} /></label>
                    {error && <p role="alert" className="sd-error">{error}</p>}
                </form>
            </StudentDialog>}
        </div>
    );
};

export default StudyPlanner;
