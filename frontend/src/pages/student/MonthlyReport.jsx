import { Panel, Select, Metrics, Badge, Empty, Results, shortDate } from '../../components/portal/WorkspaceUI';
import { Download, CalendarDays, CalendarCheck, Clock, Trophy } from 'lucide-react';
import { PageHeading } from '../../components/portal/StudentWorkspace';
import { StudentLoading } from '../../components/portal/StudentLoading';
import { useState, useEffect } from 'react';
import api from '../../utils/api';

const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];

const generatePDF = async (r) => {
    const { jsPDF } = await import('jspdf');
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    const W = 210;
    const YELLOW = [250, 204, 21];
    const BLACK  = [10, 10, 10];
    const WHITE  = [255, 255, 255];
    const LGRAY  = [180, 180, 180];
    const BGRAY  = [248, 248, 248];
    doc.setFillColor(...BLACK); doc.rect(0, 0, W, 56, 'F');
    doc.setFillColor(...YELLOW); doc.rect(0, 0, 6, 56, 'F');
    doc.setTextColor(...WHITE); doc.setFont('helvetica', 'bold'); doc.setFontSize(20); doc.text('APNA LAKSHAY', 16, 20);
    doc.setTextColor(...YELLOW); doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.text('LIBRARY MANAGEMENT SYSTEM', 16, 28);
    doc.setFillColor(...YELLOW); doc.rect(16, 34, 54, 8, 'F');
    doc.setTextColor(...BLACK); doc.setFont('helvetica', 'bold'); doc.setFontSize(7.5); doc.text('MONTHLY PERFORMANCE REPORT', 43, 39.6, { align: 'center' });
    doc.setFillColor(...WHITE); doc.rect(0, 56, W, 24, 'F');
    doc.setTextColor(...LGRAY); doc.setFont('helvetica', 'normal'); doc.setFontSize(7); doc.text('STUDENT NAME', 14, 63);
    doc.setTextColor(...BLACK); doc.setFont('helvetica', 'bold'); doc.setFontSize(10); doc.text(r.student.name, 14, 70);
    doc.setTextColor(...LGRAY); doc.setFont('helvetica', 'normal'); doc.setFontSize(7); doc.text('REPORT PERIOD', W - 14, 63, { align: 'right' });
    doc.setTextColor(...BLACK); doc.setFont('helvetica', 'bold'); doc.setFontSize(10); doc.text(`${r.monthName} ${r.year}`, W - 14, 70, { align: 'right' });
    doc.setFillColor(...YELLOW); doc.rect(0, 80, W, 40, 'F');
    const stats = [
        { label: 'ATTENDANCE', value: `${r.percentage}%` },
        { label: 'DAYS PRESENT', value: `${r.presentDays}/${r.totalDays}` },
        { label: 'STUDY HOURS', value: `${r.totalStudyHours}h ${r.totalStudyMins}m` },
        { label: 'OVERALL RANK', value: r.rank ? `#${r.rank}` : 'N/A' },
    ];
    const colW = W / 4;
    stats.forEach((s, i) => {
        const cx = i * colW + colW / 2;
        doc.setTextColor(...BLACK); doc.setFont('helvetica', 'normal'); doc.setFontSize(6.5); doc.text(s.label, cx, 90, { align: 'center' });
        doc.setFont('helvetica', 'bold'); doc.setFontSize(16); doc.text(s.value, cx, 112, { align: 'center' });
    });
    const feeY = 126;
    doc.setFillColor(...BGRAY); doc.rect(0, feeY, W, 18, 'F');
    doc.setFillColor(...YELLOW); doc.rect(0, feeY, 4, 18, 'F');
    doc.setTextColor(...LGRAY); doc.setFont('helvetica', 'normal'); doc.setFontSize(7); doc.text('FEE STATUS', 14, feeY + 6);
    doc.setTextColor(...BLACK); doc.setFont('helvetica', 'bold'); doc.setFontSize(9.5);
    if (r.fee) { doc.text(`\u20b9${r.fee.amount} \u2014 ${r.fee.status.toUpperCase()}`, 14, feeY + 14); }
    else { doc.text('No fee record for this month', 14, feeY + 14); }
    const tableY = 152;
    doc.setFillColor(...BLACK); doc.rect(0, tableY, W, 10, 'F');
    doc.setFillColor(...YELLOW); doc.rect(0, tableY, 4, 10, 'F');
    doc.setTextColor(...WHITE); doc.setFont('helvetica', 'bold'); doc.setFontSize(8); doc.text('DAILY ATTENDANCE BREAKDOWN', 14, tableY + 7);
    const cols = [{ label: 'DATE', x: 14 }, { label: 'STATUS', x: 70 }, { label: 'ENTRY', x: 110 }, { label: 'EXIT', x: 145 }, { label: 'HOURS', x: 175 }];
    let rowY = tableY + 16;
    cols.forEach(c => { doc.setTextColor(...LGRAY); doc.setFont('helvetica', 'normal'); doc.setFontSize(6.5); doc.text(c.label, c.x, rowY); });
    rowY += 5;
    const maxRows = Math.min(r.dailyBreakdown.length, 20);
    r.dailyBreakdown.slice(0, maxRows).forEach((day, i) => {
        const y = rowY + i * 9;
        if (i % 2 === 0) { doc.setFillColor(252, 252, 252); doc.rect(0, y - 5, W, 9, 'F'); }
        doc.setFillColor(...YELLOW); doc.rect(0, y - 5, 4, 9, 'F');
        const d = new Date(day.date);
        const dateStr = d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
        const hrs = Math.floor((day.durationMins || 0) / 60);
        const mins = (day.durationMins || 0) % 60;
        const isAttendedHoliday = day.status === 'holiday' && !!day.entryTime;
        const isNeutralHoliday = day.status === 'holiday' && !day.entryTime;
        const statusColor = (day.status === 'present' || isAttendedHoliday)
            ? [22, 163, 74]
            : isNeutralHoliday
                ? [217, 119, 6]
                : [239, 68, 68];
        const statusLabel = isAttendedHoliday
            ? 'PRESENT'
            : isNeutralHoliday
                ? 'HOLIDAY'
                : day.status.toUpperCase();
        doc.setTextColor(40, 40, 40); doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.text(dateStr, cols[0].x, y);
        doc.setTextColor(...statusColor); doc.setFont('helvetica', 'bold'); doc.text(statusLabel, cols[1].x, y);
        doc.setTextColor(40, 40, 40); doc.setFont('helvetica', 'normal');
        doc.text(day.entryTime || '\u2014', cols[2].x, y);
        doc.text(day.exitTime  || '\u2014', cols[3].x, y);
        doc.text(day.durationMins > 0 ? `${hrs}h ${mins}m` : '\u2014', cols[4].x, y);
    });
    doc.setFillColor(...BLACK); doc.rect(0, 268, W, 29, 'F');
    doc.setFillColor(...YELLOW); doc.rect(0, 268, W, 3, 'F');
    doc.setTextColor(...WHITE); doc.setFont('helvetica', 'bold'); doc.setFontSize(8.5); doc.text('Apna Lakshay Library \u2014 Monthly Performance Report', W / 2, 280, { align: 'center' });
    doc.setTextColor(...LGRAY); doc.setFont('helvetica', 'normal'); doc.setFontSize(7);
    doc.text(`Generated: ${new Date(r.generatedAt).toLocaleString('en-IN')}`, W / 2, 287, { align: 'center' });
    doc.text(`\u00a9 ${new Date().getFullYear()} Apna Lakshay Library Management System`, W / 2, 293, { align: 'center' });
    doc.save(`Report_${r.monthName}_${r.year}_${r.student.name.replace(/\s/g, '_')}.pdf`);
};

