import test from 'node:test';
import assert from 'node:assert/strict';
import { membership, studentForIDCard } from '../src/components/portal/studentIdentity.js';

test('ID card uses the dashboard assignment and retains the authenticated student identity', () => {
    const user = { id: 'student', name: 'Test student', isActive: true };
    const seat = { number: '28', roomId: 'B', shifts: [{ name: 'Morning' }] };
    const card = studentForIDCard(user, { seat });
    assert.equal(card.id, user.id);
    assert.equal(card.isActive, true);
    assert.equal(card.seatNumber, '28');
    assert.equal(card.roomId, 'B');
    assert.equal(card.shifts, seat.shifts);
    assert.equal(card.studentType, 'regular');
});

test('waiting list takes priority over a flexible shift on both views', () => {
    const flexShift = { startTime: '06:00', endTime: '11:00' };
    const data = { studentType: 'waitingList', flexShift };
    assert.deepEqual(membership({}, data), { isWaiting: true, isWalkin: false, flexShift });
    assert.equal(studentForIDCard({}, data).studentType, 'waitingList');
    assert.equal(studentForIDCard({ flexShift }, {}).studentType, 'walkin');
});

test('temporary desk and shift data stay available to the original card renderer', () => {
    const tempAssignments = [{ seatNumber: '12', room: 'A', shiftName: 'Evening' }];
    const card = studentForIDCard({}, { tempAssignments });
    assert.equal(card.isTemporary, true);
    assert.equal(card.tempAssignments[0].seat.room.roomId, 'A');
    assert.equal(card.tempAssignments[0].shift.name, 'Evening');
});
