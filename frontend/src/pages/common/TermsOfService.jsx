import PolicyPage from './PolicyPage';

const SECTIONS = [
    {
        num: '01',
        title: 'Acceptance of Terms',
        content: 'By accessing and using the Apna Lakshay Library Management System and facilities, you agree to comply with and be bound by these Terms of Service. Continued use of the facility constitutes acceptance of any updates to these terms.',
    },
    {
        num: '02',
        title: 'Facility Usage Rules',
        list: [
            { label: 'Silence', desc: 'Maintain strict silence in reading areas at all times.' },
            { label: 'Food & Drink', desc: 'No edibles allowed at desks; only sealed water bottles are permitted.' },
            { label: 'Cleanliness', desc: 'Keep your assigned seat and surroundings clean and damage-free.' },
            { label: 'Timings', desc: 'Adhere strictly to your assigned shift timings. Late entries may be denied.' },
        ],
    },
    {
        num: '03',
        title: 'Membership & Fees',
        content: 'Membership fees are non-refundable once paid. Fees must be paid on or before the due date to avoid penalties or suspension of facility access. Late payment may result in temporary deactivation of your seat and profile.',
    },
    {
        num: '04',
        title: 'Disciplinary Action',
        content: 'Violation of library rules may result in a formal warning, monetary fine, or permanent termination of membership without any refund, at the sole discretion of the administration. Repeated violations will lead to escalated action.',
    },
    {
        num: '05',
        title: 'Personal Integrity & Liability',
        content: 'You are fully responsible for your personal belongings. The management shall not be liable for any loss, theft, or damage to personal property within or around the library premises.',
    },
];

export default function TermsOfService() {
    return (
        <PolicyPage
            title="Terms of Service"
            sections={SECTIONS}
            introduction="These Terms of Service govern your use of the Apna Lakshya Library facilities and the associated digital management platform. Please read these terms carefully before using our services."
            closing="By continuing to use the facility, you acknowledge that you have read, understood, and agreed to these Terms of Service. For any queries, please contact apnalakshaylms@gmail.com."
            related={{ to: '/privacy', title: 'Privacy Policy' }}
        />
    );
}
