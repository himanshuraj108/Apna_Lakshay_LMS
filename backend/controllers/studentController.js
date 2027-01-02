const mongoose = require('mongoose');
const User = require('../models/User');
const Seat = require('../models/Seat');
const Attendance = require('../models/Attendance');
const Fee = require('../models/Fee');
const Notification = require('../models/Notification');
const Request = require('../models/Request');
const multer = require('multer');
const { storage } = require('../config/cloudinary');
const SystemSetting = require('../models/SystemSetting');
const Holiday = require('../models/Holiday');
const Settings = require('../models/Settings');
const TempSeatAssignment = require('../models/TempSeatAssignment');
const Razorpay = require('razorpay');
const crypto = require('crypto');
const WalkinRequest = require('../models/WalkinRequest');

// ─── Geo-Fence Helpers ────────────────────────────────────────────────────
// Haversine formula: returns distance in metres between two lat/lng points
const haversineDistance = (lat1, lng1, lat2, lng2) => {
    const R = 6371000; // Earth radius in metres
    const toRad = (deg) => (deg * Math.PI) / 180;
    const dLat = toRad(lat2 - lat1);
    const dLng = toRad(lng2 - lng1);
    const a =
        Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) *
        Math.sin(dLng / 2) * Math.sin(dLng / 2);
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
};

// Returns an object { error: string|null, distance: number|null }
const checkGeoFence = async (latitude, longitude) => {
    // First check if location attendance is required by the admin
    const SystemSetting = require('../models/SystemSetting');
    const Settings = require('../models/Settings');

    try {
        const settings = await Settings.findOne().select('locationAttendance');
        if (settings && settings.locationAttendance === false) {
            console.log('[GEO-FENCE] Skipped: locationAttendance is disabled in admin settings');
            return { error: null, distance: null };
        }
    } catch (err) {
        console.error('[GEO-FENCE] Error fetching settings:', err);
    }

    const libLat = parseFloat(process.env.LIBRARY_LAT);
    const libLng = parseFloat(process.env.LIBRARY_LNG);
    const radiusM = parseFloat(process.env.LIBRARY_RADIUS_M) || 100;

    console.log(`[GEO-FENCE] Config: LAT=${libLat}, LNG=${libLng}, RADIUS=${radiusM}`);
    console.log(`[GEO-FENCE] Received: LAT=${latitude}, LNG=${longitude}`);

    // If coordinates not configured in .env, skip the check (dev mode)
    if (isNaN(libLat) || isNaN(libLng)) {
        console.log('[GEO-FENCE] Skipped: .env coordinates not set or invalid');
        return { error: null, distance: null };
    }

    if (latitude == null || longitude == null) {
        console.log('[GEO-FENCE] Failed: No location provided by frontend');
        return { error: 'Location access is required to mark attendance. Please enable location and try again.', distance: null };
    }

    const dist = haversineDistance(parseFloat(latitude), parseFloat(longitude), libLat, libLng);
    console.log(`[GEO-FENCE] Calculated Distance: ${dist} metres`);

    if (dist > radiusM) {
        return { error: `You are too far from the library (${Math.round(dist)}m away). You must be within ${radiusM}m to mark attendance.`, distance: Math.round(dist) };
    }
    return { error: null, distance: Math.round(dist) };
};

// ─── Attendance Time Window Helper ────────────────────────────────────────────
// Returns { allowed: bool, message: string }
// Rules:
//   1. HARD RULE: 9:00 PM – 06:00 AM IST is ALWAYS blocked for all students.
//   2. flexibleEntry = false (default) → 06:00 – 21:00 IST fixed window
//   3. flexibleEntry = true            → shiftStart-1hr … shiftEnd+1hr (clamped to 06:00 – 21:00 IST)
const checkAttendanceTimeWindow = async (studentId, settings = {}, now = new Date()) => {
    let nowTotalMins;
    try {
        const parts = new Intl.DateTimeFormat('en-US', {
            timeZone: 'Asia/Kolkata',
            hour: '2-digit',
            minute: '2-digit',
            hour12: false
        }).formatToParts(new Date());
        const h = parseInt(parts.find(p => p.type === 'hour')?.value || '0', 10) % 24;
        const m = parseInt(parts.find(p => p.type === 'minute')?.value || '0', 10);
        nowTotalMins = h * 60 + m;
    } catch (_) {
        const nowH = now.getHours();
        const nowM = now.getMinutes();
        nowTotalMins = nowH * 60 + nowM;
    }

    const LIB_OPEN_MINS  = 6 * 60;  // 06:00 AM IST
    const LIB_CLOSE_MINS = 21 * 60; // 09:00 PM IST

    // HARD GLOBAL BLOCK: Never allow marking attendance between 9:00 PM and 6:00 AM IST
    if (nowTotalMins < LIB_OPEN_MINS || nowTotalMins >= LIB_CLOSE_MINS) {
        return {
            allowed: false,
            message: 'Attendance cannot be marked between 9:00 PM and 6:00 AM. Allowed hours: 6:00 AM – 9:00 PM.'
        };
    }

    // If additional shift time restriction is disabled by admin, allow within 6:00 AM – 9:00 PM
    if (settings.timeRestrictionEnabled === false || !settings.flexibleEntry) {
        return { allowed: true, message: '' };
    }

    const fmt12 = (mins) => {
        const clamped = Math.max(0, Math.min(24 * 60, mins));
        const h = Math.floor(clamped / 60) % 24;
        const m = clamped % 60;
        const hh = h % 12 === 0 ? 12 : h % 12;
        const ampm = h >= 12 ? 'PM' : 'AM';
        return m === 0 ? `${hh}:00 ${ampm}` : `${hh}:${String(m).padStart(2, '0')} ${ampm}`;
    };

    // flexibleEntry = true — use shift-based window (1 hr buffer each side, clamped to 05:00 – 22:00 IST)
    try {
        const seats = await Seat.find({
            assignments: { $elemMatch: { student: studentId, status: 'active' } }
        }).populate('assignments.shift');

        const shiftWindows = [];

        if (seats && seats.length > 0) {
            for (const seat of seats) {
                const activeAsgns = seat.assignments.filter(
                    a => a.student.toString() === studentId.toString() && a.status === 'active'
                );
                for (const asgn of activeAsgns) {
                    if (asgn.shift && asgn.shift.startTime && asgn.shift.endTime) {
                        shiftWindows.push({
                            startTime: asgn.shift.startTime,
                            endTime: asgn.shift.endTime
                        });
                    }
                }
            }
        }

        if (shiftWindows.length === 0) {
            const student = await User.findById(studentId).select('flexShift studentType');
            if (student?.flexShift?.startTime && student?.flexShift?.endTime) {
                shiftWindows.push({
                    startTime: student.flexShift.startTime,
                    endTime: student.flexShift.endTime
                });
            }
        }

        if (shiftWindows.length > 0) {
            let inAnyWindow = false;
            let minAllowedStart = Infinity;
            let maxAllowedEnd = -Infinity;

            for (const sw of shiftWindows) {
                const [sH, sM] = sw.startTime.split(':').map(Number);
                const [eH, eM] = sw.endTime.split(':').map(Number);
                if (isNaN(sH) || isNaN(eH)) continue;

                const shiftStartMins = sH * 60 + (sM || 0);
                const shiftEndMins   = eH * 60 + (eM || 0);

                // 1 hour buffer before start and after end, strictly clamped within 05:00 – 22:00 IST
                const allowedStartMins = Math.max(LIB_OPEN_MINS, shiftStartMins - 60);
                const allowedEndMins   = Math.min(LIB_CLOSE_MINS, shiftEndMins + 60);

                if (nowTotalMins >= allowedStartMins && nowTotalMins < allowedEndMins) {
                    inAnyWindow = true;
                }
                if (allowedStartMins < minAllowedStart) minAllowedStart = allowedStartMins;
                if (allowedEndMins > maxAllowedEnd) maxAllowedEnd = allowedEndMins;
            }

            if (!inAnyWindow && minAllowedStart !== Infinity) {
                return {
                    allowed: false,
                    message: `Attendance is allowed between ${fmt12(minAllowedStart)} and ${fmt12(maxAllowedEnd)}.`
                };
            }
            return { allowed: true, message: '' };
        }
    } catch (err) {
        console.error('[TIME-WINDOW] Error fetching shift check:', err.message);
    }

    return { allowed: true, message: '' };
};

