import { useState } from 'react';
import { MessageCircle, Users } from 'lucide-react';
import { Busy, StudentDialog } from './portal/StudentDialog';

export default function GroupCreationModal({ onClose, onCreateGroup, students, mode }) {
    const [name, setName] = useState('');
    const [description, setDescription] = useState('');
    const [member, setMember] = useState('');
    const [busy, setBusy] = useState(false);
    const group = mode === 'group';
    const valid = group ? name.trim().length >= 3 : !!member;
    async function submit(event) {
        event.preventDefault();
        if (!valid || busy) return;
        setBusy(true);
        try { await onCreateGroup(group ? { name, description, members: [] } : member); }
        finally { setBusy(false); }
    }
    return <StudentDialog title={group ? 'Create study group' : 'New private chat'} icon={group ? Users : MessageCircle}
        description={group ? 'Invite classmates after creating your group.' : 'Your chat opens once the student accepts.'}
        onClose={onClose} busy={busy} footer={<>
            <button className="sd-btn" disabled={busy} onClick={onClose}>Cancel</button>
            <button form="new-conversation" className="sd-btn primary" disabled={!valid || busy}>
                {busy ? <Busy>{group ? 'Creating…' : 'Sending…'}</Busy> : group ? 'Create group' : 'Send invitation'}
            </button>
        </>}>
        <form id="new-conversation" className="sd-stack" onSubmit={submit}>
            {group ? <>
                <label className="sd-field">Group name
                    <input required minLength={3} maxLength={50} placeholder="e.g. Maths study group" data-initial-focus
                        value={name} onChange={e => setName(e.target.value)} disabled={busy} />
                    <small className="sd-sub">Use 3 to 50 characters.</small>
                </label>
                <label className="sd-field">Description (optional)
                    <textarea rows={3} placeholder="What will you study together?" disabled={busy}
                        value={description} onChange={e => setDescription(e.target.value)} />
                </label>
            </> : <label className="sd-field">Student
                <select required value={member} onChange={e => setMember(e.target.value)} disabled={busy || !students.length}>
                    <option value="">{students.length ? 'Select a student' : 'No students available'}</option>
                    {students.map(s => <option key={s._id} value={s._id}>
                        {s.name}{s.seatInfo && ' · Seat ' + s.seatInfo.number + ' · ' + s.seatInfo.shift}
                    </option>)}
                </select>
            </label>}
        </form>
    </StudentDialog>;
}
