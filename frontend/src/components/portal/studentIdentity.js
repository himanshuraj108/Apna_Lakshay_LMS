// Dashboard and ID card must agree about waitlisted students with a flex shift.
export function membership(user, dashboard) {
    const types = [user?.studentType, dashboard?.studentType, dashboard?.user?.studentType];
    const isWaiting = types.includes('waitingList');
    const shifts = [user?.flexShift, dashboard?.flexShift, dashboard?.user?.flexShift];
    const isWalkin = !isWaiting && (types.includes('walkin') || shifts.some(shift => shift?.startTime));
    return { isWaiting, isWalkin, flexShift: shifts.find(Boolean) };
}

export function studentForIDCard(user, dashboard) {
    const { isWaiting, isWalkin, flexShift } = membership(user, dashboard);
    const seat = dashboard?.seat;
    const temporary = Boolean(seat?.isTemporary || dashboard?.tempAssignments?.length);
    const flex = isWalkin || isWaiting ? flexShift : null;
    return {
        ...user,
        mobile: user?.mobile || dashboard?.mobile || dashboard?.studentMobile || '',
        registrationSource: dashboard?.registrationSource,
        seat,
        seatNumber: seat?.number,
        roomId: seat?.roomId,
        room: seat?.room,
        shift: seat?.shift || flex?.label || (flex?.startTime ? `${flex.startTime}–${flex.endTime}` : null),
        shifts: seat?.shifts,
        shiftDetails: seat?.shiftDetails || (flex?.startTime ? { startTime: flex.startTime, endTime: flex.endTime } : null),
        studentType: isWaiting ? 'waitingList' : isWalkin ? 'walkin' : (user?.studentType || dashboard?.studentType || 'regular'),
        flexShift,
        isTemporary: temporary,
        isTemporarySeat: temporary,
        tempAssignments: dashboard?.tempAssignments?.map(ta => ({
            seat: { number: ta.seatNumber, room: { roomId: ta.room, name: ta.room }, floor: { name: ta.floor } },
            shift: { name: ta.shiftName, startTime: ta.startTime, endTime: ta.endTime },
            note: ta.note,
        })),
    };
}