// @desc    Get student dashboard data
// @route   GET /api/student/dashboard
exports.getDashboard = async (req, res) => {
    try {
        const studentId = req.user.id;

        // ==========================================
        // PERFORMANCE OPTIMIZATION: Run independent queries in parallel
        // ==========================================
        const [seat, student, unreadCount, activeRequestsCount, settings, rawTempAssignments, todayWalkin] = await Promise.all([
            // Query 1: Get primary seat (first active seat for this student)
            Seat.findOne({ assignments: { $elemMatch: { student: studentId, status: 'active' } } })
                .populate('floor room')
                .populate('assignments.shift')
                .lean(),

            // Query 2: Get student details
            User.findById(studentId)
                .select('registrationSource createdAt name mobile isActive inactivationStatus doubtCredits maxDoubtCredits doubtCreditsResetDate studentType flexShift')
                .lean(),

            // Query 3: Get unread notifications count
            Notification.countDocuments({
                recipient: studentId,
                isRead: false
            }),

            // Query 4: Get active requests count
            Request.countDocuments({
                student: studentId,
                status: { $in: ['pending', 'approved', 'rejected'] }
            }),

            // Query 5: System Settings
            Settings.findOne().lean(),

            // Query 6: Temp Seats
            TempSeatAssignment.find({ borrowerStudent: studentId, status: 'active' })
                .populate({
                    path: 'seat',
                    populate: { path: 'room floor' }
                })
                .populate('shift')
                .lean(),

            // Query 7: Today's active walkin/flexible occupied seat
            WalkinRequest.findOne({
                student: studentId,
                date: new Date().toISOString().slice(0, 10),
                status: { $in: ['approved', 'pending'] }
            })
            .populate({
                path: 'seat',
                select: 'number room floor isAC',
                populate: [
                    { path: 'room', select: 'name roomId' },
                    { path: 'floor', select: 'name' }
                ]
            })
            .populate('walkinSlot', 'name startTime endTime')
            .lean()
        ]);

        let assignedSeatData = null;

        if (seat) {
            // Find all active assignments on this primary seat for this student
            const myAssignments = seat.assignments.filter(
                a => a.student.toString() === studentId.toString() && a.status === 'active'
            );

            // Also find any other seats (split assignment) — lightweight query
            let allSeatNumbers = seat.number ? [seat.number] : [];
            let allShiftsArr = [];
            try {
                const extraSeats = await Seat.find({
                    assignments: { $elemMatch: { student: studentId, status: 'active' } },
                    _id: { $ne: seat._id }
                }).populate('assignments.shift').lean();
                for (const es of extraSeats) {
                    if (es.number && !allSeatNumbers.includes(es.number)) allSeatNumbers.push(es.number);
                    const esAssignments = es.assignments.filter(
                        a => a.student.toString() === studentId.toString() && a.status === 'active'
                    );
                    for (const a of esAssignments) {
                        if (a.shift && a.shift.name) {
                            allShiftsArr.push({ _id: a.shift._id, name: a.shift.name, startTime: a.shift.startTime, endTime: a.shift.endTime, seatNumber: es.number });
                        } else if (a.legacyShift) {
                            allShiftsArr.push({ name: a.legacyShift, seatNumber: es.number });
                        } else if (a.type === 'full_day') {
                            allShiftsArr.push({ name: 'Full Day', seatNumber: es.number });
                        }
                    }
                }
            } catch (_) {}

            // Build shifts from primary seat
            for (const a of myAssignments) {
                if (a.shift && a.shift.name) {
                    allShiftsArr.unshift({ _id: a.shift._id, name: a.shift.name, startTime: a.shift.startTime, endTime: a.shift.endTime, seatNumber: seat.number });
                } else if (a.legacyShift) {
                    allShiftsArr.unshift({ name: a.legacyShift, seatNumber: seat.number });
                } else if (a.type === 'full_day') {
                    allShiftsArr.unshift({ name: 'Full Day', seatNumber: seat.number });
                }
            }

            const shiftName = allShiftsArr.map(s => s.name).join(' + ') || 'N/A';

            assignedSeatData = {
                number: seat.number,
                seatNumbers: allSeatNumbers,
                floor: seat.floor?.name,
                room: seat.room?.name,
                roomId: seat.room?.roomId || null,
                roomHasAc: seat.room?.hasAc || false,
                roomHasFan: seat.room?.hasFan || false,
                shift: shiftName,
                shifts: allShiftsArr,
                shiftDetails: allShiftsArr[0] ? { startTime: allShiftsArr[0].startTime, endTime: allShiftsArr[0].endTime } : null,
                price: myAssignments[0]?.price || 0,
                assignedAt: myAssignments[0]?.assignedAt,
                isTemporary: false,
                isTemporarySeat: false
            };
        } else if (rawTempAssignments && rawTempAssignments.length > 0) {
            const firstTemp = rawTempAssignments[0];
            const tempShiftsArr = firstTemp.shift ? [{
                _id: firstTemp.shift._id,
                name: firstTemp.shift.name,
                startTime: firstTemp.shift.startTime,
                endTime: firstTemp.shift.endTime
            }] : [];

            assignedSeatData = {
                number: firstTemp.seat?.number,
                seatNumbers: firstTemp.seat?.number ? [firstTemp.seat.number] : [],
                floor: firstTemp.seat?.floor?.name,
                room: firstTemp.seat?.room?.name,
                roomId: firstTemp.seat?.room?.roomId || null,
                roomHasAc: firstTemp.seat?.room?.hasAc || false,
                roomHasFan: firstTemp.seat?.room?.hasFan || false,
                shift: firstTemp.shift?.name || 'Temporary Shift',
                shifts: tempShiftsArr,
                shiftDetails: firstTemp.shift ? { startTime: firstTemp.shift.startTime, endTime: firstTemp.shift.endTime } : null,
                price: 0,
                assignedAt: firstTemp.startDate || firstTemp.createdAt,
                isTemporary: true,
                isTemporarySeat: true,
                tempNote: firstTemp.note
            };
        } else if (!assignedSeatData && todayWalkin && todayWalkin.seat) {
            const seatRoomName = typeof todayWalkin.seat.room === 'object' ? todayWalkin.seat.room?.name : todayWalkin.seat.room;
            const seatRoomId = typeof todayWalkin.seat.room === 'object' ? todayWalkin.seat.room?.roomId : null;
            const seatFloorName = typeof todayWalkin.seat.floor === 'object' ? todayWalkin.seat.floor?.name : todayWalkin.seat.floor;
            assignedSeatData = {
                id: todayWalkin.seat._id,
                _id: todayWalkin.seat._id,
                number: todayWalkin.seat.number,
                seatNumbers: [todayWalkin.seat.number],
                room: seatRoomName || 'General',
                roomId: seatRoomId,
                floor: seatFloorName || 'Ground Floor',
                roomHasAc: Boolean(todayWalkin.seat.isAC),
                roomHasFan: true,
                isWalkinClaim: true,
                walkinRequestId: todayWalkin._id,
                walkinStatus: todayWalkin.status,
                checkedInAt: todayWalkin.checkedInAt,
                checkedOutAt: todayWalkin.checkedOutAt,
                shift: todayWalkin.walkinSlot?.name || student?.flexShift?.label || 'Flex Shift',
                shifts: [{
                    name: todayWalkin.walkinSlot?.name || student?.flexShift?.label || 'Flex Shift',
                    startTime: todayWalkin.startTime,
                    endTime: todayWalkin.endTime,
                    seatNumber: todayWalkin.seat.number
                }],
                shiftDetails: {
                    startTime: todayWalkin.startTime,
                    endTime: todayWalkin.endTime
                },
                price: todayWalkin.feeCharged || 0,
                assignedAt: todayWalkin.checkedInAt || todayWalkin.createdAt,
                isTemporary: false,
                isTemporarySeat: false
            };
        }

        const tempAssignments = rawTempAssignments || []; // Result of Query 6
        const formattedTempAssignments = tempAssignments.map(ta => ({
            seatNumber: ta.seat?.number,
            floor: ta.seat?.floor?.name || '?',
            room: ta.seat?.room?.roomId || ta.seat?.room?.name || '?',
            shiftName: ta.shift?.name || 'Unknown Shift',
            startTime: ta.shift?.startTime,
            endTime: ta.shift?.endTime,
            note: ta.note
        }));

        // Get current month attendance
        const now = new Date();
        const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
        const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0);

        const studentJoinedDate = student.createdAt ? new Date(student.createdAt) : startOfMonth;
        studentJoinedDate.setHours(0, 0, 0, 0);

        const endOfToday = new Date(now.getTime() + 24 * 60 * 60 * 1000);
        endOfToday.setHours(23, 59, 59, 999);

        const attendanceRecords = await Attendance.find({
            student: studentId,
            date: { $gte: studentJoinedDate, $lte: endOfToday }
        }).lean(); // Use lean() for faster query

        // Deduplicate attendance records (fix for multiple entries per day)
        const uniqueAttendanceMap = new Map();

        attendanceRecords.forEach(record => {
            const dateKey = new Date(record.date).toDateString(); // Group by Calendar Day

            // Do not count records before the student's admission date
            const admissionDate = new Date(student.createdAt);
            admissionDate.setHours(0, 0, 0, 0);
            if (new Date(record.date) < admissionDate) return;

            if (!uniqueAttendanceMap.has(dateKey)) {
                uniqueAttendanceMap.set(dateKey, record);
            } else {
                const existing = uniqueAttendanceMap.get(dateKey);

                // Conflict resolution: prefer the most recently updated record
                // (admin changes always update updatedAt, so admin overrides win)
                const existingTime = existing.updatedAt ? new Date(existing.updatedAt).getTime() : 0;
                const recordTime = record.updatedAt ? new Date(record.updatedAt).getTime() : 0;
                if (recordTime > existingTime) {
                    uniqueAttendanceMap.set(dateKey, record);
                }
            }
        });

        const cleanAttendance = Array.from(uniqueAttendanceMap.values());

        const presentCount = cleanAttendance.filter(a => a.status === 'present' || (a.status === 'holiday' && !!a.entryTime)).length;
        const unattendedHolidayCount = cleanAttendance.filter(a => a.status === 'holiday' && !a.entryTime).length;

        // Calculate true total working days possible for this student (Lifetime)
        const calcStartDate = new Date(studentJoinedDate);
        calcStartDate.setHours(0, 0, 0, 0);

        // Upper bound is today
        const calcEndDate = new Date(now.getTime());
        calcEndDate.setHours(23, 59, 59, 999);

        let calendarDays = 0;
        if (calcEndDate >= calcStartDate) {
            // Difference in days (inclusive)
            const diffTime = calcEndDate.getTime() - calcStartDate.getTime();
            calendarDays = Math.floor(diffTime / (1000 * 60 * 60 * 24)) + 1;
        }

        // Neutral Holiday Rule: exclude unattended holidays from both numerator and denominator
        const totalDays = Math.max(0, calendarDays - unattendedHolidayCount);
        const attendancePercentage = totalDays > 0 ? Math.min(100, Math.round((presentCount / totalDays) * 100)) : 0;

        // ── Compute attendance rank across all active students ──
        let attendanceRank = null;
        try {
            const allActiveStudents = await User.find({ role: 'student', isActive: true }).select('_id createdAt').lean();
            const activeIds = allActiveStudents.map(s => s._id);

            const [allPresentAgg, allNeutralHolidayAgg] = await Promise.all([
                Attendance.aggregate([
                    {
                        $match: {
                            student: { $in: activeIds },
                            $or: [
                                { status: 'present' },
                                { status: 'holiday', entryTime: { $nin: [null, ''] } }
                            ]
                        }
                    },
                    { $group: { _id: { student: '$student', dateString: { $dateToString: { format: "%Y-%m-%d", date: "$date" } } } } },
                    { $group: { _id: '$_id.student', uniqueDays: { $sum: 1 } } }
                ]),
                Attendance.aggregate([
                    {
                        $match: {
                            student: { $in: activeIds },
                            status: 'holiday',
                            $or: [{ entryTime: null }, { entryTime: '' }, { entryTime: { $exists: false } }]
                        }
                    },
                    { $group: { _id: { student: '$student', dateString: { $dateToString: { format: "%Y-%m-%d", date: "$date" } } } } },
                    { $group: { _id: '$_id.student', uniqueHolidays: { $sum: 1 } } }
                ])
            ]);

            const uniqueMap = {};
            allPresentAgg.forEach(a => { uniqueMap[a._id.toString()] = a.uniqueDays; });
            const holidayMap = {};
            allNeutralHolidayAgg.forEach(a => { holidayMap[a._id.toString()] = a.uniqueHolidays; });

            const nowTime = now.getTime();
            const rankings = allActiveStudents.map(s => {
                const admDate = new Date(s.createdAt || now);
                admDate.setHours(0, 0, 0, 0);
                let stuCalDays = 0;
                if (nowTime >= admDate.getTime()) {
                    stuCalDays = Math.floor((nowTime - admDate.getTime()) / (1000 * 60 * 60 * 24)) + 1;
                }
                const sidStr = s._id.toString();
                const present = uniqueMap[sidStr] || 0;
                const neutralHols = holidayMap[sidStr] || 0;
                const stuTotal = Math.max(0, stuCalDays - neutralHols);
                const percentage = stuTotal > 0 ? Math.min(100, Math.round((present / stuTotal) * 100)) : 0;
                return { id: sidStr, percentage };
            });

            rankings.sort((a, b) => b.percentage - a.percentage);

            let currentRank = 1;
            let previousPercentage = null;
            for (let i = 0; i < rankings.length; i++) {
                if (previousPercentage !== null && rankings[i].percentage < previousPercentage) {
                    currentRank = i + 1;
                }
                previousPercentage = rankings[i].percentage;
                if (rankings[i].id === studentId.toString()) {
                    attendanceRank = currentRank;
                    break;
                }
            }
        } catch (err) {
            console.error('Attendance Rank Error:', err);
            attendanceRank = null;
        }

        // Fetch Most Relevant Fee for Dashboard
        let currentFee = null;
        let feeReminder = null;
        const today = new Date();

        if (student) {
            // Sync fee amount from seat assignment price before reading fee
            if (seat) {
                const myActiveAssignment = seat.assignments.find(a =>
                    a.student.toString() === studentId.toString() && a.status === 'active'
                );
                if (myActiveAssignment && myActiveAssignment.price) {
                    await Fee.updateMany(
                        { student: studentId, status: { $in: ['pending', 'overdue'] } },
                        { $set: { amount: myActiveAssignment.price } }
                    );
                }
            }

            // 1. Fetch earliest unpaid fee (pending, partial, or overdue)
            currentFee = await Fee.findOne({
                student: studentId,
                status: { $in: ['pending', 'overdue', 'partial'] }
            }).sort({ dueDate: 1 }).lean();

            // Self-heal: If today is past the dueDate and status is still 'pending', update it to 'overdue'
            if (currentFee && currentFee.status === 'pending' && currentFee.dueDate && today > new Date(currentFee.dueDate)) {
                try {
                    await Fee.findByIdAndUpdate(currentFee._id, { status: 'overdue' });
                    currentFee.status = 'overdue';
                } catch (err) {
                    console.error('Failed to update overdue fee status:', err.message);
                }
            }
            // Reverse-heal: if fee is overdue but dueDate is today or future, reset to pending
            if (currentFee && currentFee.status === 'overdue' && currentFee.dueDate && new Date(currentFee.dueDate) >= today) {
                try {
                    await Fee.findByIdAndUpdate(currentFee._id, { status: 'pending' });
                    currentFee.status = 'pending';
                } catch (err) {
                    console.error('Failed to reverse overdue fee status:', err.message);
                }
            }

            // 2. If all paid, fetch the most recent paid fee
            if (!currentFee) {
                currentFee = await Fee.findOne({
                    student: studentId,
                    status: 'paid'
                }).sort({ dueDate: -1 }).lean();
            }

            // Always show a reminder if there is any unpaid fee (pending, overdue, or partial)
            if (currentFee && currentFee.status !== 'paid') {
                const dueDate = new Date(currentFee.dueDate);
                const isOverdue = currentFee.status === 'overdue';
                feeReminder = {
                    show: true,
                    amount: currentFee.status === 'partial' ? (currentFee.outstanding ?? currentFee.amount) : currentFee.amount,
                    dueDate: dueDate,
                    status: currentFee.status,
                    message: currentFee.status === 'partial'
                        ? `Partial payment recorded. Outstanding fee of ₹${currentFee.outstanding ?? currentFee.amount} is due on ${dueDate.toLocaleDateString('en-GB')}.`
                        : isOverdue
                        ? `⚠️ Your fee of ₹${currentFee.amount} is OVERDUE (was due on ${dueDate.toLocaleDateString('en-GB')}). Please pay immediately.`
                        : `Your fee of ₹${currentFee.amount} is due on ${dueDate.toLocaleDateString('en-GB')}. Please pay to avoid late fees.`
                };
            }
        }

        // Fetch active/upcoming holidays in Indian Standard Time (Asia/Kolkata, UTC+5:30)
        // Rule 1: If a holiday's IST date has passed (< todayISTStr), or if it is today's partial holiday and current IST time >= endTime, exclude it.
        // Rule 2: If multiple holidays exist (e.g. 17th and 19th), on 17th both are returned; on 18th (IST) 17th is removed and 19th is kept.
        const toISTDateStr = (d) => {
            try {
                return new Date(d).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
            } catch (_) {
                const istShifted = new Date(new Date(d).getTime() + 330 * 60 * 1000);
                return istShifted.toISOString().slice(0, 10);
            }
        };
        const getISTMinutesNow = (d) => {
            try {
                const parts = new Intl.DateTimeFormat('en-GB', {
                    timeZone: 'Asia/Kolkata',
                    hour: '2-digit',
                    minute: '2-digit',
                    hour12: false
                }).formatToParts(d);
                const h = parseInt(parts.find(p => p.type === 'hour')?.value || '0', 10) % 24;
                const m = parseInt(parts.find(p => p.type === 'minute')?.value || '0', 10);
                return h * 60 + m;
            } catch (_) {
                const istShifted = new Date(d.getTime() + 330 * 60 * 1000);
                return istShifted.getUTCHours() * 60 + istShifted.getUTCMinutes();
            }
        };

        const todayISTStr = toISTDateStr(now);
        const nowISTMins = getISTMinutesNow(now);
        const currentISTYear = parseInt(todayISTStr.slice(0, 4), 10) || now.getFullYear();

        const rawAllHolidays = await Holiday.find({}).sort({ date: -1, createdAt: -1 }).lean();

        const allYearHolidays = rawAllHolidays.map(h => {
            const hDateIST = toISTDateStr(h.date);
            const hYear = parseInt(hDateIST.slice(0, 4), 10) || h.year || currentISTYear;
            const isPast = hDateIST < todayISTStr;
            const isToday = hDateIST === todayISTStr;
            const isUpcoming = hDateIST >= todayISTStr;
            return {
                _id: h._id,
                name: h.name,
                date: h.date,
                dateIST: hDateIST,
                year: hYear,
                isPast,
                isToday,
                isUpcoming,
                description: h.description || '',
                isPartial: !!h.isPartial,
                startTime: h.startTime || null,
                endTime: h.endTime || null,
                batchId: h.batchId || null,
                isTentative: !!h.isTentative,
                createdAt: h.createdAt,
                updatedAt: h.updatedAt || h.createdAt
            };
        });

        const activeHolidays = allYearHolidays
            .filter(h => {
                if (h.isTentative) return false;
                // Expired past date in IST (e.g. on 18th IST, remove 17th)
                if (h.dateIST < todayISTStr) return false;
                // Today's holiday in IST: if partial timing has ended (nowISTMins >= endTime), remove it
                if (h.dateIST === todayISTStr && h.isPartial && h.endTime && h.endTime.includes(':')) {
                    const [endH, endM] = h.endTime.split(':').map(Number);
                    if (!isNaN(endH)) {
                        const endTotalMins = endH * 60 + (endM || 0);
                        if (nowISTMins >= endTotalMins) return false;
                    }
                }
                return true;
            })
            .sort((a, b) => a.dateIST.localeCompare(b.dateIST));

        const todayHoliday = activeHolidays.find(h => h.isToday) || null;
        const showHolidayListOnDashboard = settings ? settings.showHolidayListOnDashboard === true : false;
        const holidayListYears = Array.from(new Set(allYearHolidays.map(h => h.year))).sort((a, b) => b - a);

        res.status(200).json({
            success: true,
            data: {
                registrationSource: student?.registrationSource || 'admin',
                studentName: student?.name,
                mobile: student?.mobile || '',
                studentMobile: student?.mobile || '',
                isActive: student?.isActive, // Fresh status from DB
                inactivationStatus: student?.inactivationStatus,
                studentType: student?.studentType || 'regular',
                flexShift: student?.flexShift || null,
                todayWalkin: todayWalkin ? {
                    _id: todayWalkin._id,
                    seatId: todayWalkin.seat?._id,
                    number: todayWalkin.seat?.number,
                    room: typeof todayWalkin.seat?.room === 'object' ? todayWalkin.seat?.room?.name : todayWalkin.seat?.room,
                    roomId: typeof todayWalkin.seat?.room === 'object' ? todayWalkin.seat?.room?.roomId : null,
                    floor: typeof todayWalkin.seat?.floor === 'object' ? todayWalkin.seat?.floor?.name : todayWalkin.seat?.floor,
                    status: todayWalkin.status,
                    checkedInAt: todayWalkin.checkedInAt,
                    checkedOutAt: todayWalkin.checkedOutAt,
                    startTime: todayWalkin.startTime,
                    endTime: todayWalkin.endTime,
                } : null,
                seat: assignedSeatData,
                attendance: {
                    present: presentCount,
                    total: totalDays,
                    percentage: attendancePercentage,
                    rank: attendanceRank,
                    markedToday: (() => {
                        return cleanAttendance.some(a => toISTDateStr(a.date) === todayISTStr && (a.status === 'present' || (a.status === 'holiday' && a.entryTime)));
                    })()
                },
                fee: currentFee ? {
                    month: currentFee.month,
                    year: currentFee.year,
                    amount: currentFee.amount,
                    status: currentFee.status,
                    dueDate: currentFee.dueDate,
                    paidDate: currentFee.paidDate,
                    partialPaid: currentFee.partialPaid ?? 0,
                    outstanding: currentFee.outstanding ?? currentFee.amount,
                } : null,

                feeReminder, // Add reminder data
                activeHolidays,
                upcomingHolidayList: showHolidayListOnDashboard ? allYearHolidays : [],
                holidayListYears: showHolidayListOnDashboard ? holidayListYears : [],
                showHolidayListOnDashboard,
                todayHoliday,
                unreadNotifications: unreadCount,
                requestsCount: activeRequestsCount,
                tempAssignments: formattedTempAssignments, // Temp Seats
                doubtCredits: (() => {
                    // Reset if it's a new day
                    const todayIST = new Date().toLocaleString('en-US', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' });
                    const maxLimit = Math.max(student?.maxDoubtCredits || 0, student?.doubtCredits || 0, 10);
                    if (student?.doubtCreditsResetDate !== todayIST) return maxLimit;
                    return Math.max(0, student?.doubtCredits ?? maxLimit);
                })(),
                maxDoubtCredits: Math.max(student?.maxDoubtCredits || 0, student?.doubtCredits || 0, 10),
                onlinePaymentEnabled: settings ? settings.onlinePaymentEnabled !== false : true,
                flexibleEntry: settings ? !!settings.flexibleEntry : false
            }
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Server error',
            error: error.message
        });
    }
};

