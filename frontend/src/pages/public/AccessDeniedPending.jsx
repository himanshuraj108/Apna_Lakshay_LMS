import { Navigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import MembershipStatus from '../../components/student/MembershipStatus';
import { studentStatus } from '../../components/portal/studentStatus';

export default function AccessDeniedPending() {
    const { user } = useAuth();
    if (user.role !== 'student') return <Navigate to="/" replace />;
    const status = studentStatus(user);
    if (status === 'assigned') return <Navigate to="/student/seat" replace />;
    return <MembershipStatus status={status} />;
}
