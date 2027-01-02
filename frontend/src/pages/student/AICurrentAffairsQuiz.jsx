import { Sparkles } from 'lucide-react';
import { StudentLoading } from '../../components/portal/StudentLoading';
import { useState } from 'react';
import { IoCheckmarkCircleOutline } from 'react-icons/io5';
import api from '../../utils/api';
import FormattedQuizText from '../../components/common/QuizTextFormatter';
import Bulletin from '../../components/portal/Bulletin';

const AICurrentAffairsQuiz = () => {
    const [quizzes, setQuizzes] = useState({});         // articleId -> { loading, questions, answers, revealed }
    const [openQuiz, setOpenQuiz] = useState(null);

    const handleQuiz = async (article) => {
        const id = article.id || article.link;
        if (quizzes[id]?.questions && !quizzes[id].error) {
            setOpenQuiz(openQuiz === id ? null : id);
            return;
        }
        setQuizzes(q => ({ ...q, [id]: { loading: true, questions: null, answers: {}, revealed: {} } }));
        setOpenQuiz(id);
        try {
            const res = await api.post('/student/ai/quiz-from-article', {
                title: article.title,
                source: article.source,
                category: article.categoryName,
            });
            setQuizzes(q => ({ ...q, [id]: { loading: false, questions: res.data.questions, answers: {}, revealed: {} } }));
        } catch {
            setQuizzes(q => ({ ...q, [id]: { loading: false, questions: [], error: 'Failed to generate quiz.' } }));
        }
    };

    const handleAnswer = (id, qi, letter) => {
        setQuizzes(q => ({
            ...q,
            [id]: { ...q[id], answers: { ...q[id].answers, [qi]: letter }, revealed: { ...q[id].revealed, [qi]: true } }
        }));
    };

    return <Bulletin renderQuiz={article => {
        const id = article.id || article.link;
        const quiz = quizzes[id];
        const opened = openQuiz === id;
        return <div className="mt-4">
            <button className="ws-btn" onClick={() => handleQuiz(article)} aria-expanded={opened} disabled={quiz?.loading}>
                <Sparkles />{opened ? 'Hide quiz' : 'Quiz me'}
            </button>
            {opened && <div className="ws-questions">
                {quiz?.loading && <StudentLoading inline variant="compact" message="Generating questions…" />}
                {quiz?.error && <p role="alert">{quiz.error} <button className="ws-link" onClick={() => handleQuiz(article)}>Try again</button></p>}
                {quiz?.questions?.map((q, qi) => (
                    <div key={qi} className="mb-4 last:mb-0">
                        <div className="text-base font-bold mb-3 leading-relaxed" style={{ color: '#11131e' }}>
                            <span className="mr-1">Q{qi + 1}.</span>
                            <FormattedQuizText text={q.question} />
                        </div>
                        <div className="grid grid-cols-1 gap-1">
                            {q.options.map((opt, oi) => {
                                const letter = opt.charAt(0);
                                const isCorrect = letter === q.answer;
                                const isSelected = quiz.answers[qi] === letter;
                                const revealed = quiz.revealed[qi];
                                return (
                                    <button key={oi}
                                        onClick={() => handleAnswer(id, qi, letter)}
                                        className="text-left px-4 py-3 rounded-lg text-sm font-semibold border transition-all"
                                        style={{
                                            background: !revealed ? (isSelected ? 'rgba(251,83,14,0.08)' : 'white')
                                                : isCorrect ? 'rgba(16,185,129,0.08)' : (isSelected ? 'rgba(239,68,68,0.08)' : 'white'),
                                            borderColor: !revealed ? (isSelected ? 'rgba(251,83,14,0.4)' : '#d9dae0')
                                                : isCorrect ? 'rgba(16,185,129,0.4)' : (isSelected ? 'rgba(239,68,68,0.4)' : '#d9dae0'),
                                            color: !revealed ? (isSelected ? '#c43c06' : '#11131e')
                                                : isCorrect ? '#059669' : (isSelected ? '#dc2626' : '#11131e'),
                                        }}>
                                        <FormattedQuizText text={opt} />
                                    </button>
                                );
                            })}
                        </div>
                        {quiz.revealed[qi] && q.explanation && (
                            <div className="mt-2 text-sm rounded-lg px-3 py-2 flex items-start gap-1.5 leading-relaxed"
                                style={{ color: '#575b67', background: '#FFFFFF', border: '1.5px solid #d9dae0' }}>
                                <IoCheckmarkCircleOutline size={12} className="flex-shrink-0 mt-0.5" style={{ color: '#059669' }} />
                                <FormattedQuizText text={q.explanation} />
                            </div>
                        )}
                    </div>
                ))}
            </div>}
        </div>;
    }} />;
    };

    export default AICurrentAffairsQuiz;