// @desc    Get my seat details
// @route   GET /api/student/seat
exports.getMySeat = async (req, res) => {
    try {
        const studentId = req.user.id;
        // Find ALL seats with an active assignment for this student
        const allSeats = await Seat.find({ assignments: { $elemMatch: { student: studentId, status: 'active' } } })
            .populate('floor')
            .populate('assignments.shift')
            .populate({
                path: 'room',
                populate: {
                    path: 'seats',
                    model: 'Seat'
                }
            });

        const tempAssignments = await TempSeatAssignment.find({ borrowerStudent: studentId, status: 'active' })
            .populate({
                path: 'seat',
                populate: { path: 'floor room' }
            })
            .populate('shift')
            .lean();

        if (allSeats.length === 0 && tempAssignments.length === 0) {
            const student = await User.findById(studentId).select('studentType flexShift').lean();
            if (student) {
                if (student.studentType === 'waitingList') {
                    return res.status(200).json({
                        success: true,
                        isWaiting: true,
                        isWalkin: false,
                        studentType: 'waitingList',
                        flexShift: student.flexShift || null,
                        seat: null,
                        tempAssignments: []
                    });
                }
                if (student.studentType === 'walkin' || student.flexShift?.startTime) {
                    const todayDate = new Date().toISOString().slice(0, 10);
                    const todayWalkin = await WalkinRequest.findOne({
                        student: studentId,
                        date: todayDate,
                        status: { $in: ['approved', 'pending'] }
                    })
                    .populate({
                        path: 'seat',
                        populate: [
                            { path: 'room', populate: { path: 'seats', model: 'Seat' } },
                            { path: 'floor' }
                        ]
                    })
                    .populate('walkinSlot', 'name startTime endTime')
                    .lean();

                    let flexSeatObj = null;
                    if (todayWalkin && todayWalkin.seat) {
                        const shiftLabel = todayWalkin.walkinSlot?.name || student.flexShift?.label || 'Flex Shift';
                        flexSeatObj = {
                            _id: todayWalkin.seat._id,
                            id: todayWalkin.seat._id,
                            number: todayWalkin.seat.number,
                            seatNumbers: [todayWalkin.seat.number],
                            floor: todayWalkin.seat.floor,
                            room: todayWalkin.seat.room,
                            isAC: Boolean(todayWalkin.seat.isAC || todayWalkin.seat.room?.hasAc),
                            isWalkinClaim: true,
                            walkinRequestId: todayWalkin._id,
                            walkinStatus: todayWalkin.status,
                            checkedInAt: todayWalkin.checkedInAt,
                            checkedOutAt: todayWalkin.checkedOutAt,
                            shift: shiftLabel,
                            shifts: [{
                                name: shiftLabel,
                                startTime: todayWalkin.startTime,
                                endTime: todayWalkin.endTime,
                                seatNumber: todayWalkin.seat.number
                            }],
                            activeAssignment: {
                                shift: {
                                    name: shiftLabel,
                                    startTime: todayWalkin.startTime,
                                    endTime: todayWalkin.endTime
                                },
                                assignedAt: todayWalkin.checkedInAt || todayWalkin.createdAt,
                                price: todayWalkin.feeCharged || student.flexShift?.monthlyFee || 0
                            }
                        };
                    }

                    return res.status(200).json({
                        success: true,
                        isWalkin: true,
                        isWaiting: false,
                        studentType: student.studentType || 'walkin',
                        flexShift: student.flexShift || null,
                        todayWalkin: todayWalkin ? {
                            _id: todayWalkin._id,
                            seatId: todayWalkin.seat?._id,
                            number: todayWalkin.seat?.number,
                            room: typeof todayWalkin.seat?.room === 'object' ? todayWalkin.seat?.room?.name : todayWalkin.seat?.room,
                            roomId: typeof todayWalkin.seat?.room === 'object' ? todayWalkin.seat?.room?.roomId : null,
                            floor: typeof todayWalkin.seat?.floor === 'object' ? todayWalkin.seat?.floor?.name : todayWalkin.seat?.floor,
                            status: todayWalkin.status,
                            checkedInAt: todayWalkin.checkedInAt,
                            checkedOutAt: todayWalkin.checkedOutAt,
                            startTime: todayWalkin.startTime,
                            endTime: todayWalkin.endTime
                        } : null,
                        seat: flexSeatObj,
                        tempAssignments: []
                    });
                }
            }
            return res.status(200).json({
                success: true,
                seat: null,
                isWaiting: false,
                isWalkin: false,
                studentType: 'regular',
                tempAssignments: [],
                message: 'No seat assigned'
            });
        }

        // Gather all active assignments across all seats for this student
        const allShiftsArr = [];
        const allSeatNumbers = [];
        const seenNums = new Set();
        let firstSeatDoc = null;

        for (const s of allSeats) {
            const myAssignments = s.assignments.filter(
                a => a.student.toString() === studentId.toString() && a.status === 'active'
            );
            if (myAssignments.length === 0) continue;
            if (!firstSeatDoc) firstSeatDoc = s;
            const sNum = s.number;
            if (sNum && !seenNums.has(sNum)) { seenNums.add(sNum); allSeatNumbers.push(sNum); }
            for (const a of myAssignments) {
                if (a.shift && a.shift.name) {
                    allShiftsArr.push({ _id: a.shift._id, name: a.shift.name, startTime: a.shift.startTime, endTime: a.shift.endTime, seatNumber: sNum });
                } else if (a.legacyShift) {
                    allShiftsArr.push({ name: a.legacyShift, seatNumber: sNum });
                } else if (a.type === 'full_day') {
                    allShiftsArr.push({ name: 'Full Day', seatNumber: sNum });
                }
            }
        }

        // Use firstSeatDoc for backward compat fields
        const seat = firstSeatDoc || (allSeats[0] || null);
        const myAssignments = seat?.assignments ? seat.assignments.filter(
            a => a.student.toString() === studentId.toString() && a.status === 'active'
        ) : [];

        // Build shifts[] array from all assignments
        const shiftsArr = allShiftsArr;

        // Backward compat: first shift as single string
        const shiftName = shiftsArr.map(s => s.name).join(' + ') || 'N/A';
        const shiftId = myAssignments[0]?.shift?._id || myAssignments[0]?.legacyShift || null;

        // Build formatted temp assignments
        const formattedTempAssignments = tempAssignments.map(ta => ({
            _id: ta._id,
            seat: {
                number: ta.seat?.number,
                floor: ta.seat?.floor,
                room: ta.seat?.room,
            },
            shift: {
                name: ta.shift?.name,
                startTime: ta.shift?.startTime,
                endTime: ta.shift?.endTime
            },
            note: ta.note,
            startDate: ta.startDate,
            endDate: ta.endDate
        }));

        let seatResponse = null;
        if (allSeatNumbers.length > 0 && seat) {
            seatResponse = {
                _id: seat._id,
                number: allSeatNumbers[0] || seat.number,
                seatNumbers: allSeatNumbers,     // all desks for split students
                floor: seat.floor,
                room: seat.room,
                shift: shiftName,        // backward compat
                shiftId: shiftId,        // backward compat
                shifts: shiftsArr,       // all assigned shifts across all desks
                price: myAssignments[0]?.price || 0,
                basePrices: seat.basePrices,
                shiftPrices: seat.shiftPrices,
                isTemporary: false,
                isTemporarySeat: false
            };
        } else if (formattedTempAssignments.length > 0) {
            const firstT = formattedTempAssignments[0];
            seatResponse = {
                _id: firstT.seat?._id || (seat ? seat._id : null),
                number: firstT.seat?.number,
                seatNumbers: [firstT.seat?.number].filter(Boolean),
                floor: firstT.seat?.floor,
                room: firstT.seat?.room,
                shift: firstT.shift?.name || 'Temporary Shift',
                shiftId: null,
                shifts: firstT.shift ? [firstT.shift] : [],
                price: 0,
                isTemporary: true,
                isTemporarySeat: true,
                tempNote: firstT.note
            };
        }

        res.status(200).json({
            success: true,
            seat: seatResponse,
            tempAssignments: formattedTempAssignments
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Server error',
            error: error.message
        });
    }
};

