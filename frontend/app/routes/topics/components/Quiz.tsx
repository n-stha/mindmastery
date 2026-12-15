import { useMemo, useState } from "react";
import { IconCheck, IconX } from "@tabler/icons-react";

import { generateMaterial, submitQuiz } from "../api";
import { useTopics } from "../context/TopicsContext";
import type { QuizOut, QuizResult } from "../types";

type Props = {
  topicId: string;
  onClose: () => void;
};

const Quiz = ({ topicId, onClose }: Props) => {
  const { refetchTopics } = useTopics();
  const [query, setQuery] = useState("");
  const [count, setCount] = useState(5);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [quiz, setQuiz] = useState<QuizOut | null>(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [result, setResult] = useState<QuizResult | null>(null);

  const sortedQuestions = useMemo(() => {
    if (!quiz) return [];
    return [...quiz.questions].sort((a, b) => a.position - b.position);
  }, [quiz]);

  const sortedResultQuestions = useMemo(() => {
    if (!result) return [];
    return [...result.questions].sort((a, b) => a.position - b.position);
  }, [result]);

  const handleGenerate = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    setIsGenerating(true);

    try {
      const response = await generateMaterial(topicId, {
        type: "quiz",
        query: query.trim() || null,
        count,
      });

      if (!response.quiz || response.quiz.questions.length === 0) {
        setError("No quiz questions were generated. Try adding files or adjusting your prompt.");
        return;
      }

      setQuiz(response.quiz);
      setCurrentIndex(0);
      setAnswers({});
      setResult(null);
    } catch {
      setError("Failed to generate quiz. Please try again.");
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSelectOption = (questionId: string, option: string) => {
    setAnswers((prev) => ({ ...prev, [questionId]: option }));
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!quiz || isSubmitting) return;

    setError(null);
    setIsSubmitting(true);

    try {
      const payload = {
        answers: sortedQuestions.map((q) => ({
          question_id: q.id,
          selected: answers[q.id] ?? "",
        })),
      };
      const quizResult = await submitQuiz(topicId, quiz.id, payload);
      setResult(quizResult);
      void refetchTopics();
    } catch {
      setError("Failed to submit quiz. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleReset = () => {
    setQuiz(null);
    setCurrentIndex(0);
    setAnswers({});
    setResult(null);
    setError(null);
  };

  const answeredCount = sortedQuestions.filter((q) => Boolean(answers[q.id])).length;
  const currentQuestion = sortedQuestions[currentIndex];
  const isFirstQuestion = currentIndex === 0;
  const isLastQuestion = currentIndex === sortedQuestions.length - 1;

  return (
    <div
      className="modal modal-open bg-base-300/60 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby="Quiz-title"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="modal-box w-11/12 max-w-5xl min-h-[70vh] max-h-[88vh] flex flex-col p-6 sm:p-8">
        <div className="flex items-center justify-between shrink-0">
          <h2 id="Quiz-title" className="text-xl font-semibold">
            Quiz
          </h2>

          <button
            type="button"
            className="btn btn-ghost btn-sm btn-square"
            aria-label="Close Quiz"
            onClick={onClose}
          >
            <IconX size={20} />
          </button>
        </div>

        {error && (
          <div role="alert" className="alert alert-error mt-4 text-sm shrink-0">
            <span>{error}</span>
          </div>
        )}

        {!quiz ? (
          <form onSubmit={handleGenerate} className="mt-8 flex flex-1 flex-col justify-between">
            <div className="mx-auto w-full max-w-xl space-y-6 my-auto">
              <div className="form-control">
                <label htmlFor="quiz-query" className="label">
                  <span className="label-text font-medium">Focus topic (optional)</span>
                </label>
                <input
                  id="quiz-query"
                  type="text"
                  maxLength={500}
                  placeholder="e.g. Core concepts, formulas, chapter 2..."
                  className="input input-bordered w-full"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  disabled={isGenerating}
                />
              </div>

              <div className="form-control">
                <label htmlFor="quiz-count" className="label">
                  <span className="label-text font-medium">Number of questions (1–15)</span>
                </label>
                <input
                  id="quiz-count"
                  type="number"
                  min={1}
                  max={15}
                  className="input input-bordered w-32"
                  value={count}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    if (!Number.isNaN(val)) {
                      setCount(Math.min(15, Math.max(1, val)));
                    }
                  }}
                  disabled={isGenerating}
                />
              </div>
            </div>

            <div className="modal-action shrink-0">
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={onClose}
                disabled={isGenerating}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="btn btn-primary btn-sm"
                disabled={isGenerating}
              >
                {isGenerating && <span className="loading loading-spinner loading-xs" />}
                {isGenerating ? "Generating..." : "Generate Quiz"}
              </button>
            </div>
          </form>
        ) : result ? (
          <div className="mt-4 flex flex-col min-h-0 flex-1">
            <div className="alert bg-base-200 border border-base-300 shrink-0 flex items-center justify-between">
              <div>
                <span className="font-semibold text-lg">
                  Score: {result.score} / {result.total}
                </span>
                <span className="ml-2 text-sm text-base-content/70">
                  ({result.total > 0 ? Math.round((result.score / result.total) * 100) : 0}%)
                </span>
              </div>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={handleReset}
              >
                New Quiz
              </button>
            </div>

            <div className="mt-4 space-y-4 overflow-y-auto pr-1 flex-1">
              {sortedResultQuestions.map((q, index) => (
                <div
                  key={q.question_id}
                  className="card bg-base-200 border border-base-300"
                >
                  <div className="card-body p-4 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-medium">
                        {index + 1}. {q.question}
                      </p>
                      <span
                        className={`badge badge-sm shrink-0 ${
                          q.is_correct ? "badge-success" : "badge-error"
                        }`}
                      >
                        {q.is_correct ? (
                          <span className="flex items-center gap-1">
                            <IconCheck size={12} /> Correct
                          </span>
                        ) : (
                          "Incorrect"
                        )}
                      </span>
                    </div>

                    <div className="text-sm space-y-1">
                      <p>
                        <span className="text-base-content/70">Your answer: </span>
                        <span className={q.is_correct ? "text-success font-medium" : "text-error font-medium"}>
                          {q.selected || "No answer selected"}
                        </span>
                      </p>
                      {!q.is_correct && (
                        <p>
                          <span className="text-base-content/70">Correct answer: </span>
                          <span className="text-success font-medium">{q.answer}</span>
                        </p>
                      )}
                      {q.explanation && (
                        <p className="text-base-content/80 bg-base-100 rounded p-2 mt-2">
                          {q.explanation}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="modal-action shrink-0">
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={onClose}
              >
                Done
              </button>
            </div>
          </div>
        ) : currentQuestion ? (
          <form onSubmit={handleSubmit} className="mt-4 flex flex-col min-h-0 flex-1 justify-between">
            <div className="space-y-3 shrink-0">
              <div className="flex items-center justify-between text-sm text-base-content/70">
                <span>
                  Question {currentIndex + 1} of {sortedQuestions.length} ({answeredCount} answered)
                </span>
                <button
                  type="button"
                  className="btn btn-ghost btn-xs"
                  onClick={handleReset}
                  disabled={isSubmitting}
                >
                  Start Over
                </button>
              </div>
              <progress
                className="progress progress-primary w-full"
                value={currentIndex + 1}
                max={sortedQuestions.length}
              />
            </div>

            <div className="my-6 flex flex-1 flex-col justify-center overflow-y-auto">
              <div className="card bg-base-200 border border-base-300">
                <div className="card-body p-6 sm:p-8 space-y-5">
                  <p className="text-lg sm:text-xl font-medium leading-relaxed">
                    {currentIndex + 1}. {currentQuestion.question}
                  </p>
                  <div className="space-y-2.5">
                    {currentQuestion.options.map((option) => {
                      const isSelected = answers[currentQuestion.id] === option;
                      return (
                        <label
                          key={option}
                          className={`flex items-center gap-3 rounded-lg border p-3.5 cursor-pointer transition ${
                            isSelected
                              ? "border-primary bg-primary/10"
                              : "border-base-300 bg-base-100 hover:border-base-content/30"
                          }`}
                        >
                          <input
                            type="radio"
                            name={`question-${currentQuestion.id}`}
                            className="radio radio-primary radio-sm"
                            checked={isSelected}
                            onChange={() => handleSelectOption(currentQuestion.id, option)}
                            disabled={isSubmitting}
                          />
                          <span className="text-sm sm:text-base">{option}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>

            <div className="modal-action shrink-0 flex items-center justify-between">
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setCurrentIndex((prev) => Math.max(0, prev - 1))}
                disabled={isFirstQuestion || isSubmitting}
              >
                Previous
              </button>

              <div className="flex items-center gap-2">
                {!isLastQuestion ? (
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() =>
                      setCurrentIndex((prev) => Math.min(sortedQuestions.length - 1, prev + 1))
                    }
                    disabled={isSubmitting}
                  >
                    Next
                  </button>
                ) : (
                  <button
                    type="submit"
                    className="btn btn-primary btn-sm"
                    disabled={isSubmitting || answeredCount < sortedQuestions.length}
                  >
                    {isSubmitting && <span className="loading loading-spinner loading-xs" />}
                    {isSubmitting ? "Submitting..." : "Submit Quiz"}
                  </button>
                )}
              </div>
            </div>
          </form>
        ) : null}
      </div>
    </div>
  );
};

export default Quiz;