const MonthlyReport = () => {
    const now = new Date();
    const [month, setMonth] = useState(now.getMonth() + 1);
    const [year, setYear]   = useState(now.getFullYear());
    const [report, setReport] = useState(null);
    const [loading, setLoading] = useState(false);
    const [downloading, setDownloading] = useState(false);
    const [error, setError] = useState(null);

    useEffect(() => { fetchReport(); }, [month, year]);

    const fetchReport = async () => {
        setLoading(true); setError(null);
        try {
            const res = await api.get(`/student/report?month=${month}&year=${year}`);
            setReport(res.data.report);
        } catch (e) {
            setError(e.response?.data?.message || 'Failed to load report');
        } finally { setLoading(false); }
    };

    const handleDownload = async () => {
        if (!report) return;
        setDownloading(true);
        try { await generatePDF(report); }
        catch (e) { console.error(e); }
        finally { setDownloading(false); }
    };

    const years = [];
    for (let y = now.getFullYear(); y >= now.getFullYear() - 2; y--) years.push(y);

    const days = report?.dailyBreakdown || [];
    return (
        <div className="al-page al-reading">
            <PageHeading>
                <button className="ws-primary" onClick={handleDownload} disabled={!report || downloading || loading || !!error}>
                    <Download />{downloading ? 'Generating…' : 'Download PDF'}
                </button>
            </PageHeading>
            <div className="ws-toolrow">
                <div className="ws-actions">
                    <Select label="Report month" value={month} onChange={value => setMonth(Number(value))}>
                        {MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
                    </Select>
                    <Select label="Report year" value={year} onChange={value => setYear(Number(value))}>
                        {years.map(y => <option key={y}>{y}</option>)}
                    </Select>
                </div>
                {!loading && !error && report && <div className="ws-pair">Monthly fee
                    {report.fee ? <><b>₹{report.fee.amount}</b>
                        <Badge tone={report.fee.status === 'paid' ? 'good' : 'warn'}>{report.fee.status}</Badge></> : <Badge>No record</Badge>}
                </div>}
            </div>
            {loading ? <StudentLoading inline /> : error || !report ?
                <Panel><Empty icon={CalendarDays} title="Report unavailable">{error || 'Try a different month.'}</Empty></Panel> :
                <>
                    <Metrics items={[
                        ['Attendance', report.percentage + '%', CalendarCheck],
                        ['Days present', report.presentDays + ' / ' + report.totalDays, CalendarDays],
                        ['Study time', report.totalStudyHours + 'h ' + report.totalStudyMins + 'm', Clock],
                        ['Overall rank', report.rank ? '#' + report.rank : '—', Trophy],
                    ]} />
                    <Panel title={report.monthName + ' ' + report.year} actions={<Badge>{days.length} records</Badge>}>
                        {!days.length ? <Empty title="No visits this month" /> :
                            <Results key={month + '-' + year} rows={days}>{rows =>
                                <table className="ws-table adapt ws-log">
                                    <thead><tr><th>Date</th><th>Status</th><th>Check-in</th><th>Check-out</th><th>Study time</th></tr></thead>
                                    <tbody>{rows.map(day => {
                                        const holiday = day.status === 'holiday' && !day.entryTime;
                                        const present = day.status === 'present' || (day.status === 'holiday' && !!day.entryTime);
                                        return <tr key={day.date}>
                                            <td><b>{shortDate(day.date)}</b></td>
                                            <td><Badge tone={holiday ? 'warn' : present ? 'good' : 'bad'}>{holiday ? 'Holiday' : present ? 'Present' : 'Absent'}</Badge></td>
                                            <td data-label="Check-in">{day.entryTime || '—'}</td><td data-label="Check-out">{day.exitTime || '—'}</td>
                                            <td data-label="Duration">{day.durationMins ? Math.floor(day.durationMins / 60) + 'h ' + day.durationMins % 60 + 'm' : '—'}</td>
                                        </tr>;
                                    })}</tbody>
                                </table>
                            }</Results>}
                    </Panel>
                </>}
        </div>
    );
};

export default MonthlyReport;
