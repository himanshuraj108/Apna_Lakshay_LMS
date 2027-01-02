import AttendanceManagement from '../admin/AttendanceManagement';
import { Heading } from './StaffUI';

export default function Attendance() {
    return <>
        <Heading title="Attendance" text="Tap a switch to mark attendance. Student check-ins are locked." />
        <AttendanceManagement />
    </>;
}
