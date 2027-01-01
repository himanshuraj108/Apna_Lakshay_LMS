/* ─── SkeletonLoader ────────────────────────────────────────────────────────
   Modern, page-specific skeleton placeholders that mirror real layouts.
   ─────────────────────────────────────────────────────────────────────────── */

// ── Primitive shimmer block ──────────────────────────────────────────────────
const Sk = ({ className = '', style = {} }) => (
    <div className={`skeleton rounded-lg ${className}`} style={style} />
);

// Student routes use the matching layouts in portal/StudentLoading.
// 7. ADMIN DASHBOARD SKELETON  (AdminDashboard.jsx)
// ─────────────────────────────────────────────────────────────────────────────
export const AdminDashboardSkeleton = () => (
    <div className="min-h-screen p-6" style={{ background: '#f9fafb' }}>
        <div className="max-w-7xl mx-auto">
            {/* Header */}
            <div className="flex items-center justify-between mb-10">
                <div className="space-y-2">
                    <Sk className="h-8 w-56" />
                    <Sk className="h-4 w-40" />
                </div>
                <div className="flex gap-3">
                    <Sk className="h-9 w-28 rounded-xl" />
                    <Sk className="h-9 w-24 rounded-xl" />
                </div>
            </div>

            {/* Stat cards row */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
                {[
                    'from-purple-100 to-indigo-50',
                    'from-green-100 to-emerald-50',
                    'from-blue-100 to-cyan-50',
                    'from-amber-100 to-orange-50',
                ].map((grad, i) => (
                    <div key={i} className="relative rounded-2xl p-5 border border-gray-200 bg-white shadow-sm overflow-hidden">
                        <div className={`absolute top-0 left-0 w-full h-px bg-gradient-to-r ${grad}`} />
                        <div className="flex items-start justify-between mb-4">
                            <Sk className="w-10 h-10 rounded-xl" />
                            <Sk className="h-3 w-10" />
                        </div>
                        <Sk className="h-3 w-24 mb-2" />
                        <Sk className="h-8 w-16 mb-1" />
                        <Sk className="h-3 w-20" />
                    </div>
                ))}
            </div>

            {/* Table / data section */}
            <AdminTableSkeleton embedded />
        </div>
    </div>
);

// ─────────────────────────────────────────────────────────────────────────────
// 8. ADMIN TABLE SKELETON  (StudentManagement, FeeManagement, etc.)
// ─────────────────────────────────────────────────────────────────────────────
export const AdminTableSkeleton = ({ embedded = false }) => (
    <div className={embedded ? '' : 'min-h-screen p-6'} style={embedded ? {} : { background: '#f9fafb' }}>
        <div className="rounded-2xl border border-gray-200 bg-white shadow-sm p-6">
            {/* Table header row */}
            <div className="flex items-center justify-between mb-6 flex-wrap gap-3">
                <Sk className="h-5 w-36" />
                <div className="flex gap-2">
                    <Sk className="h-9 w-32 rounded-xl" />
                    <Sk className="h-9 w-28 rounded-xl" />
                </div>
            </div>
            {/* Filter chips */}
            <div className="flex gap-2 mb-5 flex-wrap">
                {[80, 70, 90, 70, 80].map((w, i) => (
                    <Sk key={i} className="h-8 rounded-full" style={{ width: w }} />
                ))}
            </div>
            {/* Column headers */}
            <div className="grid grid-cols-6 gap-4 pb-4 border-b border-gray-200">
                {[40, 100, 80, 80, 70, 60].map((w, i) => (
                    <Sk key={i} className="h-3" style={{ maxWidth: w }} />
                ))}
            </div>
            {/* Data rows */}
            {[...Array(8)].map((_, i) => (
                <div key={i} className="grid grid-cols-6 gap-4 py-4 border-b border-gray-100 last:border-0 items-center">
                    <Sk className="w-8 h-8 rounded-full" />
                    <Sk className="h-4" />
                    <Sk className="h-4 w-4/5" />
                    <Sk className="h-6 w-16 rounded-full" />
                    <Sk className="h-4 w-3/4" />
                    <div className="flex gap-2">
                        <Sk className="h-7 w-7 rounded-lg" />
                        <Sk className="h-7 w-7 rounded-lg" />
                    </div>
                </div>
            ))}
        </div>
    </div>
);

// ─────────────────────────────────────────────────────────────────────────────
// 9. NOTIFICATION SKELETON  (refined)
// ─────────────────────────────────────────────────────────────────────────────
const NotificationSkeleton = () => (
    <div className="relative rounded-2xl border border-gray-200 bg-gray-50 overflow-hidden">
        <div className="absolute left-0 top-0 bottom-0 w-1 skeleton" />
        <div className="p-5 flex gap-4">
            <Sk className="w-12 h-12 rounded-2xl flex-shrink-0" />
            <div className="flex-1 space-y-2">
                <div className="flex items-start justify-between gap-4">
                    <div className="flex items-center gap-2">
                        <Sk className="h-4 w-14 rounded-full" />
                        <Sk className="h-4 w-8 rounded-full" />
                    </div>
                    <Sk className="h-3 w-16 flex-shrink-0" />
                </div>
                <Sk className="h-4 w-3/4" />
                <Sk className="h-3.5 w-full" />
                <Sk className="h-3.5 w-5/6" />
            </div>
        </div>
    </div>
);

// ─────────────────────────────────────────────────────────────────────────────
// 10. CHAT SKELETON  (DiscussionRoom.jsx)
// ─────────────────────────────────────────────────────────────────────────────
const ChatSkeleton = () => (
    <div className="space-y-4 p-4">
        {/* Incoming */}
        <div className="flex gap-3">
            <Sk className="w-9 h-9 rounded-full flex-shrink-0" />
            <div className="space-y-1.5">
                <Sk className="h-3 w-24" />
                <Sk className="h-12 w-56 rounded-2xl" />
            </div>
        </div>
        {/* Outgoing */}
        <div className="flex gap-3 flex-row-reverse">
            <Sk className="w-9 h-9 rounded-full flex-shrink-0" />
            <div className="space-y-1.5 items-end flex flex-col">
                <Sk className="h-3 w-20" />
                <Sk className="h-16 w-44 rounded-2xl" />
            </div>
        </div>
        {/* Incoming */}
        <div className="flex gap-3">
            <Sk className="w-9 h-9 rounded-full flex-shrink-0" />
            <div className="space-y-1.5">
                <Sk className="h-3 w-32" />
                <Sk className="h-9 w-40 rounded-2xl" />
            </div>
        </div>
        {/* Outgoing */}
        <div className="flex gap-3 flex-row-reverse">
            <Sk className="w-9 h-9 rounded-full flex-shrink-0" />
            <div className="space-y-1.5 items-end flex flex-col">
                <Sk className="h-3 w-16" />
                <Sk className="h-10 w-52 rounded-2xl" />
            </div>
        </div>
    </div>
);

// ─────────────────────────────────────────────────────────────────────────────
// 11. PUBLIC SEAT VIEW SKELETON  (/public-seats)
// ─────────────────────────────────────────────────────────────────────────────
export const PublicSeatViewSkeleton = () => (
    <div
        className="min-h-screen p-4 sm:p-6 sm:pb-12 relative"
        style={{ background: '#FFFBF7', fontFamily: "'DM Sans', 'Inter', sans-serif" }}
    >
        {/* Fixed full-screen warm dot grid */}
        <div
            className="fixed inset-0 -z-10 pointer-events-none"
            style={{
                backgroundImage: 'radial-gradient(circle at 1px 1px, rgba(180,120,60,0.07) 1px, transparent 0)',
                backgroundSize: '28px 28px',
            }}
        />

        {/* Ambient warm glow */}
        <div
            className="fixed top-0 right-0 w-96 h-96 pointer-events-none -z-10"
            style={{
                background: 'radial-gradient(circle, rgba(249,115,22,0.06) 0%, transparent 70%)',
                filter: 'blur(80px)',
            }}
        />

        <div className="max-w-7xl mx-auto space-y-6">
            {/* Top Navbar Skeleton */}
            <div
                className="flex items-center justify-between p-3.5 sm:p-4 rounded-2xl bg-white border"
                style={{ borderColor: '#EDE8E0', boxShadow: '0 4px 20px rgba(180,120,60,0.06)' }}
            >
                <div className="flex items-center gap-3">
                    <Sk className="w-10 h-10 rounded-xl flex-shrink-0" />
                    <div className="space-y-1.5">
                        <Sk className="h-4.5 w-32 rounded-md" />
                        <Sk className="h-3 w-44 rounded-md opacity-60" />
                    </div>
                </div>
                <Sk className="h-9 w-32 rounded-xl" />
            </div>

            {/* Floor selector tabs */}
            <div className="flex items-center gap-2.5 overflow-x-auto pb-1 scrollbar-none">
                {[130, 110, 120].map((w, i) => (
                    <Sk
                        key={i}
                        className={`h-10 rounded-xl flex-shrink-0 ${i === 0 ? 'opacity-100' : 'opacity-50'}`}
                        style={{ width: w }}
                    />
                ))}
            </div>

            {/* Room Box Container Skeleton */}
            <div
                className="rounded-3xl overflow-hidden bg-white border"
                style={{ borderColor: '#EDE8E0', boxShadow: '0 4px 20px rgba(180,120,60,0.06)' }}
            >
                {/* Room title header */}
                <div className="px-5 py-3.5 border-b flex items-center justify-between" style={{ background: '#FFFBF7', borderColor: '#EDE8E0' }}>
                    <div className="flex items-center gap-2.5">
                        <Sk className="w-2.5 h-2.5 rounded-full" />
                        <Sk className="h-4 w-36 rounded-md" />
                    </div>
                    <Sk className="h-3.5 w-40 rounded-md opacity-60" />
                </div>

                {/* Architectural Room Area Skeleton */}
                <div className="p-4 sm:p-7">
                    <div
                        className="rounded-2xl border-[2.5px] p-4 flex flex-col justify-between"
                        style={{ borderColor: '#E2DCD5', minHeight: '380px', background: '#FCFBF9' }}
                    >
                        {/* Top wall desks */}
                        <div className="flex justify-between items-center px-4 py-2 border-b border-slate-100">
                            <div className="flex gap-2">
                                {[...Array(3)].map((_, i) => (
                                    <Sk key={i} className="w-14 h-12 rounded-xl" />
                                ))}
                            </div>
                            <Sk className="w-24 h-7 rounded-full" />
                            <div className="flex gap-2">
                                {[...Array(3)].map((_, i) => (
                                    <Sk key={i} className="w-14 h-12 rounded-xl" />
                                ))}
                            </div>
                        </div>

                        {/* Middle aisle */}
                        <div className="flex justify-between items-center my-4 min-h-[160px]">
                            <div className="flex flex-col gap-2">
                                {[...Array(3)].map((_, i) => (
                                    <Sk key={i} className="w-14 h-12 rounded-xl" />
                                ))}
                            </div>
                            <Sk className="w-56 h-8 rounded-full opacity-40" />
                            <div className="flex flex-col gap-2">
                                {[...Array(3)].map((_, i) => (
                                    <Sk key={i} className="w-14 h-12 rounded-xl" />
                                ))}
                            </div>
                        </div>

                        {/* Bottom wall */}
                        <div className="flex justify-center items-center px-4 py-2 border-t border-slate-100">
                            <Sk className="w-28 h-7 rounded-full" />
                        </div>
                    </div>
                </div>
            </div>

            {/* 3 Summary Statistics Cards */}
            <div
                className="bg-white rounded-3xl p-5 sm:p-6 border"
                style={{ borderColor: '#EDE8E0', boxShadow: '0 4px 20px rgba(180,120,60,0.06)' }}
            >
                <Sk className="h-4 w-48 rounded-md mb-4" />
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                    {[0, 1, 2].map((i) => (
                        <div
                            key={i}
                            className="rounded-2xl p-4 text-center border space-y-2"
                            style={{ background: '#FFFBF7', borderColor: '#EDE8E0' }}
                        >
                            <Sk className="h-3 w-20 mx-auto rounded" />
                            <Sk className="h-8 w-14 mx-auto rounded-lg" />
                            <Sk className="h-2.5 w-28 mx-auto rounded opacity-60" />
                        </div>
                    ))}
                </div>
            </div>
        </div>
    </div>
);

// ─────────────────────────────────────────────────────────────────────────────
// LEGACY SKELETONS (kept for backward-compat, improved)
// ─────────────────────────────────────────────────────────────────────────────
const CardSkeleton = () => (
    <div className="bg-white shadow-sm border border-gray-200 rounded-2xl p-5">
        <div className="flex items-center gap-3 mb-4">
            <Sk className="w-10 h-10 rounded-xl flex-shrink-0" />
            <Sk className="h-5 w-1/2" />
        </div>
        <Sk className="h-4 w-full mb-2" />
        <Sk className="h-4 w-5/6 mb-2" />
        <Sk className="h-4 w-4/6" />
    </div>
);

const StatsSkeleton = () => (
    <div className="grid grid-cols-2 gap-4">
        {[1, 2, 3, 4].map(i => (
            <div key={i} className="bg-white shadow-sm border border-gray-200 rounded-2xl p-4 space-y-3">
                <Sk className="w-10 h-10 rounded-xl" />
                <Sk className="h-7 w-1/2" />
                <Sk className="h-3.5 w-3/4" />
            </div>
        ))}
    </div>
);

const TableSkeleton = () => (
    <div className="bg-white shadow-sm border border-gray-200 rounded-2xl p-5">
        <Sk className="h-6 w-1/4 mb-5" />
        <div className="grid grid-cols-4 gap-4 pb-3 border-b border-gray-200">
            {[...Array(4)].map((_, i) => <Sk key={i} className="h-3" />)}
        </div>
        {[...Array(5)].map((_, i) => (
            <div key={i} className="grid grid-cols-4 gap-4 py-3.5 border-b border-gray-100 last:border-0">
                {[...Array(4)].map((_, j) => <Sk key={j} className="h-4" />)}
            </div>
        ))}
    </div>
);

// ─────────────────────────────────────────────────────────────────────────────
// Lookup map + main component (backward-compat)
// ─────────────────────────────────────────────────────────────────────────────
const SKELETONS = {
    card: CardSkeleton,
    notification: NotificationSkeleton,
    chat: ChatSkeleton,
    profile: CardSkeleton,
    stats: StatsSkeleton,
    table: TableSkeleton,
    adminDashboard: AdminDashboardSkeleton,
    adminTable: AdminTableSkeleton,
};

const SkeletonLoader = ({ type = 'card', count = 1 }) => {
    const Component = SKELETONS[type] || CardSkeleton;
    return (
        <div className="space-y-3">
            {[...Array(count)].map((_, i) => (
                <Component key={i} />
            ))}
        </div>
    );
};

// ── Primary LMS Logo Loader ──────────────────────────────────────────────────
export const PrimaryLogoLoader = ({ text = "Loading data, please wait..." }) => (
    <div className="py-16 sm:py-24 flex flex-col items-center justify-center text-center w-full col-span-full">
        <div className="relative w-20 h-20 mb-4">
            <svg className="animate-spin absolute inset-0 w-full h-full" viewBox="0 0 96 96" fill="none">
                <circle cx="48" cy="48" r="44" stroke="rgba(249,115,22,0.15)" strokeWidth="4" />
                <circle cx="48" cy="48" r="44"
                    stroke="url(#primaryLogoGrad)" strokeWidth="4"
                    strokeLinecap="round"
                    strokeDasharray="138 138"
                    strokeDashoffset="104" />
                <defs>
                    <linearGradient id="primaryLogoGrad" x1="0" y1="0" x2="1" y2="1">
                        <stop offset="0%" stopColor="#f97316" />
                        <stop offset="100%" stopColor="#ef4444" />
                    </linearGradient>
                </defs>
            </svg>
            <div className="absolute inset-0 flex items-center justify-center">
                <div className="w-11 h-11 bg-gradient-to-br from-orange-500 to-red-500 rounded-2xl flex items-center justify-center shadow-lg shadow-orange-500/35">
                    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                    </svg>
                </div>
            </div>
        </div>
        <p className="text-sm font-bold bg-gradient-to-r from-orange-500 to-red-500 bg-clip-text text-transparent">
            {text}
        </p>
        <div className="flex gap-1.5 mt-2">
            {[0, 1, 2].map(i => (
                <span key={i} className="w-1.5 h-1.5 rounded-full bg-orange-500/60 animate-pulse"
                    style={{ animationDelay: `${i * 0.2}s` }} />
            ))}
        </div>
    </div>
);

// ── Full-page generic skeleton (drop-in for any page) ────────────────────────
export const PageSkeleton = ({ title = '', subtitle = '' }) => (
    <div className="min-h-screen p-4 md:p-6 space-y-5 max-w-2xl mx-auto" style={{ background: '#f9fafb' }}>
        {/* Back + Header */}
        <div className="flex items-center gap-3">
            <Sk className="w-24 h-9 rounded-xl" />
            <div className="h-5 w-px bg-white/10" />
            <Sk className="h-7 w-44 rounded-lg" />
        </div>

        {title && (
            <div className="space-y-1.5">
                <p className="text-xs text-gray-600 uppercase tracking-wider">{title}</p>
                {subtitle && <p className="text-xs text-gray-700">{subtitle}</p>}
            </div>
        )}

        {/* Filter bar */}
        <div className="flex gap-2">
            {[80, 100, 80].map((w, i) => (
                <Sk key={i} className="h-9 rounded-xl" style={{ width: w }} />
            ))}
        </div>

        {/* Notification-style rows */}
        <div className="space-y-3">
            {[...Array(6)].map((_, i) => (
                <NotificationSkeleton key={i} />
            ))}
        </div>
    </div>
);

export default SkeletonLoader;
