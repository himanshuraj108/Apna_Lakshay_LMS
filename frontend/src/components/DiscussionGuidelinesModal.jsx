import { MessagesSquare } from 'lucide-react';
import { StudentDialog } from './portal/StudentDialog';

export default function DiscussionGuidelinesModal({ isOpen, onClose }) {
    if (!isOpen) return null;
    return <StudentDialog title="Study discussion guidelines" icon={MessagesSquare}
        footer={<button className="sd-btn primary" onClick={onClose}>I understand and agree</button>}>
        <ol className="sd-stack list-decimal pl-5">
            <li><b>Be respectful.</b> Harassment, hate speech and bullying are prohibited.</li>
            <li><b>Stay on topic.</b> Keep conversations focused on coursework and study questions.</li>
            <li><b>Keep spam out.</b> Avoid promotions and repeated messages.</li>
            <li><b>Protect privacy.</b> Keep phone numbers, addresses and other personal details out of the chat.</li>
        </ol>
        <p className="sd-box">Admins monitor these discussions. Breaking the rules may lead to a chat suspension.</p>
    </StudentDialog>;
}
