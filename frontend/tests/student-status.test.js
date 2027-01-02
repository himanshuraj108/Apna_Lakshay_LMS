import assert from 'node:assert/strict';
import test from 'node:test';
import { shiftDescription, studentStatus } from '../src/components/portal/studentStatus.js';

const user = { role: 'student', isActive: true, studentType: 'regular' };
const flexShift = { label: 'Morning', startTime: '06:00', endTime: '12:00' };

test('distinguishes pending inactivation from inactive and pending allocation', () => {
    assert.equal(studentStatus({ ...user, isActive: false }), 'inactive');
    assert.equal(studentStatus({ ...user, isActive: false, inactivationStatus: 'awaited' }), 'review');
    assert.equal(studentStatus(user, { isActive: false, inactivationStatus: 'approved', seat: { number: 7 } }), 'inactive');
    assert.equal(studentStatus({ ...user, isActive: false }, { isActive: true, seat: 'cached' }), 'inactive');
    assert.equal(studentStatus(user, { seat: null }), 'pending');
    assert.equal(studentStatus({ ...user, inactivationStatus: 'awaited' }, { isActive: true, seat: null }), 'pending');
});

test('waiting and flexible memberships stay available without permanent desks', () => {
    assert.equal(studentStatus({ ...user, studentType: 'waitingList', flexShift }), 'waiting');
    assert.equal(studentStatus(user, { isWaiting: true, flexShift }), 'waiting');
    assert.equal(studentStatus(user, { flexShift }), 'flexible');
    assert.equal(studentStatus(user, { isWalkin: true }), 'flexible');
    assert.equal(studentStatus({ ...user, walkinSlot: 'morning' }), 'flexible');
    assert.equal(studentStatus(user, { flexShift: { startTime: '' } }), 'pending');
});

test('current permanent, temporary and occupied desks take priority over waiting states', () => {
    const waiting = { ...user, studentType: 'waitingList' };
    assert.equal(studentStatus(waiting, { seat: { number: '12' } }), 'assigned');
    assert.equal(studentStatus(waiting, { seat: null, tempAssignments: [{ seatNumber: '29' }] }), 'assigned');
    assert.equal(studentStatus(user, { seat: null, todayWalkin: { seatId: 's' } }), 'assigned');
    assert.equal(studentStatus({ ...user, seatNumber: '11' }), 'assigned');
    assert.equal(studentStatus({ ...user, seat: 'old', seatNumber: '11' }, { seat: null, tempAssignments: [] }), 'pending');
});

test('requested hours display with or without a shift label', () => {
    assert.equal(shiftDescription(flexShift), 'Morning · 06:00 – 12:00');
    assert.equal(shiftDescription({ ...flexShift, label: '' }), '06:00 – 12:00');
    assert.equal(shiftDescription({ label: 'Full day' }), 'Full day');
    assert.equal(shiftDescription(null), '');
});
