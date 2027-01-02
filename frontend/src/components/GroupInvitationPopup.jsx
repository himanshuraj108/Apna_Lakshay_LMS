import { useState } from 'react';
import { MailOpen } from 'lucide-react';
import { StudentDialog, Busy } from './portal/StudentDialog';

export default function GroupInvitationPopup({ invitation, onAccept, onReject, onClose }) {
    const [pending, setPending] = useState('');
    const { group, invitedBy, message } = invitation;
    const privateChat = group?.type === 'private';
    async function reply(choice) {
        if (pending) return;
        setPending(choice);
        try { await (choice === 'accept' ? onAccept : onReject)(invitation._id); }
        finally { setPending(''); }
    }
    return <StudentDialog icon={MailOpen} title={privateChat ? 'Private chat request' : 'Group invitation'}
        description={'From ' + invitedBy?.name} onClose={onClose} busy={!!pending} size="small"
        footer={<>
            <button className="sd-btn" disabled={!!pending} onClick={() => reply('decline')}>
                {pending === 'decline' ? <Busy>Declining…</Busy> : 'Decline'}
            </button>
            <button className="sd-btn primary" disabled={!!pending} onClick={() => reply('accept')}>
                {pending === 'accept' ? <Busy>Accepting…</Busy> : privateChat ? 'Accept chat' : 'Join group'}
            </button>
        </>}>
        {privateChat ? <p>{invitedBy?.name} wants to chat with you.</p> : <>
            <h3 className="sd-heading">{group?.name}</h3>
            {group?.description && <p>{group.description}</p>}
        </>}
        {message && <p className="sd-box">{message}</p>}
    </StudentDialog>;
}
