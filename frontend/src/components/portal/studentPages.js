// Title, description and layout used by both the route and its loading state.
export const studentPages = {
    '': ['Overview', '', 'dashboard'],
    seat: ['My seat', 'Your seat, shift and library access.', 'split'],
    'view-seats': ['Seat map', 'Check availability by room and shift.', 'map'],
    'find-seat': ['Find a seat', 'Choose a shift and track your seat requests.', 'map'],
    attendance: ['Attendance', 'Review your check-ins and study patterns.', 'stats'],
    fees: ['Fees', 'Track payments and download receipts.', 'stats'],
    notifications: ['Notifications', 'Updates from your library.', 'list'],
    profile: ['My profile', 'Manage your details, exam target and profile card.', 'split'],
    wallet: ['Wallet', 'Review your balance and transactions.', 'stats'],
    report: ['Monthly report', 'Your attendance and study progress by month.', 'stats'],
    planner: ['Study planner', 'Organise tasks and track your study goals.', 'split'],
    chat: ['Discussions', '', 'chat'],
    doubt: ['Doubt board', '', 'chat'],
    books: ['Books', 'Browse exam prep books and free previews.', 'shelf'],
    notes: ['Notes', 'Find study notes by topic or exam.', 'shelf'],
    videos: ['Video lessons', 'Explore lessons by exam and subject.', 'shelf'],
    'mock-test': ['AI mock test', 'Practise under exam conditions and review your results.', 'shelf'],
    'current-affairs': ['Current affairs', 'Catch up on the news for your exam.', 'list'],
    'exam-alerts': ['Exam alerts', 'Check new vacancies, deadlines and results.', 'list'],
    'ai/study-planner': ['AI study planner', 'Build a schedule around your exam date.', 'form'],
    'ai/test-analyzer': ['Test analysis', 'Review your performance and plan your next steps.', 'form'],
    'ai/note-summarizer': ['Note summariser', 'Turn long notes into revision points.', 'form'],
    'ai/current-affairs-quiz': ['Current affairs quiz', 'Read the news and test your recall.', 'list'],
    'ai/task-suggestions': ['Task suggestions', 'Choose what to study next.', 'list'],
    'ai/readiness-score': ['Exam readiness', 'See where you stand and what to revise.', 'stats'],
};

export function studentPath(pathname) {
    return pathname.replace(/^\/student\/?/, '').replace(/\/$/, '');
}

export function sectionFor(path) {
    if (!path) return 'overview';
    if (['view-seats', 'find-seat'].includes(path)) return 'seat';
    if (['seat', 'attendance', 'fees', 'profile'].includes(path)) return path;
    if (['chat', 'planner', 'doubt', 'wallet', 'notifications', 'report'].includes(path)) return '';
    return 'learning';
}
