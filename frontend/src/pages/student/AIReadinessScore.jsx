import { Badge, Panel, Empty } from '../../components/portal/WorkspaceUI';
import { RefreshCw } from 'lucide-react';
import { PageHeading } from '../../components/portal/StudentWorkspace';
import { StudentLoading } from '../../components/portal/StudentLoading';
import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../../utils/api';

const AIReadinessScore = () => {
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    const fetchScore = async () => {
        setLoading(true); setError('');
        try {
            const res = await api.get('/student/ai/readiness-score');
            setData(res.data);
        } catch (e) {
            setError(e.response?.data?.message || 'Failed to load readiness score.');
        } finally { setLoading(false); }
    };

    useEffect(() => { fetchScore(); }, []);
    return (
        <div className="al-page al-reading">
            <PageHeading><button onClick={fetchScore} disabled={loading}><RefreshCw />Refresh</button></PageHeading>
            {loading ? <StudentLoading inline /> : error || !data ?
                <Panel><Empty title="Score unavailable">{error}</Empty></Panel> :
                <div className="ws-layout ws-seat-layout">
                    <Panel className="ws-pad">
                        <h2 className="ws-title">Readiness score</h2>
                        <div className="ws-score" style={{ '--score': data.score + '%' }}><strong>{data.score}<small> / 100</small></strong></div>
                        <div className="ws-actions justify-center">
                            <Badge tone="info">{data.level}</Badge>
                            {data.examTarget && data.examTarget !== 'generic' && <b>{data.examTarget.replaceAll('_', ' ').toUpperCase()}</b>}
                        </div>
                        <p className="ws-muted mt-4">{data.insight}</p>
                    </Panel>
                    <div className="ws-stack">
                        <Panel title="Score breakdown">
                            {!data.breakdown?.length && <Empty title="No breakdown yet" />}
                            <div className="ws-list">
                                {data.breakdown?.map(item =>
                                    <div key={item.label} className="ws-pad">
                                        <div className="ws-row"><b>{item.label}</b><span>{item.score} / {item.max}</span></div>
                                        <div className="ws-progress"><span style={{ width: (item.max ? Math.min(100, item.score / item.max * 100) : 0) + '%' }} /></div>
                                        <p className="ws-muted">{item.detail}</p>
                                    </div>)}
                            </div>
                        </Panel>
                        <div className="ws-actions">
                            <Link className="ws-btn ws-primary" to="/student/mock-test">Take mock test</Link>
                            <Link className="ws-btn" to="/student/planner">Study planner</Link>
                            <Link className="ws-btn" to="/student/doubt">Doubt board</Link>
                            <Link className="ws-btn" to="/student/attendance">Attendance</Link>
                        </div>
                    </div>
                </div>}
        </div>
    );
    };

    export default AIReadinessScore;
