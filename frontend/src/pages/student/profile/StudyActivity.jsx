import { useEffect, useState } from 'react';
import { Award, Clock3, Flame, Medal } from 'lucide-react';
import { StudentLoading } from '../../../components/portal/StudentLoading';
import { Empty, shortDate } from '../../../components/portal/WorkspaceUI';
import api from '../../../utils/api';
import { activityDays } from './profileData';

const titles = {
    streak_5: '5-day streak explorer', streak_10: '10-day streak warrior',
    streak_15: '15-day streak master', streak_30: '30-day streak legend',
};

export default function StudyActivity() {
    const [stats, setStats] = useState(null);
    const [error, setError] = useState(false);
    const [attempt, setAttempt] = useState(0);
    useEffect(() => {
        let active = true;
        api.get('/student/engagement/streak-stats').then(({ data }) => {
            if (!data.stats) throw new Error('No stats');
            if (active) setStats(data.stats);
        }).catch(() => { if (active) setError(true); });
        return () => { active = false; };
    }, [attempt]);

    if (error) return <Empty title="Activity unavailable">
        <button className="ws-btn" onClick={() => { setError(false); setAttempt(a => a + 1); }}>Try again</button>
    </Empty>;
    if (!stats) return <StudentLoading inline variant="compact" message="Loading activity…" />;

    const minutes = stats.totalFocusTime || 0;
    const xp = stats.totalXP || 0;
    const days = activityDays(stats.activityLog);
    return (
        <div className="pf-activity">
            <div className="ws-row">
                <h2>Level {stats.level || 1}</h2>
                <span>{xp.toLocaleString('en-IN')} XP</span>
            </div>
            <progress max="1000" value={xp % 1000} aria-label="Progress to next level" />
            <p className="ws-muted">{1000 - xp % 1000} XP to your next level</p>
            <dl className="pf-metrics">
                {[
                    [Flame, 'Current streak', stats.currentStreak || 0, 'days'],
                    [Medal, 'Best streak', stats.longestStreak || 0, 'days'],
                    [Clock3, 'Focus time', Math.floor(minutes / 60) + 'h', minutes % 60 + 'm'],
                ].map(([Icon, label, value, unit]) => (
                    <div key={label}><dt><Icon />{label}</dt><dd>{value} <small>{unit}</small></dd></div>
                ))}
            </dl>
            <div className="ws-row">
                <h3>Last 30 days</h3>
                <span className="ws-muted">{days.filter(d => d.count > 0).length} active days</span>
            </div>
            <ol className="pf-days">
                {days.map(({ date, count }) => {
                    const text = shortDate(date) + ' · ' + count + (count === 1 ? ' activity' : ' activities');
                    return <li key={date} title={text} data-count={count >= 6 ? 3 : count >= 3 ? 2 : count > 0 ? 1 : 0}>
                        <span className="sr-only">{text}</span>
                    </li>;
                })}
            </ol>
            <div className="ws-row ws-caption">
                <span>{shortDate(days[0].date)}</span><span>More activity appears darker</span><span>Today</span>
            </div>
            <h3 className="mt-6">Achievements</h3>
            {stats.achievements?.length ? stats.achievements.map(item => (
                <div className="pf-earned" key={item.id}>
                    <Award /><strong>{titles[item.id] || item.id}</strong>
                    {item.unlockedAt && <span className="ws-caption">{shortDate(item.unlockedAt)}</span>}
                </div>
            )) : <p className="ws-muted mt-2">Keep a five-day streak to earn your first badge.</p>}
        </div>
    );
}
