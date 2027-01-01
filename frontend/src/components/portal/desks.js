// Preserve the shift-to-seat relationship for split and temporary assignments.
export function formatDesks(data, waiting, walkin, flex, formatTime) {
    const { seat, tempAssignments = [], todayWalkin } = data || {};
    const desks = [];
    function add(room, number, shifts, temporary = false) {
        const key = [room, number].filter(Boolean).join('-');
        if (!key) return;
        let desk = desks.find(item => item.key === key);
        if (!desk) {
            desk = { key, label: (temporary ? 'Temporary seat ' : 'Seat ') + key, shifts: [] };
            desks.push(desk);
        }
        desk.shifts.push(...shifts);
    }
    if (seat) {
        const shifts = seat.shifts?.length ? seat.shifts : [{ name: seat.shift, ...seat.shiftDetails }];
        const numbers = seat.seatNumbers?.length ? seat.seatNumbers : [seat.number];
        numbers.forEach((number, index) => add(seat.roomId, number, shifts.filter(shift =>
            numbers.length === 1 || (shift.seatNumber == null ? !index : String(shift.seatNumber) === String(number))
        ), seat.isTemporary));
    }
    for (const temp of tempAssignments) {
        if (seat?.isTemporary && seat.number === temp.seatNumber && temp.room === seat.room) continue;
        add(temp.room, temp.seatNumber, [{ ...temp, name: temp.shiftName }], true);
    }
    if (!desks.length && todayWalkin?.number) add(todayWalkin.room, todayWalkin.number, [todayWalkin]);
    if (!desks.length) {
        desks.push({
            label: waiting ? 'Waiting list' : walkin ? 'Flexible seating' : 'No seat assigned',
            shifts: flex ? [{ ...flex, name: flex.label }] : [],
        });
    }
    const byTime = (a, b) => (a.startTime || '99:99').localeCompare(b.startTime || '99:99');
    for (const desk of desks) {
        desk.shifts.sort(byTime);
        const details = desk.shifts.map(({ name, startTime, endTime }) => {
            const time = startTime && endTime ? formatTime(startTime) + ' – ' + formatTime(endTime) : '';
            const label = name?.toLowerCase() === 'full shift' ? 'Full shift' : name;
            return [label, time].filter(Boolean).join(' • ');
        });
        desk.details = [...new Set(details)].join(' / ');
        desk.startTime = desk.shifts[0]?.startTime;
    }
    return desks.sort(byTime);
}
