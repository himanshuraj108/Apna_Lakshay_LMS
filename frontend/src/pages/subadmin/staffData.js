export const modules = [
    ['students', 'Students', '/admin/students', 'Find a student or check a seat assignment.'],
    ['attendance', 'Attendance', '/admin/attendance', 'Review check-ins and mark attendance.'],
    ['fees', 'Fees', '/admin/fees', 'Check balances and record payments.'],
    ['vacant_seats', 'Vacant seats', '/admin/vacant-seats', 'Find open desks and notify the waiting list.'],
    ['requests', 'Requests', '/admin/requests', 'Review student and staff requests.'],
    ['notifications', 'Notifications', '/admin/notifications', 'Send messages and publish updates.'],
    ['id_cards', 'Student ID cards', '/admin/students?tab=id-cards', 'Find, preview and print a student ID.'],
    ['kiosk', 'QR kiosk', '/admin/kiosk', 'Display the library entry and exit code.'],
    ['walkin', 'Walk-ins', '/admin/walkin', 'Manage time slots and daily visits.'],
].map(([key, title, path, description]) => ({ key, title, path, description }));

export function currentModule(pathname, search) {
    pathname = pathname.replace(/\/+$/, '');
    if (pathname === '/sub-admin') return { key: 'home', title: 'Overview', path: pathname };
    if (pathname === '/admin/students' && new URLSearchParams(search).get('tab') === 'id-cards') {
        return modules.find(item => item.key === 'id_cards');
    }
    return modules.find(item => item.path === pathname);
}

export function canOpen(key, permissions) {
    // Walk-ins uses the existing adminOnly route. There is no walk-in permission in the role editor.
    return key === 'home' || key === 'walkin' || permissions.includes(key);
}

const localDay = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' });
export function dayKey(date = new Date()) {
    const time = new Date(date);
    return Number.isNaN(time.getTime()) ? '' : localDay.format(time);
}
export function dateLabel(value) {
    if (!value || Number.isNaN(Date.parse(value))) return '—';
    return new Date(value).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' });
}
export const rupees = value => value == null ? '—' : '₹' + Number(value).toLocaleString('en-IN');
export const matches = (query, ...values) => values.some(v => String(v ?? '').toLowerCase().includes(query.trim().toLowerCase()));
export const label = value => String(value || '—').replace(/_/g, ' ').replace(/^./, ch => ch.toUpperCase());
export const balance = fee => ['paid', 'cancelled'].includes(fee.status) ? 0 :
    fee.status === 'partial' && fee.outstanding > 0 ? fee.outstanding : Math.max(0, fee.amount - (fee.partialPaid || 0));

export function collections(fee, period) {
    if (fee.status === 'cancelled') return 0;
    if (fee.paymentHistory?.length) return fee.paymentHistory.reduce((sum, payment) =>
        payment.paidDate && dayKey(payment.paidDate).startsWith(period) ? sum + Number(payment.amount || 0) : sum, 0);
    if (!fee.paidDate || !dayKey(fee.paidDate).startsWith(period)) return 0;
    return Number(fee.lastPaymentAmount ?? (fee.status === 'paid' ? fee.amount : fee.partialPaid || 0));
}

export function activeHolidays(holidays = [], now = new Date()) {
    const today = dayKey(now);
    const time = now.toLocaleTimeString('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit' });
    return (holidays || []).filter(item => {
        const date = item.dateIST || (item.date && dayKey(item.date));
        return date > today || (date === today && (!item.isPartial || !item.endTime || time < item.endTime.padStart(5, '0')));
    });
}

export function studentRoster(students, floors) {
    const desks = new Map();
    for (const floor of floors) for (const room of floor.rooms || []) for (const seat of room.seats || []) {
        const occupants = (seat.assignments || []).filter(a => a.status === 'active');
        if (!occupants.length && seat.assignedTo) occupants.push({ student: seat.assignedTo });
        for (const booking of occupants) {
            const id = booking.student?._id || booking.student;
            if (!id) continue;
            if (!desks.has(id)) desks.set(id, []);
            desks.get(id).push({ seat, room, floor, shift: booking.shift?.name || booking.legacyShift });
        }
    }
    return students.filter(student => student.isActive !== false).map(student => {
        const entries = desks.get(student._id) || [];
        const first = entries[0];
        const seatNumber = first?.seat.number ?? student.seat?.number ?? student.seatNumber ?? student.seatNumbers?.[0];
        const room = first?.room || student.seat?.room || {};
        const assigned = entries.map(e => e.shift).filter(Boolean);
        const fallback = student.shift?.name || (typeof student.shift === 'string' && student.shift) || student.flexShift?.label;
        const shiftNames = [...new Set(assigned.length ? assigned : student.shifts?.length ?
            student.shifts.map(s => s?.name).filter(Boolean) : [fallback].filter(Boolean))];
        const numbers = entries.length ? entries.map(e => e.seat.number) : student.seatNumbers || [];
        return {
            student, seatNumber, roomId: student.roomId || room.roomId, room: room.name,
            hasAc: room.hasAc ?? student.seat?.roomHasAc, shiftNames, shift: shiftNames.join(', '),
            floor: first?.floor.name || student.seat?.floor?.name,
            desks: [...new Set(numbers)].join(', ') || seatNumber || 'Unassigned',
        };
    });
}
