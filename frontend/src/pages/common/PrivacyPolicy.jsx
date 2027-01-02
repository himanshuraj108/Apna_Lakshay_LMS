import PolicyPage from './PolicyPage';

const SECTIONS = [
    {
        num: '01',
        title: 'Information We Collect',
        list: [
            'Personal identification — Name, Email, Student ID',
            'Attendance records and entry / exit timestamps',
            'Payment history and transaction details',
            'Seat preferences and booking history',
        ],
    },
    {
        num: '02',
        title: 'How We Use Your Data',
        content: 'Your data is used strictly for operational and academic purposes:',
        list: [
            'Managing access and security within the facility',
            'Processing fee payments and generating receipts',
            'Communicating important updates and reminders',
            'Improving facility management and resource allocation',
        ],
    },
    {
        num: '03',
        title: 'Data Security',
        content:
            'We implement industry-standard security measures to protect your personal information. Your data is encrypted and stored securely. We do not sell or share your personal data with third parties under any circumstances.',
    },
    {
        num: '04',
        title: 'Contact Us',
        content:
            'If you have any questions about this privacy policy, please contact the administration via the Help & Support section in your student dashboard or email us at apnalakshaylms@gmail.com.',
    },
];

export default function PrivacyPolicy() {
    return (
        <PolicyPage
            title="Privacy Policy"
            sections={SECTIONS}
            introduction="At Apna Lakshya Library, we are committed to protecting the privacy and security of our students and members. This policy explains what data we collect, why we collect it, and how we keep it safe."
            related={{ to: '/terms', title: 'Terms of Service' }}
        />
    );
}