// @desc    Get attendance with ranking
// @route   GET /api/student/attendance
exports.getAttendance = async (req, res) => {
    try {
        const now = new Date();
        const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
        const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0);

        // Get student to check admission date
        const student = await User.findById(req.user.id).select('createdAt');
        const admissionDate = new Date(student.createdAt);
        admissionDate.setHours(0, 0, 0, 0);

        // IST records stored as midnight UTC of the IST date can be UP TO 5h30m AHEAD of
        // the server's UTC clock (e.g. midnight-to-5:30am IST = 6:30pm-midnight UTC prev day).
        // Add a 24h buffer so tonight's IST attendance is never excluded.
        const queryEnd = new Date(now.getTime() + 24 * 60 * 60 * 1000);

        // Get my ALL-TIME attendance
        const myAttendance = await Attendance.find({
            student: req.user.id,
            date: { $gte: admissionDate, $lte: queryEnd }
        }).sort({ date: 1 });

        // Deduplicate attendance records (fix for multiple entries per day)
        const uniqueAttendanceMap = new Map();

        myAttendance.forEach(record => {
            const dateKey = new Date(record.date).toDateString(); // Group by Calendar Day

            // Do not count records before the student's admission date
            if (new Date(record.date) < admissionDate) return;

            if (!uniqueAttendanceMap.has(dateKey)) {
                uniqueAttendanceMap.set(dateKey, record);
            } else {
                const existing = uniqueAttendanceMap.get(dateKey);
                // Prefer the most recently updated record (admin overrides always win)
                const existingTime = existing.updatedAt ? new Date(existing.updatedAt).getTime() : 0;
                const recordTime = record.updatedAt ? new Date(record.updatedAt).getTime() : 0;
                if (recordTime > existingTime) {
                    uniqueAttendanceMap.set(dateKey, record);
                }
            }
        });

        // Use deduplicated list for response and stats
        const cleanAttendance = Array.from(uniqueAttendanceMap.values()).sort((a, b) => new Date(a.date) - new Date(b.date));

        const presentCount = cleanAttendance.filter(a => a.status === 'present' || (a.status === 'holiday' && !!a.entryTime)).length;
        const unattendedHolidayCount = cleanAttendance.filter(a => a.status === 'holiday' && !a.entryTime).length;

        // Calculate true total working days possible for this student (Lifetime)
        const calcStartDate = new Date(admissionDate);
        calcStartDate.setHours(0, 0, 0, 0);

        // Upper bound is today
        const calcEndDate = new Date(now.getTime());
        calcEndDate.setHours(23, 59, 59, 999);

        let calendarDays = 0;
        if (calcEndDate >= calcStartDate) {
            // Difference in days (inclusive)
            const diffTime = calcEndDate.getTime() - calcStartDate.getTime();
            calendarDays = Math.floor(diffTime / (1000 * 60 * 60 * 24)) + 1;
        }

        const totalDays = Math.max(0, calendarDays - unattendedHolidayCount);
        const myPercentage = totalDays > 0 ? Math.min(100, Math.round((presentCount / totalDays) * 100)) : 0;

        // Get all students' attendance for ranking
        const allStudents = await User.find({ role: 'student', isActive: true });

        const rankings = await Promise.all(allStudents.map(async (student) => {
            const admDate = new Date(student.createdAt);
            admDate.setHours(0, 0, 0, 0);

            let studentAttendance = await Attendance.find({
                student: student._id,
                date: { $gte: admDate, $lte: now }
            });

            // Deduplicate for ranking to prevent > 100% bug
            const distinctPresentDates = new Set();
            const distinctHolidayDates = new Set();
            studentAttendance.forEach(a => {
                const dKey = new Date(a.date).toDateString();
                if (a.status === 'present' || (a.status === 'holiday' && !!a.entryTime)) {
                    distinctPresentDates.add(dKey);
                    distinctHolidayDates.delete(dKey);
                } else if (a.status === 'holiday' && !a.entryTime && !distinctPresentDates.has(dKey)) {
                    distinctHolidayDates.add(dKey);
                }
            });
            const studentPresent = distinctPresentDates.size;
            const studentNeutralHolidays = distinctHolidayDates.size;

            // Calculate true total working days possible for this student
            const calcStart = new Date(admDate);
            calcStart.setHours(0, 0, 0, 0);

            // Upper bound is today
            const calcEnd = new Date(now.getTime());
            calcEnd.setHours(23, 59, 59, 999);

            let studentCalDays = 0;
            if (calcEnd >= calcStart) {
                const diffTime = calcEnd.getTime() - calcStart.getTime();
                studentCalDays = Math.floor(diffTime / (1000 * 60 * 60 * 24)) + 1;
            }

            const studentTotal = Math.max(0, studentCalDays - studentNeutralHolidays);
            const percentage = studentTotal > 0 ? Math.min(100, Math.round((studentPresent / studentTotal) * 100)) : 0;

            return {
                studentId: student._id,
                name: student.name,
                percentage
            };
        }));

        // Sort by percentage
        rankings.sort((a, b) => b.percentage - a.percentage);

        // Assign ranks (same percentage = same rank)
        let currentRank = 1;
        let previousPercentage = null;

        const rankedStudents = rankings.map((student, index) => {
            if (previousPercentage !== null && student.percentage < previousPercentage) {
                currentRank = index + 1;
            }
            previousPercentage = student.percentage;

            return {
                ...student,
                rank: currentRank,
                isMe: student.studentId.toString() === req.user.id.toString()
            };
        });

        // Fetch all officially declared holidays to include in response (so frontend can cross-reference)
        const holidays = await Holiday.find({ isTentative: { $ne: true } }).select('name date description isPartial startTime endTime batchId').lean();

        res.status(200).json({
            success: true,
            myAttendance: cleanAttendance,
            summary: {
                present: presentCount,
                total: totalDays,
                percentage: myPercentage
            },
            rankings: rankedStudents,
            holidays
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Server error',
            error: error.message
        });
    }
};

// @desc    Get monthly performance report data
// @route   GET /api/student/report
exports.getMonthlyReport = async (req, res) => {
    try {
        const studentId = req.user.id;
        const now = new Date();
        const month = parseInt(req.query.month) || (now.getMonth() + 1); // 1-12
        const year  = parseInt(req.query.year)  || now.getFullYear();

        const student = await User.findById(studentId).select('name email mobile createdAt').lean();
        if (!student) return res.status(404).json({ success: false, message: 'Student not found' });

        // Date range for the selected month
        const startDate = new Date(year, month - 1, 1);
        const endDate   = new Date(year, month, 0, 23, 59, 59);
        const isCurrentMonth = (month === now.getMonth() + 1 && year === now.getFullYear());
        const effectiveEnd = isCurrentMonth ? now : endDate;

        // All attendance records for this student in the month
        const records = await Attendance.find({
            student: studentId,
            date: { $gte: startDate, $lte: effectiveEnd }
        }).sort({ date: 1 }).lean();

        // Deduplicate by date — prefer most recently updated (admin overrides win)
        const dedupMap = new Map();
        records.forEach(r => {
            const key = new Date(r.date).toDateString();
            if (!dedupMap.has(key)) {
                dedupMap.set(key, r);
            } else {
                const ex = dedupMap.get(key);
                const exTime = ex.updatedAt ? new Date(ex.updatedAt).getTime() : 0;
                const rTime = r.updatedAt ? new Date(r.updatedAt).getTime() : 0;
                if (rTime > exTime) dedupMap.set(key, r);
            }
        });

        const clean = Array.from(dedupMap.values());

        const presentDays = clean.filter(r => r.status === 'present' || (r.status === 'holiday' && !!r.entryTime)).length;
        const unattendedHolidayDays = clean.filter(r => r.status === 'holiday' && !r.entryTime).length;
        const totalMinutes = clean.filter(r => r.status === 'present' || (r.status === 'holiday' && !!r.entryTime)).reduce((sum, r) => sum + (r.duration || 0), 0);

        // Total calendar days from month start (or student join date if later) up to effectiveEnd
        const admissionDate = student.createdAt ? new Date(student.createdAt) : startDate;
        const calcStart = admissionDate > startDate ? admissionDate : startDate;
        calcStart.setHours(0, 0, 0, 0);
        const calendarDays = Math.max(1, Math.floor((effectiveEnd - calcStart) / (1000 * 60 * 60 * 24)) + 1);
        const totalDays = Math.max(0, calendarDays - unattendedHolidayDays);

        const percentage = totalDays > 0 ? Math.min(100, Math.round((presentDays / totalDays) * 100)) : 0;

        // Build daily breakdown for the month (for display)
        const dailyBreakdown = clean.map(r => ({
            date: r.date,
            status: (r.status === 'holiday' && r.entryTime) ? 'present' : r.status,
            durationMins: r.duration || 0,
            entryTime: r.entryTime,
            exitTime: r.exitTime,
        }));

        // Fee for this month
        const fee = await Fee.findOne({ student: studentId, month, year }).lean();

        // Rank (by total present days lifetime, same as dashboard)
        let rank = null;
        try {
            const allActiveStudents = await User.find({ role: 'student', isActive: true }).select('_id createdAt').lean();
            const activeIds = allActiveStudents.map(s => s._id);

            const [allPresentAgg, allNeutralHolidayAgg] = await Promise.all([
                Attendance.aggregate([
                    {
                        $match: {
                            student: { $in: activeIds },
                            $or: [
                                { status: 'present' },
                                { status: 'holiday', entryTime: { $nin: [null, ''] } }
                            ]
                        }
                    },
                    { $group: { _id: { student: '$student', dateString: { $dateToString: { format: "%Y-%m-%d", date: "$date" } } } } },
                    { $group: { _id: '$_id.student', uniqueDays: { $sum: 1 } } }
                ]),
                Attendance.aggregate([
                    {
                        $match: {
                            student: { $in: activeIds },
                            status: 'holiday',
                            $or: [{ entryTime: null }, { entryTime: '' }, { entryTime: { $exists: false } }]
                        }
                    },
                    { $group: { _id: { student: '$student', dateString: { $dateToString: { format: "%Y-%m-%d", date: "$date" } } } } },
                    { $group: { _id: '$_id.student', uniqueHolidays: { $sum: 1 } } }
                ])
            ]);

            const uniqueMap = {};
            allPresentAgg.forEach(a => { uniqueMap[a._id.toString()] = a.uniqueDays; });
            const holidayMap = {};
            allNeutralHolidayAgg.forEach(a => { holidayMap[a._id.toString()] = a.uniqueHolidays; });

            const nowTime = now.getTime();
            const rankings = allActiveStudents.map(s => {
                const admDate = new Date(s.createdAt || now);
                admDate.setHours(0, 0, 0, 0);
                let stuCalDays = 0;
                if (nowTime >= admDate.getTime()) {
                    stuCalDays = Math.floor((nowTime - admDate.getTime()) / (1000 * 60 * 60 * 24)) + 1;
                }
                const sidStr = s._id.toString();
                const present = uniqueMap[sidStr] || 0;
                const neutralHols = holidayMap[sidStr] || 0;
                const stuTotal = Math.max(0, stuCalDays - neutralHols);
                const percentage = stuTotal > 0 ? Math.min(100, Math.round((present / stuTotal) * 100)) : 0;
                return { id: sidStr, percentage };
            });

            rankings.sort((a, b) => b.percentage - a.percentage);

            let currentRank = 1;
            let previousPercentage = null;
            for (let i = 0; i < rankings.length; i++) {
                if (previousPercentage !== null && rankings[i].percentage < previousPercentage) {
                    currentRank = i + 1;
                }
                previousPercentage = rankings[i].percentage;
                if (rankings[i].id === studentId.toString()) {
                    rank = currentRank;
                    break;
                }
            }
        } catch (err) {
            console.error('Report Rank Error:', err);
        }

        const MONTH_NAMES = ['January','February','March','April','May','June','July','August','September','October','November','December'];

        res.json({
            success: true,
            report: {
                student: { name: student.name, email: student.email, mobile: student.mobile },
                month,
                year,
                monthName: MONTH_NAMES[month - 1],
                presentDays,
                totalDays,
                percentage,
                totalStudyHours: Math.floor(totalMinutes / 60),
                totalStudyMins: totalMinutes % 60,
                totalMinutes,
                rank,
                fee: fee ? { status: fee.status, amount: fee.amount, paidDate: fee.paidDate } : null,
                dailyBreakdown,
                generatedAt: new Date().toISOString(),
            }
        });
    } catch (err) {
        console.error('Monthly report error:', err.message);
        res.status(500).json({ success: false, message: 'Failed to generate report' });
    }
};

