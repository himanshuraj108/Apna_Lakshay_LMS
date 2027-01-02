import { CalendarDays, Check } from 'lucide-react';
import { StudentLoading } from './portal/StudentLoading';
import { Busy, StudentDialog, useStudentPrompt } from './portal/StudentDialog';
import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { IoAdd, IoTrash, IoTimeOutline, IoBookOutline } from 'react-icons/io5';
import api from '../utils/api';

const ExamCountdown = () => {
    const [loading, setLoading] = useState(true);
    const [exams, setExams] = useState([]);
    const { ask, notify } = useStudentPrompt();
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    const close = () => { setShowModal(false); setError(''); };
    const [showModal, setShowModal] = useState(false);
    const [formData, setFormData] = useState({ title: '', date: '', subject: 'General', color: '#3B82F6' });

    useEffect(() => {
        fetchExams();
    }, []);

    const fetchExams = async () => {
        try {
            const res = await api.get('/study/exams');
            if (res.data.success) {
                setExams(res.data.exams);
            }
        } catch (error) {
            notify('Could not load your exam countdowns.');
        } finally { setLoading(false); }
    };

    const handleCreateExam = async (e) => {
        e.preventDefault();
        if (saving || !formData.title.trim()) return;
        setSaving(true);
        setError('');
        try {
            const res = await api.post('/study/exams', formData);
            if (res.data.success) {
                setExams([...exams, res.data.exam].sort((a, b) => new Date(a.date) - new Date(b.date)));
                setShowModal(false);
                setFormData({ title: '', date: '', subject: 'General', color: '#3B82F6' });
            }
        } catch (error) {
            setError(error.response?.data?.message || 'Could not save this exam. Please try again.');
        } finally { setSaving(false); }
    };

    const handleDeleteExam = async (id) => {
        if (!await ask('Delete countdown?', 'Remove this exam from your study planner?', 'Delete countdown')) return;
        try {
            await api.delete(`/study/exams/${id}`);
            setExams(exams.filter(e => e._id !== id));
        } catch (error) {
            notify('Could not delete this exam.');
        }
    };

    const getDaysRemaining = (dateString) => {
        const examDate = new Date(dateString);
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        examDate.setHours(0, 0, 0, 0);
        const diffTime = examDate - today;
        return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    };

    return (
        <div className="ws-panel ws-pad">
            <div className="flex items-center justify-between mb-4">
                <h3 className="text-gray-900 font-bold flex items-center gap-2">
                    <IoTimeOutline className="text-slate-600" />
                    Exam Countdown
                </h3>
                <button
                    onClick={() => setShowModal(true)}
                    aria-label="Add exam" className="ws-btn ws-icon"
                >
                    <IoAdd size={18} />
                </button>
            </div>

            <div className="flex gap-4 overflow-x-auto pb-4 scrollbar-hide snap-x">
                {loading ? <StudentLoading inline variant="compact" message="Loading exams…" /> : exams.length > 0 ? (
                    exams.map(exam => {
                        const daysLeft = getDaysRemaining(exam.date);
                        return (
                            <motion.div
                                key={exam._id}
                                initial={{ opacity: 0, scale: 0.9 }}
                                animate={{ opacity: 1, scale: 1 }}
                                className="flex-none w-56 bg-white border border-gray-200 rounded-xl p-4 relative group snap-start shadow-sm hover:shadow-md transition-shadow"
                            >
                                {/* Color accent line */}
                                <div
                                    className="absolute top-0 left-0 bottom-0 w-1.5 rounded-l-xl"
                                    style={{ backgroundColor: exam.color }}
                                />

                                <button
                                    aria-label={'Delete countdown for ' + exam.title} onClick={() => handleDeleteExam(exam._id)}
                                    className="absolute top-2 right-2 text-gray-500 hover:text-red-400 p-2"
                                >
                                    <IoTrash size={16} />
                                </button>

                                <div className="ml-2">
                                    <div className="text-xs font-semibold uppercase tracking-wider text-gray-500 mb-1 flex items-center gap-1">
                                        <IoBookOutline /> {exam.subject}
                                    </div>
                                    <h4 className="font-bold text-lg text-gray-900 mb-3 truncate pr-4" title={exam.title}>{exam.title}</h4>

                                    <div className="bg-gray-50 rounded-lg p-2 border border-gray-200 flex items-center justify-between">
                                        <span className="text-xs text-gray-500 font-medium">Days Left:</span>
                                        <span className={`text-xl font-bold ${daysLeft <= 3 ? 'text-red-400 animate-pulse' : daysLeft <= 7 ? 'text-yellow-400' : 'text-green-400'}`}>
                                            {daysLeft < 0 ? 'Done' : daysLeft}
                                        </span>
                                    </div>

                                    <div className="mt-2 text-xs text-right text-gray-500">
                                        {new Date(exam.date).toLocaleDateString()}
                                    </div>
                                </div>
                            </motion.div>
                        );
                    })
                ) : (
                    <div className="w-full text-center py-6 border-2 border-dashed border-gray-300 rounded-xl bg-gray-50/50">
                        <button
                            onClick={() => setShowModal(true)}
                            className="ws-btn mx-auto mb-3"
                        >
                            <IoAdd size={14} /> Add your first exam
                        </button>
                        <p className="ws-muted text-sm">No upcoming exams.</p>
                    </div>
                )}
            </div>

            {showModal && <StudentDialog title="Add exam" icon={CalendarDays} onClose={close} busy={saving}
                footer={<>
                    <button className="sd-btn" disabled={saving} onClick={close}>Cancel</button>
                    <button className="sd-btn primary" form="new-exam" disabled={saving || !formData.title.trim()}>
                        {saving ? <Busy>Saving…</Busy> : 'Add countdown'}
                    </button>
                </>}>
                <form id="new-exam" className="sd-stack" onSubmit={handleCreateExam}>
                    <label className="sd-field">Exam title<input value={formData.title} placeholder="e.g. Maths final"
                        onChange={e => setFormData({ ...formData, title: e.target.value })} data-initial-focus required /></label>
                    <div className="sd-grid">
                        <label className="sd-field">Date<input type="date" required value={formData.date}
                            onChange={e => setFormData({ ...formData, date: e.target.value })} /></label>
                        <label className="sd-field">Subject<input value={formData.subject}
                            onChange={e => setFormData({ ...formData, subject: e.target.value })} /></label>
                    </div>
                    <div role="group" aria-label="Colour tag" className="sd-wrap">
                        {Object.entries({ Blue: '#3B82F6', Red: '#EF4444', Green: '#10B981', Amber: '#F59E0B', Purple: '#8B5CF6' })
                            .map(([name, color]) => <button key={color} type="button" aria-label={name}
                                className="w-10 h-10 rounded-full text-white grid place-items-center" style={{ backgroundColor: color }}
                                aria-pressed={formData.color === color} onClick={() => setFormData({ ...formData, color })}>
                                {formData.color === color && <Check />}
                            </button>)}
                    </div>
                    {error && <p className="sd-error" role="alert">{error}</p>}
                </form>
            </StudentDialog>}
        </div>
    );
};

export default ExamCountdown;
