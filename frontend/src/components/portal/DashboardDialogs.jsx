import { Link } from 'react-router-dom';
import { Armchair, Bell, CalendarDays, ChevronRight, Gift, Languages, Wallet, Zap } from 'lucide-react';
import FormattedQuizText from '../common/QuizTextFormatter';
import { StudentDialog, Busy, Details, Language } from './StudentDialog';
import { StudentLoading } from './StudentLoading';
import { shortDate } from './WorkspaceUI';

export function FeeReminder({ reminder, pay, close }) {
    return <StudentDialog title="Fee reminder" icon={Wallet} onClose={close} size="small"
        footer={<>
            <button className="sd-btn" onClick={close}>{pay ? 'Later' : 'Got it'}</button>
            {pay && <Link className="sd-btn primary" to="/student/fees?pay=now" onClick={close}>Pay now</Link>}
        </>}>
        <p>{reminder.message}</p>
        <Details rows={[[ 'Amount due', '₹' + reminder.amount ]]} />
    </StudentDialog>;
}

export function OccupyDesk({ shift, seats, loading, error, busy, occupy, close }) {
    const available = seats.filter(s => s.isAvailable);
    return <StudentDialog title="Choose a desk" description={shift || 'Select a free desk for today’s session.'}
        icon={Armchair} onClose={close} busy={!!busy} footer={!busy && <Link to="/student/find-seat" onClick={close} className="sd-btn">Seat map and booking</Link>}>
        {error && <p className="sd-error" role="alert">{error}</p>}
        {loading ? <StudentLoading inline variant="map" /> : !available.length ?
            <p className="sd-box">No desks are free for this shift. Check another time on the seat map.</p> :
            <div>{available.map(s => {
                const id = s.seatId || s.seat?._id;
                const room = s.room || s.seat?.room;
                const floor = s.floor || s.seat?.floor;
                return <div className="sd-line" key={id}>
                    <div><b>Seat {s.seatNumber || s.seat?.number}</b>
                        <small>{[room?.name || room, floor?.name || floor, s.status === 'absent_today' ? 'Absent today' : 'Vacant'].filter(Boolean).join(' · ')}</small>
                    </div>
                    <button className="sd-btn primary" disabled={!!busy} onClick={() => occupy(id)}>{busy === id ? <Busy>Saving…</Busy> : 'Occupy'}</button>
                </div>;
            })}</div>}
    </StudentDialog>;
}

function closure(holiday, time) {
    if (holiday.isTentative) return 'Closure not confirmed';
    return holiday.isPartial ? time(holiday.startTime) + ' – ' + time(holiday.endTime) : 'Closed all day';
}

export function HolidayNotice({ groups, acknowledge, later, time, percentage }) {
    return <StudentDialog title="Library holidays" description="Changes to your usual study hours" icon={CalendarDays}
        footer={<>
            <button className="sd-btn" onClick={later}>Remind me later</button>
            <button className="sd-btn primary" onClick={acknowledge}>Got it</button>
        </>}>
        {groups.map(item => <section className="sd-stack" key={item.key}>
            <div className="sd-box">
                <h3 className="sd-heading">{item.name}</h3>
                <p>{item.dates.map(shortDate).join(' · ')}</p><b>{closure(item, time)}</b>
            </div>
            {item.description && item.description.split('---').map((part, i) =>
                <p key={i} className="sd-copy" lang={i ? 'hi' : 'en'}>{part.trim()}</p>)}
        </section>)}
        <details><summary className="sd-label cursor-pointer">How holidays affect attendance</summary>
            <p className="sd-sub">Missing a declared holiday won’t lower your attendance{percentage != null ? ' (' + percentage + '%)' : ''}. A check-in still counts as present.</p>
            <p className="sd-sub" lang="hi">घोषित अवकाश के दिन अनुपस्थित रहने से आपकी उपस्थिति नहीं घटेगी। चेक-इन करने पर उपस्थिति दर्ज होगी।</p>
        </details>
    </StudentDialog>;
}

export function HolidayList({ year, setYear, years, filter, setFilter, items, counts, close, time, today }) {
    return <StudentDialog title="Holiday calendar" icon={CalendarDays} onClose={close} description="Library closures and changes to opening hours">
        <div className="sd-row">
            <div className="sd-switch">{['All','Upcoming','Past'].map((item, i) => <button key={item}
                aria-pressed={filter === item.toLowerCase()} onClick={() => setFilter(item.toLowerCase())}>{item} ({counts[i]})</button>)}</div>
            <label>Year<select aria-label="Holiday year" value={year} onChange={e => setYear(Number(e.target.value))}>
                {years.map(y => <option key={y}>{y}</option>)}
            </select></label>
        </div>
        <details className="sd-box"><summary className="sd-label cursor-pointer">Tentative dates may change</summary>
            <p>Only a confirmed library notice changes opening hours. Check for a separate announcement before planning your visit.</p>
            <p lang="hi">संभावित तिथियाँ बदल सकती हैं। आने से पहले पुस्तकालय की आधिकारिक सूचना ज़रूर देखें।</p>
        </details>
        <div>{!items.length && <p className="sd-sub">No holidays in this period.</p>}
            {items.map(h => <div key={h._id || h.date} className="sd-line">
                <div><b>{h.name}</b><small>{h.dateIST === today && 'Today · '}{shortDate(h.dateIST || h.date)}</small>
                    {h.isTentative && <small>{h.description}</small>}</div>
                <span className="sd-sub">{closure(h,time)}</span>
            </div>)}
        </div>
    </StudentDialog>;
}

