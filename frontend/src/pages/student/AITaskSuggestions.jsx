import { Panel, Empty, Badge } from '../../components/portal/WorkspaceUI';
import { RefreshCw, Lightbulb } from 'lucide-react';
import { PageHeading } from '../../components/portal/StudentWorkspace';
import { StudentLoading } from '../../components/portal/StudentLoading';
import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../../utils/api';

const AITaskSuggestions = () => {
    const [suggestions, setSuggestions] = useState([]);
    const [motivationTip, setMotivationTip] = useState('');
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [addedTasks, setAddedTasks] = useState({});
    const [addingTask, setAddingTask] = useState({});

    const fetchSuggestions = async () => {
        setLoading(true);
        setError('');
        try {
            const res = await api.post('/student/ai/suggest-tasks', { pendingTasks: [], currentStreak: 0 });
            setSuggestions(res.data.suggestions || []);
            setMotivationTip(res.data.motivationTip || '');
        } catch (e) {
            setError(e.response?.data?.message || 'Failed to load suggestions. Try again.');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => { fetchSuggestions(); }, []);

    const handleAddTask = async (suggestion, idx) => {
        if (addedTasks[idx]) return;
        setAddingTask(a => ({ ...a, [idx]: true }));
        try {
            await api.post('/student/study/tasks', {
                title: suggestion.title,
                subject: suggestion.subject,
                priority: suggestion.priority,
                estimatedMinutes: suggestion.estimatedMinutes,
                note: `AI suggested task`,
            });
            setAddedTasks(a => ({ ...a, [idx]: true }));
        } catch {
            setAddedTasks(a => ({ ...a, [idx]: true }));
        } finally {
            setAddingTask(a => ({ ...a, [idx]: false }));
        }
    };

    return (
        <div className="al-page al-reading">
            <PageHeading>
                <Link className="ws-btn" to="/student/planner">Open planner</Link>
                <button className="ws-primary" onClick={fetchSuggestions} disabled={loading}><RefreshCw />Refresh</button>
            </PageHeading>
            {loading ? <StudentLoading inline /> : error ? <Panel><Empty title="Suggestions unavailable">{error}</Empty></Panel> :
                <div className="ws-stack">
                    {motivationTip && <div className="ws-pair ws-advice"><Lightbulb />{motivationTip}</div>}
                    <Panel title="Suggested tasks" actions={<Badge>{Object.values(addedTasks).filter(Boolean).length} added</Badge>}>
                        {!suggestions.length && <Empty title="No suggestions yet">Refresh to check for new tasks.</Empty>}
                        <div className="ws-list">
                            {suggestions.map((s, i) =>
                                <div className="ws-row ws-pad" key={i}>
                                    <div className="flex-1 min-w-[180px]">
                                        <div className="ws-actions ws-caption">
                                            <Badge tone={s.priority === 'high' ? 'bad' : 'info'}>{s.priority} priority</Badge>
                                            {s.subject} · {s.estimatedMinutes} min
                                        </div>
                                        <h3 className="ws-title my-2">{s.title}</h3><p className="ws-muted">{s.reason}</p>
                                    </div>
                                    <button className="ws-btn" onClick={() => handleAddTask(s, i)} disabled={addedTasks[i] || addingTask[i]}>
                                        {addedTasks[i] ? 'Added' : addingTask[i] ? 'Adding…' : 'Add task'}
                                    </button>
                                </div>)}
                        </div>
                    </Panel>
                </div>}
        </div>
    );
    };

    export default AITaskSuggestions;