// @desc    Get fee status
// @route   GET /api/student/fees
exports.getFees = async (req, res) => {
    try {
        // Self-heal 1: fix any fees that have a paidDate but are still showing as pending/overdue
        await Fee.updateMany(
            { student: req.user.id, paidDate: { $ne: null }, status: { $in: ['pending', 'overdue'] } },
            { $set: { status: 'paid' } }
        );

        // Self-heal 1b: reset overdue fees whose dueDate is today or in the future back to pending
        // (happens when student is reactivated on the same day as a previously overdue fee)
        const todayStart = new Date();
        todayStart.setHours(0, 0, 0, 0);
        await Fee.updateMany(
            { student: req.user.id, status: 'overdue', dueDate: { $gte: todayStart } },
            { $set: { status: 'pending' } }
        );

        // Self-heal 2: sync pending/overdue fee amounts to current seat assignment price
        const activeSeat = await Seat.findOne({ assignments: { $elemMatch: { student: req.user.id, status: 'active' } } });
        if (activeSeat) {
            const activeAssignment = activeSeat.assignments.find(a =>
                a.student.toString() === req.user.id.toString() && a.status === 'active'
            );
            if (activeAssignment && activeAssignment.price) {
                await Fee.updateMany(
                    { student: req.user.id, status: { $in: ['pending', 'overdue'] } },
                    { $set: { amount: activeAssignment.price } }
                );
            }
        }

        let fees = await Fee.find({ student: req.user.id })
            .sort({ year: -1, month: -1 });

        // Auto-generate missing next-month fee on the due date limit
        // NOTE: Only chain from non-cancelled fees — cancelled fees are from inactive periods
        // and must NOT trigger new pending fee generation.
        const student = await User.findById(req.user.id);
        if (student && fees.length > 0) {
            // Find the latest NON-cancelled fee to use as the chain base
            const nonCancelledFees = fees.filter(f => f.status !== 'cancelled');
            if (nonCancelledFees.length > 0) {
                let currentFee = nonCancelledFees[0]; // Latest non-cancelled fee
                const joinedDate = new Date(student.admissionDate || student.createdAt);
                const billingDay = joinedDate.getDate();

                const now = new Date();
                now.setHours(0, 0, 0, 0);

                let iter = 0;
                let generatedNew = false;

                while (iter < 6) {
                    const cycleEnd = new Date(currentFee.year, currentFee.month, billingDay - 1);
                    cycleEnd.setHours(0, 0, 0, 0);

                    const triggerDate = new Date(cycleEnd);
                    triggerDate.setDate(triggerDate.getDate() - 4);

                    if (now < triggerDate) break; // Not yet within 5-day window

                    let nextMonth = currentFee.month + 1;
                    let nextYear = currentFee.year;
                    if (nextMonth > 12) {
                        nextMonth = 1;
                        nextYear++;
                    }

                    const exists = await Fee.findOne({ student: student.id, month: nextMonth, year: nextYear });
                    if (!exists) {
                        const nextCycleEnd = new Date(nextYear, nextMonth, billingDay - 1);
                        currentFee = await Fee.create({
                            student: student.id,
                            month: nextMonth,
                            year: nextYear,
                            amount: currentFee.amount,
                            dueDate: nextCycleEnd,
                            status: 'pending'
                        });
                        generatedNew = true;
                    } else if (exists.status === 'cancelled') {
                        // Skip cancelled records — don't chain from inactive-period fees
                        break;
                    } else {
                        currentFee = exists;
                    }
                    iter++;
                }

                if (generatedNew) {
                    fees = await Fee.find({ student: req.user.id })
                        .sort({ year: -1, month: -1 });
                }
            }
        }

        const settings = await Settings.findOne() || { onlinePaymentEnabled: true };

        // Exclude fees cancelled due to inactive period — those are internal cleanup records
        // and should not show in the student's fee history (they never actually owed those).
        const visibleFees = fees.filter(f => !(f.status === 'cancelled' && f.cancelledReason === 'inactive_period'));

        res.status(200).json({
            success: true,
            fees: visibleFees,
            onlinePaymentEnabled: settings.onlinePaymentEnabled !== false
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Server error',
            error: error.message
        });
    }
};

// @desc    Initialize a Razorpay order before frontend checkout
// @route   POST /api/student/fees/:id/create-order
exports.createFeePaymentOrder = async (req, res) => {
    try {
        const fee = await Fee.findOne({ _id: req.params.id, student: req.user.id });
        if (!fee) return res.status(404).json({ success: false, message: 'Fee record not found' });
        if (fee.status === 'paid') return res.status(400).json({ success: false, message: 'Fee is already paid' });
        if (fee.status === 'cancelled') return res.status(400).json({ success: false, message: 'This fee invoice is cancelled and cannot be paid' });

        if (!process.env.RAZORPAY_KEY_ID || !process.env.RAZORPAY_KEY_SECRET) {
            return res.status(500).json({ success: false, message: 'Payment gateway not configured' });
        }

        const razorpay = new Razorpay({
            key_id: process.env.RAZORPAY_KEY_ID,
            key_secret: process.env.RAZORPAY_KEY_SECRET,
        });

        // Use outstanding balance if fee was partially paid, otherwise full amount
        const payableAmount = (fee.status === 'partial' && fee.outstanding > 0) ? fee.outstanding : fee.amount;

        const options = {
            amount: Math.round(payableAmount * 100), // Amount in paise
            currency: 'INR',
            receipt: `receipt_fee_${fee._id}`,
        };

        const order = await razorpay.orders.create(options);
        
        // Save order ID to the fee for verification mapping later
        fee.razorpayOrderId = order.id;
        await fee.save();

        res.status(200).json({
            success: true,
            orderId: order.id,
            amount: options.amount,
            currency: options.currency
        });
    } catch (error) {
        console.error('Razorpay Order Error:', error);
        res.status(500).json({ success: false, message: 'Failed to create payment order', error: error.message });
    }
};

// @desc    Verify Razorpay payment signature
// @route   POST /api/student/fees/:id/verify-payment
exports.verifyFeePayment = async (req, res) => {
    try {
        const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;
        const fee = await Fee.findOne({ _id: req.params.id, student: req.user.id });

        if (!fee) return res.status(404).json({ success: false, message: 'Fee record not found' });

        const body = razorpay_order_id + "|" + razorpay_payment_id;
        const expectedSignature = crypto
            .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
            .update(body.toString())
            .digest("hex");

        if (expectedSignature === razorpay_signature) {
            // Signature is valid. Mark as paid and clear outstanding balance.
            const paidAmt = (fee.status === 'partial' && fee.outstanding > 0) ? fee.outstanding : fee.amount;
            fee.status = 'paid';
            fee.partialPaid = fee.amount;
            fee.outstanding = 0;
            fee.paidDate = new Date();
            fee.lastPaymentAmount = paidAmt;
            fee.razorpayPaymentId = razorpay_payment_id;
            if (!fee.paymentHistory) fee.paymentHistory = [];
            fee.paymentHistory.push({
                amount: paidAmt,
                paidDate: fee.paidDate,
                paymentType: 'online',
                razorpayPaymentId: razorpay_payment_id
            });
            await fee.save();

            return res.status(200).json({ success: true, message: 'Payment verified successfully.' });
        } else {
            return res.status(400).json({ success: false, message: 'Invalid payment signature. Verification failed.' });
        }
    } catch (error) {
        console.error('Razorpay Verification Error:', error);
        res.status(500).json({ success: false, message: 'Failed to verify payment', error: error.message });
    }
};

// @desc    Download receipt data for a paid fee
// @route   GET /api/student/fees/:id/receipt
exports.getReceipt = async (req, res) => {
    try {
        const fee = await Fee.findOne({ _id: req.params.id, student: req.user.id })
            .populate('student', 'name email mobile');

        if (!fee) {
            return res.status(404).json({ success: false, message: 'Fee record not found' });
        }

        if (fee.status !== 'paid') {
            return res.status(400).json({ success: false, message: 'Receipt only available for paid fees' });
        }

        // Get seat info for the receipt
        const seat = await Seat.findOne({ assignments: { $elemMatch: { student: req.user.id, status: 'active' } } }).populate('floor room').populate('assignments.shift').lean();

        let seatInfo = null;
        if (seat) {
            const assignment = seat.assignments.find(a =>
                a.student.toString() === req.user.id.toString() && a.status === 'active'
            );
            seatInfo = {
                number: seat.number,
                floor: seat.floor?.name || 'N/A',
                room: seat.room?.name || 'N/A',
                shift: assignment?.shift?.name || assignment?.legacyShift || 'Full Day'
            };
        }

        const receiptNumber = `REC-${fee._id.toString().slice(-8).toUpperCase()}`;
        const monthNames = ['January', 'February', 'March', 'April', 'May', 'June',
            'July', 'August', 'September', 'October', 'November', 'December'];

        res.status(200).json({
            success: true,
            receipt: {
                receiptNumber,
                studentName: fee.student.name,
                studentEmail: fee.student.email,
                studentMobile: fee.student.mobile || 'N/A',
                amount: fee.amount,
                month: fee.month,
                year: fee.year,
                monthName: monthNames[fee.month - 1],
                paidDate: fee.paidDate,
                dueDate: fee.dueDate,
                seat: seatInfo
            }
        });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Server error', error: error.message });
    }
};

// @desc    Get notifications
// @route   GET /api/student/notifications
exports.getNotifications = async (req, res) => {
    try {
        const notifications = await Notification.find({ recipient: req.user.id })
            .sort({ createdAt: -1 })
            .limit(50);

        res.status(200).json({
            success: true,
            notifications
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Server error',
            error: error.message
        });
    }
};

// @desc    Mark notification as read
// @route   PUT /api/student/notifications/:id/read
exports.markNotificationRead = async (req, res) => {
    try {
        const notification = await Notification.findOneAndUpdate(
            { _id: req.params.id, recipient: req.user.id },
            { isRead: true },
            { new: true }
        );

        if (!notification) {
            return res.status(404).json({
                success: false,
                message: 'Notification not found'
            });
        }

        res.status(200).json({
            success: true,
            notification
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Server error',
            error: error.message
        });
    }
};

