import { useMemo, useState } from 'react';
import { Armchair, CalendarClock, ChevronRight, IdCard, Phone, Users } from 'lucide-react';
import IDCard from '../../components/dashboard/IDCard';
import api, { BASE_URL } from '../../utils/api';
import { Dialog, Facts, Feedback, Heading, List, Results, SearchBox, Select, Stats, Submit, Tag, useAction, useRecords } from './StaffUI';
import { dateLabel, matches, studentRoster } from './staffData';

function StudentName({ student }) {
    const [failed, setFailed] = useState(false);
    const photo = student.profileImage;
    return <div className="sa-identity">
        <span>{photo && !failed ? <img src={photo.startsWith('http') ? photo : BASE_URL + photo}
            alt="" onError={() => setFailed(true)} /> : student.name?.slice(0, 1)}</span>
        <div><strong>{student.name}</strong><small>{student.studentId || student.admissionNumber || student.email}</small></div>
    </div>;
}

function StudentDetails({ entry, close, reload, action }) {
    const [confirm, setConfirm] = useState(false);
    const { student, desks, shift, floor, room } = entry;
    return <Dialog title={confirm ? 'Request inactivation' : 'Student details'} close={close} action={action}>
        <StudentName student={student} />
        <Facts items={[
            ['Seat', desks], ['Location', [floor, room].filter(Boolean).join(' · ')], ['Shift', shift],
            ['Student type', student.studentType === 'waitingList' ? 'Waiting list' : student.studentType === 'walkin' ? 'Walk-in' : 'Regular'],
            ['Mobile', student.mobile && <a href={'tel:' + student.mobile}>{student.mobile}</a>],
            ['Email', student.email], ['Address', student.address], ['Guardian', student.fatherName],
            ['Joined', dateLabel(student.admissionDate || student.createdAt)],
            ['App session', student.isLoggedIn ? 'Signed in' : 'Signed out'],
            ['Mock test credits', student.mockTestCredits],
        ]} />
        {confirm ? <>
            <p>This makes the student inactive and releases their seat while the administrator reviews the request.</p>
            <Submit action={action} danger label="Confirm inactivation" onClick={() => action.run(
                () => api.post('/admin/students/' + student._id + '/inactivate-request'),
                data => { close(); reload(); return data.message || 'Request submitted.'; }
            )} />
        </> : student.inactivationStatus === 'awaited' ? <Tag tone="warn">Pending review</Tag> :
            <button className="sa-btn sa-danger-outline" onClick={() => setConfirm(true)}>Request inactivation</button>}
    </Dialog>;
}

export default function Students({ cards }) {
    const source = useRecords('/admin/students');
    const floors = useRecords('/admin/floors');
    const action = useAction();
    const [query, setQuery] = useState('');
    const [shift, setShift] = useState('');
    const [ac, setAc] = useState('');
    const [selected, select] = useState(null);
    const [sort, setSort] = useState('name');
    const roster = useMemo(() => studentRoster(source.data?.students || [], floors.data?.floors || []), [source.data, floors.data]);
    const shifts = [...new Set(roster.flatMap(entry => entry.shiftNames))];
    const rows = roster.filter(entry => {
        const s = entry.student;
        return (!shift || entry.shiftNames.includes(shift)) && (!ac || (ac === 'ac' ? entry.hasAc : !entry.hasAc)) &&
            matches(query, s.name, s.studentId, s._id?.slice(-8), s.studentType === 'waitingList' ? 'waiting list waitlist queue' : '', s.admissionNumber, s.rollNo, s.email, s.mobile, entry.desks,
                s.studentType, s.tempAssignments?.map(t => t.seat?.number || t.seatNumber));
    }).sort((a, b) => sort === 'recent' ? new Date(b.student.createdAt) - new Date(a.student.createdAt) :
        String(sort === 'seat' ? a.desks : a.student.name).localeCompare(String(sort === 'seat' ? b.desks : b.student.name), 'en', { numeric: true }));
    const reload = () => { source.reload(); floors.reload(); };
    return <>
        <Heading title={cards ? 'Student ID cards' : 'Students'} source={{ ...source, reload }}
            text={cards ? 'Open a card to view both sides or download a copy.' : 'Look up active students and their library assignments.'} />
        <Feedback action={action} />
        {floors.error && <p className="sa-error" role="alert">The floor plan couldn’t load. Some seat details may be missing.</p>}
        <Results source={{ ...source, loading: source.loading || floors.loading }}>
            <Stats items={[
                ['Active students', roster.length, Users],
                ['Assigned seats', roster.filter(r => r.seatNumber != null).length, Armchair],
                ['Waiting list', roster.filter(r => r.student.studentType === 'waitingList').length, CalendarClock],
            ]} />
            <section className="sa-panel">
                <div className="sa-tools">
                    <SearchBox value={query} set={setQuery} placeholder="Name, mobile, ID or seat" />
                    <Select label="Shift" value={shift} set={setShift} options={[[ '', 'All shifts'], ...shifts.map(s => [s, s])]} />
                    <Select label="Room type" value={ac} set={setAc} options={[[ '', 'All rooms'], ['ac', 'AC'], ['other', 'Non-AC']]} />
                    <Select label="Sort students" value={sort} set={setSort} options={[['name', 'Name A–Z'], ['seat', 'Seat number'], ['recent', 'Newest first']]} />
                </div>
                <List rows={rows} reset={[query, shift, ac, sort].join('|')} className={cards ? 'sa-cards' : ''} render={entry => {
                    const s = entry.student;
                    return <div key={s._id} className={cards ? 'sa-id-entry' : 'sa-row'}>
                        <StudentName student={s} />
                        <div><b>{entry.seatNumber != null ? 'Seat ' + entry.desks : s.studentType === 'waitingList' ? 'Waiting list' : 'Unassigned'}</b>
                            <small>{entry.shift || entry.room}{s.isTemporary && ' · Temporary'}</small></div>
                        {s.mobile ? <a className="sa-phone" href={'tel:' + s.mobile}><Phone />{s.mobile}</a> : <span>—</span>}
                        <button className="sa-btn" onClick={() => select(entry)}>{cards ? <><IdCard />View ID</> : <>Details<ChevronRight /></>}</button>
                    </div>;
                }} />
            </section>
        </Results>
        {selected && (cards ? <IDCard student={{
            ...selected.student, seatNumber: selected.seatNumber, roomId: selected.roomId,
            isTemporary: Boolean(selected.student.isTemporary || selected.student.isTemporarySeat || selected.student.tempAssignments?.length),
        }} onClose={() => select(null)} /> : <StudentDetails entry={selected} close={() => select(null)} reload={reload} action={action} />)}
    </>;
}
