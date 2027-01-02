import test from 'node:test';
import assert from 'node:assert/strict';
import { activityDays, memberInfo, studyAvatars } from '../src/pages/student/profile/profileData.js';

test('profile uses the current room, shift and registered member number', () => {
    const profile = {
        id: 'abc123456', studentId: 'AL-584', isActive: true, seat: 'assignmentId',
        seatNumber: 28, roomId: 'B', shift: 'Full shift',
        shiftDetails: { startTime: '06:00', endTime: '21:00' },
    };
    assert.deepEqual(memberInfo(profile), {
        status: 'Active member', hasEntry: true, number: 'AL-584',
        seat: 'B-28', shift: 'Full shift', hours: '06:00 – 21:00',
    });
    assert.equal(memberInfo({ ...profile, isActive: false }).hasEntry, false);
    assert.equal(memberInfo({ ...profile, seat: null }).hasEntry, false);
});

test('a temporary assignment supplies the seat and shift while membership is active', () => {
    const tempAssignments = [{
        seat: { number: 9, room: { roomId: 'C' } },
        shift: { name: 'Morning', startTime: '07:00', endTime: '12:00' },
    }];
    const member = memberInfo({ _id: 'studentabc123', isActive: true, tempAssignments });
    assert.equal(member.status, 'Temporary');
    assert.equal(member.hasEntry, true);
    assert.equal(member.number, 'AL-ABC123');
    assert.equal(member.seat, 'C-9');
    assert.equal(member.hours, '07:00 – 12:00');
    assert.equal(member.shift, 'Morning');
    assert.equal(memberInfo({ isActive: false, tempAssignments }).hasEntry, false);
});

test('a flexible shift alone does not grant entry or override a waitlist status', () => {
    const profile = { isActive: true, flexShift: { startTime: '09:00', endTime: '13:00' } };
    assert.equal(memberInfo(profile).status, 'Walk-in');
    const waiting = memberInfo({ ...profile, studentType: 'waitingList' });
    assert.equal(waiting.status, 'Waitlisted');
    assert.equal(waiting.hasEntry, false);
    assert.equal(waiting.hours, '09:00 – 13:00');
});

test('activity totals cover 30 Indian calendar days, including the current day', () => {
    const now = new Date('2027-01-01T19:30:00Z');
    const days = activityDays([
        { date: '2027-01-01T18:29:59Z', count: 2 },
        { date: '2027-01-01T18:30:00Z', count: 3 },
        { date: '2027-01-01T19:15:00Z' },
        { date: 'invalid', count: 10 }, null,
    ], now);
    assert.equal(days.length, 30);
    assert.deepEqual(days[0], { date: '2026-12-04', count: 0 });
    assert.deepEqual(days[28], { date: '2027-01-01', count: 2 });
    assert.deepEqual(days[29], { date: '2027-01-02', count: 4 });
    assert.ok(activityDays(null, now).every(day => day.count === 0));
});

test('the photo picker offers ten distinct avatars using the existing asset names', () => {
    for (const gender of ['Female', 'male', 'other', undefined]) {
        const options = studyAvatars(gender);
        assert.equal(new Set(options).size, 10);
        assert.equal(options.filter(path => path.includes('_female')).length,
            gender === 'Female' ? 10 : gender === 'other' ? 5 : 0);
    }
});