// @desc    Submit change request
// @route   POST /api/student/request
exports.submitRequest = async (req, res) => {
    try {
        const { type, requestedData } = req.body;

        // Restriction: Only Active Members
        if (!req.user.isActive) {
            return res.status(403).json({ success: false, message: 'Inactive members cannot submit requests' });
        }

        // Restriction: Only Allocated Members (Not Pending)
        const hasSeat = await Seat.exists({
            'assignments.student': req.user.id,
            'assignments.status': 'active'
        });

        if (req.user.registrationSource === 'self' && !hasSeat) {
            return res.status(403).json({ success: false, message: 'Pending allocation members cannot submit requests' });
        }

        let currentData = {};

        if (type === 'seat' || type === 'shift') {
            const seat = await Seat.findOne({ assignments: { $elemMatch: { student: req.user.id, status: 'active' } } }).populate('assignments.shift');

            if (seat) {
                const assignment = seat.assignments.find(a => a.student.toString() === req.user.id && a.status === 'active');
                let shiftId = null;

                if (assignment) {
                    if (assignment.shift) {
                        shiftId = assignment.shift._id || assignment.shift;
                    } else if (assignment.legacyShift) {
                        shiftId = assignment.legacyShift;
                    } else if (assignment.type === 'full_day') {
                        shiftId = 'full';
                    }
                }

                currentData = {
                    seatNumber: seat.number,
                    shift: shiftId
                };
            }
        } else if (type === 'profile') {
            const user = await User.findById(req.user.id);
            currentData = {
                name: user.name,
                email: user.email
            };
        } else if (type === 'support') {
            // Support Ticket Logic
            currentData = {}; // No current data needed
            // requestedData contains { category, message } passed from frontend
        }

        // Special handling for legacy/combined Seat/Shift requests: Populate with readable details
        if (req.body.requestedData && req.body.requestedData.requestedSeatId) {
            try {
                const targetSeat = await Seat.findById(req.body.requestedData.requestedSeatId);
                if (targetSeat) {
                    const Room = require('../models/Room');
                    const Floor = require('../models/Floor');

                    const room = await Room.findOne({ seats: targetSeat._id });
                    const floor = room ? await Floor.findOne({ rooms: room._id }) : null;

                    // Mutate requestedData to add readable details
                    Object.assign(requestedData, {
                        seatNumber: targetSeat.number,
                        room: room ? room.name : 'Unknown Room',
                        floor: floor ? floor.name : 'Unknown Floor'
                    });
                }
            } catch (err) {
                console.error('Error populating seat details for request:', err);
            }
        }

        if (req.body.requestedData && req.body.requestedData.requestedShift) {
            requestedData.shift = req.body.requestedData.requestedShift;
        }

        // Generate 6-digit Ticket ID
        const ticketId = Math.floor(100000 + Math.random() * 900000).toString();

        const request = await Request.create({
            ticketId,
            student: req.user.id,
            type,
            currentData,
            requestedData,
            status: 'pending'
        });

        res.status(201).json({
            success: true,
            message: 'Request submitted successfully',
            request
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Server error',
            error: error.message
        });
    }
};

// @desc    Get my requests
// @route   GET /api/student/request
exports.getMyRequests = async (req, res) => {
    try {
        const requests = await Request.find({ student: req.user.id })
            .sort({ createdAt: -1 });

        res.status(200).json({
            success: true,
            requests
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Server error',
            error: error.message
        });
    }
};

// @desc    Withdraw/Close a request
// @route   PUT /api/student/request/:id/withdraw
exports.withdrawRequest = async (req, res) => {
    try {
        const { id } = req.params;

        const request = await Request.findOne({
            _id: id,
            student: req.user.id
        });

        if (!request) {
            return res.status(404).json({
                success: false,
                message: 'Request not found'
            });
        }

        if (request.status !== 'pending') {
            return res.status(400).json({
                success: false,
                message: 'Cannot withdraw a request that is already processed'
            });
        }

        request.status = 'withdrawn';
        await request.save();

        res.status(200).json({
            success: true,
            message: 'Request withdrawn successfully',
            request
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Server error',
            error: error.message
        });
    }
};
// @desc    Update profile
// @route   PUT /api/student/profile
exports.updateProfile = async (req, res) => {
    try {
        const { name, examTarget, avatar, gender } = req.body;

        const user = await User.findById(req.user.id);
        if (!user) {
            return res.status(404).json({
                success: false,
                message: 'User not found'
            });
        }

        if (name !== undefined) user.name = name;
        if (examTarget !== undefined) user.examTarget = examTarget;

        if (gender !== undefined) {
            user.gender = gender;
        }

        if (avatar !== undefined) {
            // Validate it is one of the 10 built-in study avatars
            if (avatar.startsWith('/uploads/avatars/avatar') && avatar.endsWith('.svg')) {
                user.profileImage = avatar;
            }
        }

        await user.save();

        res.status(200).json({
            success: true,
            message: 'Profile updated successfully',
            user
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Server error',
            error: error.message
        });
    }
};

// Configure multer for file upload with Cloudinary
const upload = multer({
    storage: storage, // Use Cloudinary storage from config
    limits: { fileSize: 4 * 1024 * 1024 }, // 4MB (Vercel limit is 4.5MB)
    fileFilter: function (req, file, cb) {
        const filetypes = /jpeg|jpg|png/;
        const extname = filetypes.test(file.originalname.split('.').pop().toLowerCase());
        const mimetype = filetypes.test(file.mimetype);

        if (mimetype && extname) {
            return cb(null, true);
        } else {
            cb(new Error('Only images are allowed (jpeg, jpg, png)'));
        }
    }
}).single('profileImage');

// @desc    Upload profile image
// @route   POST /api/student/profile/image
exports.uploadProfileImage = (req, res) => {
    upload(req, res, async function (err) {
        if (err) {
            console.error('Upload Error:', err);
            return res.status(400).json({
                success: false,
                message: err.message
            });
        }

        console.log('Upload Request Body:', req.body);
        console.log('Upload Request File:', req.file);

        if (!req.file) {
            return res.status(400).json({
                success: false,
                message: 'No file uploaded'
            });
        }

        try {
            // Cloudinary automatically handles file storage
            // File URL is available in req.file.path
            const imageUrl = req.file.path; // Cloudinary URL

            // Update user with new image URL
            const user = await User.findById(req.user.id);
            user.profileImage = imageUrl;
            await user.save();

            res.status(200).json({
                success: true,
                message: 'Profile image uploaded successfully',
                imagePath: imageUrl
            });
        } catch (error) {
            res.status(500).json({
                success: false,
                message: 'Server error',
                error: error.message
            });
        }
    });
};

// @desc    Delete profile image
// @route   DELETE /api/student/profile/image
exports.deleteProfileImage = async (req, res) => {
    try {
        const user = await User.findById(req.user.id);

        // Cloudinary images persist even after removing from DB
        user.profileImage = undefined;
        await user.save();

        res.status(200).json({
            success: true,
            message: 'Profile image deleted successfully'
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Server error',
            error: error.message
        });
    }
};

// @desc    Get available shifts for student's current seat
// @route   GET /api/student/available-shifts
exports.getAvailableShifts = async (req, res) => {
    try {
        const student = await User.findById(req.user.id);

        // Get seat with all assignments and shift details
        const seat = await Seat.findOne({ assignments: { $elemMatch: { student: req.user.id, status: 'active' } } }).populate({
            path: 'assignments.shift',
            select: 'name startTime endTime'
        });

        if (!seat) {
            return res.status(400).json({
                success: false,
                message: 'No seat assigned'
            });
        }

        // Get active assignments on this seat (excluding current student)
        const otherAssignments = seat.assignments.filter(a =>
            a.status === 'active' && a.student.toString() !== student._id.toString()
        );

        // Get current student's assignment to exclude their current shift
        const myAssignment = seat.assignments.find(a =>
            a.status === 'active' && a.student.toString() === student._id.toString()
        );

        let myCurrentShift = null;
        if (myAssignment && myAssignment.shift) {
            myCurrentShift = myAssignment.shift;
        }

        // Get all possible shifts
        const Shift = require('../models/Shift');
        const allShifts = await Shift.find({ isActive: true });

        // Import overlap detection
        const { doTimeRangesOverlap } = require('../utils/timeUtils');

        // Filter to available shifts
        const availableShifts = allShifts.filter(candidateShift => {
            // Exclude current shift
            if (myCurrentShift && candidateShift._id.toString() === myCurrentShift._id.toString()) {
                return false;
            }

            // Check if this shift overlaps with any existing assignment
            for (const assignment of otherAssignments) {
                if (!assignment.shift || typeof assignment.shift !== 'object') continue;

                const hasOverlap = doTimeRangesOverlap(
                    candidateShift.startTime,
                    candidateShift.endTime,
                    assignment.shift.startTime,
                    assignment.shift.endTime
                );

                if (hasOverlap) return false; // Not available
            }
            return true; // Available
        });

        // Map occupied shifts for display
        const occupiedShifts = otherAssignments
            .filter(a => a.shift && typeof a.shift === 'object')
            .map(a => ({
                _id: a.shift._id,
                name: a.shift.name,
                startTime: a.shift.startTime,
                endTime: a.shift.endTime,
                occupiedBy: 'Another student' // Privacy - don't expose student names
            }));

        res.status(200).json({
            success: true,
            availableShifts,
            occupiedShifts,
            currentShift: myCurrentShift ? {
                _id: myCurrentShift._id,
                name: myCurrentShift.name,
                startTime: myCurrentShift.startTime,
                endTime: myCurrentShift.endTime
            } : null,
            currentSeat: {
                number: seat.number,
                totalOccupants: otherAssignments.length + 1 // Including the requesting student
            }
        });
    } catch (error) {
        console.error('Get available shifts error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error',
            error: error.message
        });
    }
};

// @desc    Change Password
// @route   PUT /api/student/password
exports.changePassword = async (req, res) => {
    try {
        const { currentPassword, newPassword } = req.body;

        const user = await User.findById(req.user.id).select('+password');

        // Check current password
        const isMatch = await user.comparePassword(currentPassword);
        if (!isMatch) {
            return res.status(401).json({
                success: false,
                message: 'Incorrect current password'
            });
        }

        // Update password
        user.password = newPassword;
        await user.save();

        // Log to PasswordLog for Admin
        const PasswordLog = require('../models/PasswordLog');
        await PasswordLog.create({
            user: user._id,
            email: user.email,
            newPassword: newPassword, // Visible for admin per request
            source: 'profile_change'
        });

        res.status(200).json({
            success: true,
            message: 'Password updated successfully'
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Server error',
            error: error.message
        });
    }
};

// @desc    Request seat change
// @route   POST /api/student/request-seat-change
exports.requestSeatChange = async (req, res) => {
    try {
        const studentId = req.user.id;
        const { requestedSeatId, reason } = req.body;

        // Validation
        if (!requestedSeatId) {
            return res.status(400).json({
                success: false,
                message: 'Please select a seat'
            });
        }

        // Get student's current seat
        const currentSeat = await Seat.findOne({ assignments: { $elemMatch: { student: studentId, status: 'active' } } }).populate('floor room');

        if (!currentSeat) {
            return res.status(400).json({
                success: false,
                message: 'You do not have an assigned seat. Please contact admin.'
            });
        }

        // Get requested seat
        const requestedSeat = await Seat.findById(requestedSeatId).populate('floor room');

        if (!requestedSeat) {
            return res.status(404).json({
                success: false,
                message: 'Requested seat not found'
            });
        }

        // Check if requested seat is occupied (any active assignment)
        const isOccupied = requestedSeat.assignments && requestedSeat.assignments.some(a => a.status === 'active');
        if (isOccupied) {
            return res.status(400).json({
                success: false,
                message: 'This seat is already occupied. Please select a vacant seat.'
            });
        }

        // Check if requesting same seat
        if (currentSeat._id.toString() === requestedSeatId) {
            return res.status(400).json({
                success: false,
                message: 'You cannot request your current seat'
            });
        }

        // Check for existing pending seat change request
        const existingRequest = await Request.findOne({
            student: studentId,
            type: 'seat_change',
            status: 'pending'
        });

        if (existingRequest) {
            return res.status(400).json({
                success: false,
                message: 'You already have a pending seat change request. Please wait for admin review.'
            });
        }

        // Create seat change request
        const ticketId = Math.floor(100000 + Math.random() * 900000).toString();

        const request = await Request.create({
            ticketId,
            student: studentId,
            type: 'seat_change',
            currentData: {
                seatId: currentSeat._id,
                seatNumber: currentSeat.number,
                floor: currentSeat.floor.name,
                room: currentSeat.room.name
            },
            requestedData: {
                seatId: requestedSeat._id,
                seatNumber: requestedSeat.number,
                floor: requestedSeat.floor.name,
                room: requestedSeat.room.name,
                reason: reason || 'No reason provided'
            },
            status: 'pending'
        });

        // Get student details
        const student = await User.findById(studentId);

        // Send email notification
        const { sendSeatChangeRequestEmail } = require('../services/emailService');
        try {
            await sendSeatChangeRequestEmail(student, currentSeat, requestedSeat);
        } catch (emailError) {
            console.error('Email error:', emailError);
            // Continue even if email fails
        }

        // Create in-app notification
        await Notification.create({
            recipient: studentId,
            title: 'Seat Change Request Submitted',
            message: `Your request to change from seat ${currentSeat.number} to seat ${requestedSeat.number} has been submitted and is awaiting admin approval.`,
            type: 'request',
            createdBy: studentId
        });

        res.status(201).json({
            success: true,
            message: 'Seat change request submitted successfully',
            data: request
        });

    } catch (error) {
        console.error('Request seat change error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error',
            error: error.message
        });
    }
};

