import { useState } from 'react';
import { Pencil, Users, UserMinus } from 'lucide-react';
import { BASE_URL } from '../utils/api';
import { Busy, StudentDialog, useStudentPrompt } from './portal/StudentDialog';

export default function GroupSettingsModal({ onClose, group, currentUserId, onRemoveMember, onInviteMember,
    onRenameGroup, onDeleteGroup, onLeaveGroup, onGetAvailableStudents, allStudents, sentInvitations }) {
    const [name, setName] = useState(null);
    const [invite, setInvite] = useState('');
    const [pending, setPending] = useState('');
    const { ask } = useStudentPrompt();
    const admin = group.creator?._id === currentUserId;
    const busy = !!pending;
    const invited = sentInvitations.includes(invite);
    async function run(key, action, done) {
        if (busy) return;
        setPending(key);
        try { if (await action() !== false) done?.(); }
        finally { setPending(''); }
    }
    async function removeGroup() {
        if (await ask('Delete group?', 'This permanently deletes the group and its messages for everyone.', 'Delete group')) {
            run('delete', onDeleteGroup);
        }
    }
    return <StudentDialog title="Group settings" icon={Users} onClose={onClose} busy={busy}
        footer={<button className="sd-btn danger" disabled={busy} onClick={admin ? removeGroup : () => run('leave', onLeaveGroup)}>
            {pending === 'delete' || pending === 'leave' ? <Busy>Updating…</Busy> : admin ? 'Delete group' : 'Leave group'}
        </button>}>
        {admin && name !== null ? <form className="sd-stack" onSubmit={e => {
            e.preventDefault();
            if (name.trim().length >= 3) run('rename', () => onRenameGroup(name.trim()), () => setName(null));
        }}>
            <label className="sd-field">Group name
                <input autoFocus value={name} onChange={e => setName(e.target.value)} required minLength={3} disabled={busy} />
            </label>
            <div className="sd-wrap">
                <button className="sd-btn primary" disabled={busy || name.trim().length < 3}>{pending === 'rename' ? 'Saving…' : 'Save'}</button>
                <button type="button" className="sd-btn" disabled={busy} onClick={() => setName(null)}>Cancel</button>
            </div>
        </form> : <div className="sd-row">
            <div><h3 className="sd-heading">{group.name}</h3><p className="sd-sub">{group.description}</p></div>
            {admin && <button className="sd-btn" disabled={busy} onClick={() => setName(group.name)}><Pencil />Rename</button>}
        </div>}
        {admin && <div className="sd-stack sd-box">
            <label className="sd-field">Invite a student
                <select value={invite} onChange={e => setInvite(e.target.value)} disabled={busy}>
                    <option value="">Select a student</option>
                    {onGetAvailableStudents().map(s => <option key={s._id} value={s._id}>
                        {s.name}{s.seatInfo && ' · Seat ' + s.seatInfo.number}
                    </option>)}
                </select>
            </label>
            <button className="sd-btn primary" disabled={busy || !invite || invited}
                onClick={() => run('invite', () => onInviteMember(invite), () => setInvite(''))}>
                {pending === 'invite' ? <Busy>Sending…</Busy> : invited ? 'Invited' : 'Send invitation'}
            </button>
        </div>}
        <div><h3 className="sd-heading">Members ({group.participants?.length || 0})</h3>
            {group.participants?.map(member => {
                const seat = allStudents.find(s => s._id === member._id)?.seatInfo;
                const owner = member._id === group.creator?._id;
                return <div className="sd-line" key={member._id}>
                    <div className="flex items-center gap-3">
                        {member.profileImage && <img className="w-9 h-9 rounded-full object-cover" alt=""
                            src={member.profileImage.startsWith('http') ? member.profileImage : BASE_URL + member.profileImage} />}
                        <div><b>{member.name}</b>{owner && ' · Admin'}{seat && <small>Seat {seat.number} · {seat.shift}</small>}</div>
                    </div>
                    {admin && !owner && <button className="sd-btn" disabled={busy} aria-label={'Remove ' + member.name} onClick={async () => {
                        if (await ask('Remove member?', 'Remove ' + member.name + ' from this group?', 'Remove')) {
                            run(member._id, () => onRemoveMember(member._id));
                        }
                    }}>{pending === member._id ? <Busy>Removing…</Busy> : <UserMinus />}</button>}
                </div>;
            })}
        </div>
    </StudentDialog>;
}
