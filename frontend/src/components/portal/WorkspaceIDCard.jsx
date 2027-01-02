import { useEffect, useState } from 'react';
import IDCard from '../dashboard/IDCard';
import api from '../../utils/api';
import { studentForIDCard } from './studentIdentity';

// Fetch the same seat and membership data as Overview only while the ID is open.
export default function WorkspaceIDCard({ user, onClose }) {
    const [student, setStudent] = useState(null);
    const [failed, setFailed] = useState(false);
    const [attempt, setAttempt] = useState(0);

    useEffect(() => {
        const controller = new AbortController();
        api.get('/student/dashboard', { signal: controller.signal }).then(({ data }) => {
            if (!data?.data) throw new Error('Missing student details');
            if (!controller.signal.aborted) setStudent(studentForIDCard(user, data.data));
        }).catch(() => {
            if (!controller.signal.aborted) setFailed(true);
        });
        return () => controller.abort();
    }, [user, attempt]);

    if (student) return <IDCard student={student} onClose={onClose} />;
    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
            <div className="rounded-xl bg-white p-6 text-center text-slate-900">
                <p role="status">{failed ? 'Could not load your student ID.' : 'Loading student ID…'}</p>
                <div className="mt-4 flex justify-center gap-4">
                    {failed && <button onClick={() => { setFailed(false); setAttempt(n => n + 1); }}>Try again</button>}
                    <button onClick={onClose}>Close</button>
                </div>
            </div>
        </div>
    );
}