// @desc    Mark Attendance via Kiosk QR Scan
// @route   POST /api/student/attendance/qr-scan
exports.markAttendanceByQr = async (req, res) => {
    try {
        const { qrToken, latitude, longitude } = req.body;

        // Helper to get India Standard Time (UTC+5:30)
        const getISTDate = () => {
            const d = new Date();
            const utc = d.getTime() + (d.getTimezoneOffset() * 60000);
            return new Date(utc + (3600000 * 5.5));
        };

        if (!qrToken) {
            return res.status(400).json({ success: false, message: 'Invalid QR Code' });
        }

        // ── Geo-Fence Check ──────────────────────────────────────────────
        const { error: geoError, distance: geoDistance } = await checkGeoFence(latitude, longitude);
        if (geoError) {
            return res.status(403).json({ success: false, message: geoError });
        }

        // Verify Token
        const setting = await SystemSetting.findOne({ key: 'attendance_qr_token' });
        if (!setting || setting.value !== qrToken) {
            return res.status(400).json({ success: false, message: 'Invalid or Expired QR Code' });
        }

        const studentId = req.user.id;
        const user = await User.findById(studentId);

        if (!user.isActive) {
            return res.status(403).json({ success: false, message: 'Your account is inactive.' });
        }

        // ── Attendance Time Window Check (blocks 10:00 PM – 5:00 AM IST for both entry & exit) ──
        const now = getISTDate();
        const qrSettings = await Settings.findOne();
        const timeCheck = await checkAttendanceTimeWindow(studentId, qrSettings || {}, now);
        if (!timeCheck.allowed) {
            return res.status(403).json({ success: false, message: timeCheck.message });
        }

        // 1. Check for an OPEN/ACTIVE session first (Check-out priority)
        // Find any present record that has no exit time but HAS an entry time
        const activeSession = await Attendance.findOne({
            student: studentId,
            status: 'present',
            exitTime: null,
            entryTime: { $ne: null }
        }).sort({ date: -1 }); // Get the most recent one

        let attendance;
        let message = '';
        let type = '';

        if (activeSession) {
            // MARK EXIT
            attendance = activeSession;

            // Calculate duration
            // Use the attendance date for the entry time base to handle overnight shifts correctly
            const entryParts = attendance.entryTime.split(':');
            const entryDate = new Date(attendance.date);
            entryDate.setHours(parseInt(entryParts[0]), parseInt(entryParts[1]), 0);

            const diffMs = now - entryDate;
            const diffMins = Math.floor(diffMs / 60000);

            if (diffMins < 1) {
                return res.status(400).json({ success: false, message: 'Already checked in just now! Wait 1 min.' });
            }

            attendance.exitTime = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
            attendance.duration = diffMins; // Controller calc provided for UI feedback, hook will also run
            await attendance.save();

            const hours = Math.floor(diffMins / 60);
            const mins = diffMins % 60;
            message = `Goodbye, ${user.name}! Exit marked. Duration: ${hours}h ${mins}m`;
            type = 'exit';

        } else {
            // MARK ENTRY
            const today = getISTDate();
            today.setHours(0, 0, 0, 0);

            // Check if we already have a completed record for TODAY
            const todayRecord = await Attendance.findOne({
                student: studentId,
                date: today
            });

            // If it's a holiday, we ALLOW them to mark entry.
            // If it's present and already exited, we show already marked popup.
            if (todayRecord && todayRecord.status === 'present' && todayRecord.exitTime) {
                return res.status(200).json({
                    success: true,
                    type: 'already_marked',
                    message: 'Attendance already completed for today.',
                    attendance: todayRecord
                });
            }

            // Create new Entry or Update Absent/Holiday Record
            const entryTime = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
            let shiftLabel = 'N/A';

            // Fetch seat for shift label (window already validated above)
            const seat = await Seat.findOne({ assignments: { $elemMatch: { student: studentId, status: 'active' } } }).populate('assignments.shift');

            if (seat) {
                const assignment = seat.assignments.find(a => a.student.toString() === studentId.toString() && a.status === 'active');
                if (assignment) {
                    shiftLabel = assignment.shift ? assignment.shift.name : (assignment.legacyShift || 'Assigned');
                }
            }

            if (todayRecord) {
                // Preserve holiday notes if present
                const existingNotes = todayRecord.notes || '';
                const isHoliday = existingNotes.startsWith('Holiday - ');
                const baseShiftLabel = isHoliday ? existingNotes : `Marked via Kiosk QR (was ${todayRecord.status})`;

                attendance = todayRecord;
                attendance.status = 'present';
                attendance.entryTime = entryTime;
                attendance.exitTime = null;
                attendance.duration = 0;
                attendance.notes = isHoliday ? existingNotes : baseShiftLabel;
                if (geoDistance !== null) attendance.distanceMeters = geoDistance;
                await attendance.save();
                message = `Welcome back, ${user.name}! Entry marked at ${attendance.entryTime}`;
            } else {
                attendance = await Attendance.create({
                    student: studentId,
                    date: today,
                    status: 'present',
                    entryTime: entryTime,
                    notes: `Marked via Kiosk QR (${shiftLabel})`,
                    markedBy: studentId,
                    selfMarked: true,
                    duration: 0,
                    distanceMeters: geoDistance !== null ? geoDistance : undefined
                });
                message = `Welcome, ${user.name}! Entry marked at ${attendance.entryTime}`;
            }
            type = 'entry';
            try {
                const { updateStreakAndXP } = require('./engagementController');
                await updateStreakAndXP(studentId, 50, 'attendance');
            } catch (err) {
                console.error('Error updating streak on QR check-in:', err);
            }
        }

        res.status(200).json({
            success: true,
            message,
            type,
            attendance
        });

    } catch (error) {
        console.error('QR Scan Error:', error);
        res.status(500).json({ success: false, message: 'Server error', error: error.message });
    }
};

// @desc    Mark Attendance Self (No QR)
// @route   POST /api/student/attendance/mark-self
exports.markSelfAttendance = async (req, res) => {
    try {
        const { latitude, longitude } = req.body;

        const getISTDate = () => {
            const d = new Date();
            const utc = d.getTime() + (d.getTimezoneOffset() * 60000);
            return new Date(utc + (3600000 * 5.5));
        };

        // ── Geo-Fence Check ──────────────────────────────────────────────
        const { error: geoError, distance: geoDistance } = await checkGeoFence(latitude, longitude);
        if (geoError) {
            return res.status(403).json({ success: false, message: geoError });
        }

        const studentId = req.user.id;
        const user = await User.findById(studentId);

        if (!user.isActive) {
            return res.status(403).json({ success: false, message: 'Your account is inactive.' });
        }

        const now = getISTDate();

        // ── Attendance Time Window Check (blocks 10:00 PM – 5:00 AM IST for both entry & exit) ──
        const selfSettings = await Settings.findOne();
        const selfTimeCheck = await checkAttendanceTimeWindow(studentId, selfSettings || {}, now);
        if (!selfTimeCheck.allowed) {
            return res.status(403).json({ success: false, message: selfTimeCheck.message });
        }

        const activeSession = await Attendance.findOne({
            student: studentId,
            status: 'present',
            exitTime: null,
            entryTime: { $ne: null }
        }).sort({ date: -1 });

        let attendance;
        let message = '';
        let type = '';

        if (activeSession) {
            attendance = activeSession;
            const entryParts = attendance.entryTime.split(':');
            const entryDate = new Date(attendance.date);
            entryDate.setHours(parseInt(entryParts[0]), parseInt(entryParts[1]), 0);

            const diffMs = now - entryDate;
            const diffMins = Math.floor(diffMs / 60000);

            if (diffMins < 1) {
                return res.status(400).json({ success: false, message: 'Wait 1 min before checking out.' });
            }

            attendance.exitTime = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
            attendance.duration = diffMins;
            await attendance.save();

            const hours = Math.floor(diffMins / 60);
            const mins = diffMins % 60;
            message = `Goodbye, ${user.name}! Exit marked. Duration: ${hours}h ${mins}m`;
            type = 'exit';
        } else {
            const today = getISTDate();
            today.setHours(0, 0, 0, 0);

            const todayRecord = await Attendance.findOne({ student: studentId, date: today });
            // If it's a holiday, we ALLOW them to mark entry.
            // If it's present and already exited, we show already marked popup.
            if (todayRecord && todayRecord.status === 'present' && todayRecord.exitTime) {
                return res.status(200).json({
                    success: true,
                    type: 'already_marked',
                    message: 'Attendance already completed for today.',
                    attendance: todayRecord
                });
            }

            const entryTime = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
            let shiftLabel = 'Self Marked';

            // Fetch seat for shift label (window already validated above)
            const seat = await Seat.findOne({ assignments: { $elemMatch: { student: studentId, status: 'active' } } }).populate('assignments.shift');

            if (seat) {
                const assignment = seat.assignments.find(a => a.student.toString() === studentId.toString() && a.status === 'active');
                if (assignment) {
                    shiftLabel = assignment.shift ? assignment.shift.name : (assignment.legacyShift || 'Assigned');
                }
            }

            if (todayRecord) {
                // Preserve holiday notes if present
                const existingNotes = todayRecord.notes || '';
                const isHoliday = existingNotes.startsWith('Holiday - ');
                const baseShiftLabel = isHoliday ? existingNotes : `Self Checked In (was ${todayRecord.status})`;

                attendance = todayRecord;
                attendance.status = 'present';
                attendance.entryTime = entryTime;
                attendance.exitTime = null;
                attendance.duration = 0;
                attendance.notes = isHoliday ? existingNotes : baseShiftLabel;
                if (geoDistance !== null) attendance.distanceMeters = geoDistance;
                await attendance.save();
                message = `Welcome back, ${user.name}! Entry marked at ${attendance.entryTime}`;
            } else {
                attendance = await Attendance.create({
                    student: studentId,
                    date: today,
                    status: 'present',
                    entryTime: entryTime,
                    notes: `Self Checked In (${shiftLabel})`,
                    markedBy: studentId,
                    selfMarked: true,
                    duration: 0,
                    distanceMeters: geoDistance !== null ? geoDistance : undefined
                });
                message = `Welcome, ${user.name}! Entry marked at ${attendance.entryTime}`;
            }
            type = 'entry';
            try {
                const { updateStreakAndXP } = require('./engagementController');
                await updateStreakAndXP(studentId, 50, 'attendance');
            } catch (err) {
                console.error('Error updating streak on self check-in:', err);
            }
        }

        res.status(200).json({ success: true, message, type, attendance });
    } catch (error) {
        console.error('Self Attendance Error:', error);
        res.status(500).json({ success: false, message: 'Server error', error: error.message });
    }
};