export function BulletinDialog({ update, lang, language, close }) {
    const hi = lang === 'hi';
    const perks = hi ? [
        ['मासिक फीस में छूट','सफल रेफरल पर दोनों विद्यार्थियों को तय अवधि तक छूट मिलेगी।'],
        ['लक्ष्य कॉइन्स','रेफरल, क्विज़ और नियमित उपस्थिति से कॉइन्स कमाएँ।'],
        ['AI क्रेडिट्स','कॉइन्स से पढ़ाई के लिए अतिरिक्त AI क्रेडिट्स पाएँ।'],
        ['वॉलेट','अपने रेफरल और लेनदेन का विवरण देखें।'],
    ] : [
        ['Monthly fee discounts','You and your friend can receive a discount for the period set by the library.'],
        ['Lakshay coins','Earn coins through referrals, daily quizzes and regular attendance.'],
        ['AI credits','Redeem coins for extra study planning, note summaries and doubt solving.'],
        ['Wallet history','Track your referrals and see where your coins went.'],
    ];
    return <StudentDialog icon={update ? Bell : Gift} onClose={close}
        title={update ? hi ? 'पुस्तकालय सूचना' : 'Library update' : hi ? 'रेफरल पुरस्कार' : 'Referral rewards'}
        description={!update && (hi ? 'जल्द आ रहा है' : 'Coming soon')}
        footer={<button className="sd-btn primary" onClick={close}>{hi ? 'ठीक है' : 'Got it'}</button>}>
        <Language value={lang} onChange={language} />
        {update ? <div lang={lang} className="sd-stack"><h3 className="sd-heading">{hi ? update.titleHi : update.titleEn}</h3>
            <p className="sd-copy">{hi ? update.contentHi : update.contentEn}</p></div> :
            <div lang={lang}>{perks.map(([title, text]) => <div className="sd-line" key={title}><div><b>{title}</b><small>{text}</small></div></div>)}</div>}
    </StudentDialog>;
}

export function ChooseLanguage({ start, close }) {
    return <StudentDialog title="Daily challenge" icon={Languages} description="Choose a language for today’s questions." onClose={close} size="small">
        {['en','hi'].map(code => <button key={code} className="sd-choice" lang={code} onClick={() => start(code)}>
            <span>{code === 'en' ? 'EN' : 'हि'}</span>{code === 'en' ? 'English' : 'हिन्दी'}<ChevronRight />
        </button>)}
    </StudentDialog>;
}

export function Challenge({ quiz, attempt, review, index, go, answers, select, close, lang, language, exam, error, busy, submit }) {
    const q = quiz.questions?.[index];
    if (!q) return <StudentDialog title="Daily challenge" onClose={close}>
        <p role="alert">There are no questions available right now.</p>
    </StudentDialog>;
    const solution = attempt?.questionsWithSolutions?.[index] || q;
    const hi = lang === 'hi';
    const translated = q.options_hi?.length ? q.options_hi : solution.options_hi;
    const options = hi && translated?.length ? translated : q.options;
    const explanation = (hi && (solution.explanation_hi || q.explanation_hi)) || solution.explanation || q.explanation;
    const last = index === quiz.questions.length - 1;
    return <StudentDialog title={review ? 'Review challenge' : 'Daily challenge'} description={[exam,quiz.date].filter(Boolean).join(' · ')}
        size="wide" bodyKey={index} icon={Zap} busy={busy} onClose={close} footer={<>
            <button className="sd-btn" disabled={busy || !index} onClick={() => go(index - 1)}>Previous</button>
            <button className="sd-btn primary" disabled={busy} onClick={!last ? () => go(index + 1) : review ? close : submit}>
                {busy ? <Busy>Submitting…</Busy> : !last ? 'Next' : review ? 'Done' : 'Submit answers'}
            </button>
        </>}>
        <div className="sd-row">
            <b>Question {index + 1} of {quiz.questions.length}{q.subject && ' · ' + q.subject}</b>
            <Language value={lang} onChange={language} />
        </div>
        <div className="sd-heading" lang={lang}><FormattedQuizText text={(hi && (q.question_hi || solution.question_hi)) || q.question} /></div>
        <div className="sd-stack" role="group" aria-label="Answers" lang={lang}>
            {options.map((option, i) => {
                const selected = answers[index] === i;
                const correct = review && i === solution.correct;
                return <button className={'sd-choice' + (correct ? ' good' : review && selected ? ' bad' : '')} aria-pressed={selected}
                    aria-disabled={review || busy} key={i} onClick={() => { if (!review && !busy) select(i); }}>
                    <span>{String.fromCharCode(65 + i)}</span>
                    <div><FormattedQuizText text={option} />
                        {review && (selected || correct) && <small>{correct ? 'Correct answer' : 'Your answer'}{correct && selected ? ' · Your choice' : ''}</small>}
                    </div>
                </button>;
            })}
        </div>
        {review && explanation && <div className="sd-box" lang={lang}><b>{hi ? 'व्याख्या' : 'Explanation'}</b><FormattedQuizText text={explanation} /></div>}
        {error && <p className="sd-error" role="alert">{error}</p>}
    </StudentDialog>;
}