// ── PIN-based manual attendance (for students whose camera doesn't work) ──────
exports.markAttendanceByPin = async (req, res) => {
    try {
        const { pin } = req.body;
        const studentId = req.user.id;

        const settings = await Settings.findOne();
        if (!settings || !settings.pinAttendanceEnabled) {
            return res.status(403).json({ success: false, message: 'PIN attendance is currently disabled by the admin.' });
        }
        if (!settings.attendancePin || settings.attendancePin.trim() === '') {
            return res.status(400).json({ success: false, message: 'No attendance PIN has been set by admin yet.' });
        }
        if (!pin || String(pin).trim() !== String(settings.attendancePin).trim()) {
            return res.status(400).json({ success: false, message: 'Incorrect PIN. Please check with your admin.' });
        }

        const user = await User.findById(studentId);
        if (!user || !user.isActive) {
            return res.status(403).json({ success: false, message: 'Your account is inactive.' });
        }

        // ── IST helpers (same as QR attendance) ──────────────────────────
        const getISTDate = () => {
            const d = new Date();
            const utc = d.getTime() + (d.getTimezoneOffset() * 60000);
            return new Date(utc + (3600000 * 5.5));
        };

        const now = getISTDate();

        // ── Attendance Time Window Check ──────────────────────────────────
        const pinTimeCheck = await checkAttendanceTimeWindow(studentId, settings, now);
        if (!pinTimeCheck.allowed) {
            return res.status(403).json({ success: false, message: pinTimeCheck.message });
        }

        // ── Date for today: IST date string → UTC midnight ───────────────
        // Admin panel queries: new Date("YYYY-MM-DD") = UTC midnight
        // We must store the same way: get IST date string, parse as UTC midnight
        const istYear = now.getFullYear();
        const istMonth = String(now.getMonth() + 1).padStart(2, '0');
        const istDay = String(now.getDate()).padStart(2, '0');
        const today = new Date(`${istYear}-${istMonth}-${istDay}`); // UTC midnight of IST date

        const entryTime = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

        let attendance, message, type;

        // Check for open session → mark exit
        const activeSession = await Attendance.findOne({
            student: studentId, status: 'present', exitTime: null, entryTime: { $ne: null }
        }).sort({ date: -1 });

        if (activeSession) {
            const entryParts = activeSession.entryTime.split(':');
            const entryDate = new Date(activeSession.date);
            entryDate.setHours(parseInt(entryParts[0]), parseInt(entryParts[1]), 0);
            const durationMins = Math.max(0, Math.round((now - entryDate) / 60000));

            // ── 10-minute minimum between entry and exit ──────────────────
            const MIN_STAY = 10;
            if (durationMins < MIN_STAY) {
                const waitLeft = MIN_STAY - durationMins;
                return res.status(400).json({
                    success: false,
                    message: `Please wait ${waitLeft} more minute${waitLeft > 1 ? 's' : ''} before marking exit. (Min stay: ${MIN_STAY} min)`
                });
            }

            activeSession.exitTime = entryTime;
            activeSession.duration = durationMins;
            activeSession.notes = `Manual Check-Out (PIN) — ${durationMins} min`;
            await activeSession.save();
            attendance = activeSession;
            message = `Goodbye, ${user.name}! Exit marked at ${entryTime} (${durationMins} min).`;
            type = 'exit';

        } else {
            // Check already completed today (real exit = non-null, non-empty exitTime)
            const todayComplete = await Attendance.findOne({
                student: studentId,
                date: today,
                status: 'present',
                exitTime: { $nin: [null, '', undefined] }
            });
            if (todayComplete) {
                return res.status(200).json({ success: true, message: 'Attendance already completed for today.', type: 'already_marked', attendance: todayComplete });
            }
            // Update existing absent record or create new
            const existing = await Attendance.findOne({ student: studentId, date: today });
            if (existing) {
                existing.entryTime = entryTime;
                existing.status = 'present';
                existing.notes = 'Manual Check-In (PIN)';
                existing.markedBy = studentId;
                existing.selfMarked = true;
                await existing.save();
                attendance = existing;
            } else {
                attendance = await Attendance.create({
                    student: studentId, date: today, status: 'present',
                    entryTime, notes: 'Manual Check-In (PIN)', markedBy: studentId, selfMarked: true, duration: 0
                });
            }
            message = `Welcome, ${user.name}! Entry marked at ${entryTime} via PIN.`;
            type = 'entry';
            try {
                const { updateStreakAndXP } = require('./engagementController');
                await updateStreakAndXP(studentId, 50, 'attendance');
            } catch (err) {
                console.error('Error updating streak on PIN check-in:', err);
            }
        }

        res.status(200).json({ success: true, message, type, attendance });
    } catch (error) {
        console.error('PIN Attendance Error:', error);
        res.status(500).json({ success: false, message: 'Server error', error: error.message });
    }
};

// ── Direct attendance (no PIN) — only allowed when PIN mode is OFF ─────────
exports.markAttendanceDirectly = async (req, res) => {
    try {
        const studentId = req.user.id;

        const settings = await Settings.findOne();
        if (!settings) return res.status(403).json({ success: false, message: 'System not configured.' });

        // This endpoint ONLY works when PIN mode is OFF (direct mark mode)
        if (settings.pinAttendanceEnabled) {
            return res.status(403).json({ success: false, message: 'PIN is required. Please use the PIN entry.' });
        }

        const user = await User.findById(studentId);
        if (!user || !user.isActive) return res.status(403).json({ success: false, message: 'Your account is inactive.' });

        // ── IST helpers ───────────────────────────────────────────────────
        const getISTDate = () => {
            const d = new Date();
            const utc = d.getTime() + (d.getTimezoneOffset() * 60000);
            return new Date(utc + (3600000 * 5.5));
        };
        const now = getISTDate();

        // ── Attendance Time Window Check ──────────────────────────────────
        const directTimeCheck = await checkAttendanceTimeWindow(studentId, settings, now);
        if (!directTimeCheck.allowed) {
            return res.status(403).json({ success: false, message: directTimeCheck.message });
        }

        // ── Today (UTC midnight of IST date — matches admin query) ─────────
        const istYear = now.getFullYear();
        const istMonth = String(now.getMonth() + 1).padStart(2, '0');
        const istDay = String(now.getDate()).padStart(2, '0');
        const today = new Date(`${istYear}-${istMonth}-${istDay}`);

        const entryTime = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
        let attendance, message, type;

        // Check open session → mark exit
        const activeSession = await Attendance.findOne({
            student: studentId, status: 'present', exitTime: null, entryTime: { $ne: null }
        }).sort({ date: -1 });

        if (activeSession) {
            const entryParts = activeSession.entryTime.split(':');
            const entryDate = new Date(activeSession.date);
            entryDate.setHours(parseInt(entryParts[0]), parseInt(entryParts[1]), 0);
            const durationMins = Math.max(0, Math.round((now - entryDate) / 60000));

            const MIN_STAY = 10;
            if (durationMins < MIN_STAY) {
                const waitLeft = MIN_STAY - durationMins;
                return res.status(400).json({ success: false, message: `Please wait ${waitLeft} more minute${waitLeft > 1 ? 's' : ''} before marking exit. (Min stay: ${MIN_STAY} min)` });
            }
            activeSession.exitTime = entryTime;
            activeSession.duration = durationMins;
            activeSession.notes = `Manual Check-Out (Direct) — ${durationMins} min`;
            await activeSession.save();
            attendance = activeSession;
            message = `Goodbye, ${user.name}! Exit marked at ${entryTime} (${durationMins} min).`;
            type = 'exit';
        } else {
            const todayComplete = await Attendance.findOne({ student: studentId, date: today, status: 'present', exitTime: { $nin: [null, '', undefined] } });
            if (todayComplete) {
                return res.status(200).json({ success: true, message: 'Attendance already completed for today.', type: 'already_marked', attendance: todayComplete });
            }
            const existing = await Attendance.findOne({ student: studentId, date: today });
            if (existing) {
                existing.entryTime = entryTime; existing.status = 'present';
                existing.notes = 'Manual Check-In (Direct)'; existing.markedBy = studentId;
                existing.selfMarked = true;
                await existing.save(); attendance = existing;
            } else {
                attendance = await Attendance.create({
                    student: studentId, date: today, status: 'present',
                    entryTime, notes: 'Manual Check-In (Direct)', markedBy: studentId, selfMarked: true, duration: 0
                });
            }
            message = `Welcome, ${user.name}! Entry marked at ${entryTime}.`;
            type = 'entry';
            try {
                const { updateStreakAndXP } = require('./engagementController');
                await updateStreakAndXP(studentId, 50, 'attendance');
            } catch (err) {
                console.error('Error updating streak on direct check-in:', err);
            }
        }

        res.status(200).json({ success: true, message, type, attendance });
    } catch (error) {
        console.error('Direct Attendance Error:', error);
        res.status(500).json({ success: false, message: 'Server error', error: error.message });
    }
};

// ==========================================
// 24. GET PENDING FEEDBACK
// ==========================================
exports.getPendingFeedback = async (req, res) => {
    try {
        const Request = require('../models/Request');
        const pendingRequest = await Request.findOne({
            student: req.user._id,
            status: { $in: ['approved', 'rejected'] },
            rating: { $eq: null },
            isRatingDismissed: { $ne: true }
        }).sort({ updatedAt: -1 });

        res.status(200).json({
            success: true,
            request: pendingRequest || null
        });
    } catch (error) {
        console.error('Get Pending Feedback Error:', error);
        res.status(500).json({
            success: false,
            message: 'Error fetching pending feedback'
        });
    }
};

// ==========================================
// 25. SUBMIT REQUEST FEEDBACK
// ==========================================
exports.submitFeedback = async (req, res) => {
    try {
        console.log('Received feedback submission for:', req.params.id, 'with body:', req.body);
        const Request = require('../models/Request');
        const { rating, feedback, dismissed } = req.body;
        const request = await Request.findOne({
            _id: req.params.id,
            student: req.user._id
        });

        if (!request) {
            return res.status(404).json({ success: false, message: 'Request not found' });
        }

        if (dismissed) {
            request.isRatingDismissed = true;
        } else {
            request.rating = rating;
            request.ratingFeedback = feedback;
        }

        await request.save();

        res.status(200).json({
            success: true,
            message: 'Feedback submitted successfully'
        });
    } catch (error) {
        console.error('Submit Feedback Error:', error);
        res.status(500).json({
            success: false,
            message: 'Error submitting feedback'
        });
    }
};

// ─────────────────────────────────────────────────────────────
// APP PIN MANAGEMENT
// ─────────────────────────────────────────────────────────────
const bcrypt = require('bcryptjs');

// @desc    Set or update app PIN
// @route   POST /api/student/pin/set
exports.setPin = async (req, res) => {
    try {
        const { pin, currentPassword } = req.body;

        if (!pin || !/^\d{4,6}$/.test(String(pin))) {
            return res.status(400).json({ success: false, message: 'PIN must be 4 to 6 digits' });
        }

        // Require current password to enable/change PIN (security gate)
        const user = await User.findById(req.user.id).select('+password +appPin');
        const isMatch = await user.comparePassword(currentPassword);
        if (!isMatch) {
            return res.status(401).json({ success: false, message: 'Incorrect current password' });
        }

        const salt = await bcrypt.genSalt(10);
        user.appPin = await bcrypt.hash(String(pin), salt);
        user.appPinEnabled = true;
        user.appPinLength = String(pin).length;
        await user.save();

        res.status(200).json({ success: true, message: 'App PIN set successfully', appPinEnabled: true, appPinLength: user.appPinLength });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Server error', error: error.message });
    }
};

// @desc    Remove / disable app PIN
// @route   DELETE /api/student/pin
exports.removePin = async (req, res) => {
    try {
        const user = await User.findById(req.user.id).select('+password');
        const { currentPassword } = req.body;

        const isMatch = await user.comparePassword(currentPassword);
        if (!isMatch) {
            return res.status(401).json({ success: false, message: 'Incorrect current password' });
        }

        user.appPin = null;
        user.appPinEnabled = false;
        user.appPinLength = 4;
        await user.save();

        res.status(200).json({ success: true, message: 'App PIN removed successfully', appPinEnabled: false });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Server error', error: error.message });
    }
};

// @desc    Get PIN status (enabled or not)
// @route   GET /api/student/pin/status
exports.getPinStatus = async (req, res) => {
    try {
        const user = await User.findById(req.user.id).select('appPinEnabled appPinLength');
        res.status(200).json({ success: true, appPinEnabled: user.appPinEnabled, appPinLength: user.appPinLength || 4 });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Server error', error: error.message });
    }
};

// @desc    Verify app PIN (for lock-screen unlock — no password needed)
// @route   POST /api/student/pin/verify
exports.verifyPin = async (req, res) => {
    try {
        const { pin } = req.body;
        if (!pin || !/^\d{4,6}$/.test(String(pin))) {
            return res.status(400).json({ success: false, message: 'Invalid PIN format' });
        }
        const user = await User.findById(req.user.id).select('+appPin appPinEnabled');
        if (!user.appPinEnabled || !user.appPin) {
            return res.status(400).json({ success: false, message: 'PIN not enabled' });
        }
        const match = await user.comparePin(pin);
        if (!match) {
            return res.status(401).json({ success: false, message: 'Incorrect PIN' });
        }
        res.status(200).json({ success: true });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Server error', error: error.message });
    }
};
