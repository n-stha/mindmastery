import { useEffect, useState } from "react";
import { Link } from "react-router";
import {
  IconCards,
  IconChartBar,
  IconCheckbox,
  IconRefresh,
} from "@tabler/icons-react";

import { apiClient } from "~/core/api/client";
import { useTopics } from "./topics/context/TopicsContext";
import type { Route } from "./+types/stats";

export const meta = ({}: Route.MetaArgs) => [
  { title: "Stats · Mindmastery" },
  { name: "description", content: "Quiz and flashcard performance statistics" },
];

export interface TopicQuizStats {
  topic_id: string;
  topic_name: string;
  quizzes_completed: number;
  correct_answers: number;
  total_questions: number;
}

export interface TopicFlashcardStats {
  topic_id: string;
  topic_name: string;
  total_cards: number;
  due_cards: number;
  total_reviews: number;
  passed_reviews: number;
  failed_reviews: number;
}

export interface DailyActivityStats {
  date: string;
  quizzes: number;
  flashcards: number;
}

export interface StatsResponse {
  daily_activity?: DailyActivityStats[];
  quizzes: {
    completed: number;
    correct_answers: number;
    total_questions: number;
    by_topic: TopicQuizStats[];
  };
  flashcards: {
    total_cards: number;
    due_cards: number;
    total_reviews: number;
    passed_reviews: number;
    failed_reviews: number;
    rating_counts: {
      1: number;
      2: number;
      3: number;
      4: number;
    };
    by_topic: TopicFlashcardStats[];
  };
}

const pct = (part: number, total: number) =>
  total > 0 ? Math.round((part / total) * 100) : 0;

type DonutChartProps = {
  title: string;
  primaryLabel: string;
  primaryValue: number;
  secondaryLabel: string;
  secondaryValue: number;
  primaryColor: string;
  secondaryColor: string;
};

const DonutChart = ({
  title,
  primaryLabel,
  primaryValue,
  secondaryLabel,
  secondaryValue,
  primaryColor,
  secondaryColor,
}: DonutChartProps) => {
  const total = primaryValue + secondaryValue;
  const primaryPct = pct(primaryValue, total);
  const radius = 42;
  const circumference = 2 * Math.PI * radius;
  const primaryDash = total > 0 ? (primaryValue / total) * circumference : 0;

  return (
    <div className="card border border-base-300 bg-base-200">
      <div className="card-body p-5">
        <h2 className="card-title text-lg">{title}</h2>
        <div className="mt-2 flex flex-col items-center gap-6 sm:flex-row">
          <div className="relative flex size-32 shrink-0 items-center justify-center">
            <svg viewBox="0 0 100 100" className="size-full -rotate-90">
              <circle
                cx="50"
                cy="50"
                r={radius}
                fill="transparent"
                stroke={total > 0 ? secondaryColor : "currentColor"}
                strokeOpacity={total > 0 ? 1 : 0.15}
                strokeWidth="12"
              />
              {total > 0 && (
                <circle
                  cx="50"
                  cy="50"
                  r={radius}
                  fill="transparent"
                  stroke={primaryColor}
                  strokeWidth="12"
                  strokeDasharray={`${primaryDash} ${circumference}`}
                  strokeLinecap="round"
                />
              )}
            </svg>
            <span className="absolute text-xl font-bold">{primaryPct}%</span>
          </div>

          <div className="flex-1 space-y-2 text-sm w-full">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2">
                <span
                  className="inline-block size-3 rounded-full"
                  style={{ backgroundColor: primaryColor }}
                />
                {primaryLabel}
              </span>
              <span className="font-semibold">{primaryValue}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2">
                <span
                  className="inline-block size-3 rounded-full"
                  style={{ backgroundColor: secondaryColor }}
                />
                {secondaryLabel}
              </span>
              <span className="font-semibold">{secondaryValue}</span>
            </div>
            <div className="flex items-center justify-between border-t border-base-300 pt-2 text-base-content/70">
              <span>Total</span>
              <span className="font-medium">{total}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

type DatePreset = "all" | "7d" | "30d" | "custom";

const toDateInput = (date: Date) => date.toISOString().slice(0, 10);

const Stats = () => {
  const { topics } = useTopics();

  const [stats, setStats] = useState<StatsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  const [topicId, setTopicId] = useState<string>("");
  const [datePreset, setDatePreset] = useState<DatePreset>("all");
  const [startDate, setStartDate] = useState<string>("");
  const [endDate, setEndDate] = useState<string>("");

  const handlePresetChange = (preset: DatePreset) => {
    setDatePreset(preset);
    if (preset === "all") {
      setStartDate("");
      setEndDate("");
    } else if (preset === "7d" || preset === "30d") {
      const days = preset === "7d" ? 7 : 30;
      const end = new Date();
      const start = new Date();
      start.setDate(end.getDate() - days);
      setStartDate(toDateInput(start));
      setEndDate(toDateInput(end));
    }
  };

  const hasActiveFilters = Boolean(topicId || startDate || endDate);

  const clearFilters = () => {
    setTopicId("");
    setDatePreset("all");
    setStartDate("");
    setEndDate("");
  };

  useEffect(() => {
    let cancelled = false;

    const loadStats = async () => {
      setLoading(true);
      setError(null);
      try {
        const params: Record<string, string> = {};
        if (topicId) params.topic_id = topicId;
        if (startDate) params.start_date = startDate;
        if (endDate) params.end_date = endDate;

        const res = await apiClient.get<StatsResponse>("/stats", { params });
        if (!cancelled) setStats(res.data);
      } catch {
        if (!cancelled) {
          setError("Could not load statistics.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void loadStats();
    return () => {
      cancelled = true;
    };
  }, [reloadToken, topicId, startDate, endDate]);

  if (loading) {
    return (
      <div className="flex h-full items-center justify-center">
        <span className="loading loading-spinner loading-lg" aria-label="Loading stats" />
      </div>
    );
  }

  if (error || !stats) {
    return (
      <div className="flex h-full items-center justify-center p-6">
        <div role="alert" className="alert alert-error max-w-md">
          <span>{error ?? "No stats available."}</span>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => setReloadToken((t) => t + 1)}
          >
            <IconRefresh size={16} />
            Retry
          </button>
        </div>
      </div>
    );
  }

  const quizAccuracy = pct(stats.quizzes.correct_answers, stats.quizzes.total_questions);
  const flashcardSuccessRate = pct(
    stats.flashcards.passed_reviews,
    stats.flashcards.total_reviews,
  );
  const quizIncorrect = Math.max(
    0,
    stats.quizzes.total_questions - stats.quizzes.correct_answers,
  );
  const dailyActivity = stats.daily_activity ?? [];
  const maxDailyValue = Math.max(
    1,
    ...dailyActivity.flatMap((d) => [d.quizzes, d.flashcards]),
  );

  return (
    <div className="flex h-full overflow-y-auto px-6 py-8 text-base-content">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-8">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <IconChartBar size={28} className="text-primary" />
            <div>
              <h1 className="text-2xl font-bold">Study Statistics</h1>
              <p className="text-sm text-base-content/70">
                Quiz accuracy and flashcard recall performance
              </p>
            </div>
          </div>

          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => setReloadToken((t) => t + 1)}
          >
            <IconRefresh size={16} />
            Refresh
          </button>
        </div>

        <section className="flex flex-wrap items-end gap-3 rounded-box border border-base-300 bg-base-200 p-4">
          <div className="form-control min-w-48 flex-1">
            <label htmlFor="stats-topic-filter" className="label py-1">
              <span className="label-text text-xs font-medium">Topic</span>
            </label>
            <select
              id="stats-topic-filter"
              className="select select-bordered select-sm w-full"
              value={topicId}
              onChange={(e) => setTopicId(e.target.value)}
            >
              <option value="">All Topics</option>
              {topics.map((t) => (
                <option key={t.public_id} value={t.public_id}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>

          <div className="form-control">
            <label htmlFor="stats-date-preset" className="label py-1">
              <span className="label-text text-xs font-medium">Date Range</span>
            </label>
            <select
              id="stats-date-preset"
              className="select select-bordered select-sm"
              value={datePreset}
              onChange={(e) => handlePresetChange(e.target.value as DatePreset)}
            >
              <option value="all">All time</option>
              <option value="7d">Last 7 days</option>
              <option value="30d">Last 30 days</option>
              <option value="custom">Custom</option>
            </select>
          </div>

          {datePreset === "custom" && (
            <>
              <div className="form-control">
                <label htmlFor="stats-start-date" className="label py-1">
                  <span className="label-text text-xs font-medium">From</span>
                </label>
                <input
                  id="stats-start-date"
                  type="date"
                  className="input input-bordered input-sm"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                />
              </div>
              <div className="form-control">
                <label htmlFor="stats-end-date" className="label py-1">
                  <span className="label-text text-xs font-medium">To</span>
                </label>
                <input
                  id="stats-end-date"
                  type="date"
                  className="input input-bordered input-sm"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                />
              </div>
            </>
          )}

          {hasActiveFilters && (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={clearFilters}
            >
              Clear filters
            </button>
          )}
        </section>

        <section className="stats stats-vertical lg:stats-horizontal w-full border border-base-300 bg-base-200">
          <div className="stat">
            <div className="stat-figure text-primary">
              <IconCheckbox size={24} />
            </div>
            <div className="stat-title">Quizzes Completed</div>
            <div className="stat-value text-2xl">{stats.quizzes.completed}</div>
            <div className="stat-desc">
              {stats.quizzes.total_questions} questions answered
            </div>
          </div>

          <div className="stat">
            <div className="stat-title">Quiz Accuracy</div>
            <div className="stat-value text-2xl text-success">{quizAccuracy}%</div>
            <div className="stat-desc">
              {stats.quizzes.correct_answers} correct ·{" "}
              {stats.quizzes.total_questions - stats.quizzes.correct_answers} incorrect
            </div>
          </div>

          <div className="stat">
            <div className="stat-figure text-primary">
              <IconCards size={24} />
            </div>
            <div className="stat-title">Flashcard Reviews</div>
            <div className="stat-value text-2xl">{stats.flashcards.total_reviews}</div>
            <div className="stat-desc">
              {stats.flashcards.total_cards} cards · {stats.flashcards.due_cards} due
            </div>
          </div>

          <div className="stat">
            <div className="stat-title">Flashcard Pass Rate</div>
            <div className="stat-value text-2xl text-info">{flashcardSuccessRate}%</div>
            <div className="stat-desc">
              {stats.flashcards.passed_reviews} passed · {stats.flashcards.failed_reviews} failed
            </div>
          </div>
        </section>

        <section className="grid gap-6 lg:grid-cols-2">
          <DonutChart
            title="Quiz Results"
            primaryLabel="Correct"
            primaryValue={stats.quizzes.correct_answers}
            secondaryLabel="Incorrect"
            secondaryValue={quizIncorrect}
            primaryColor="var(--color-success, #22c55e)"
            secondaryColor="var(--color-error, #ef4444)"
          />

          <DonutChart
            title="Flashcard Results"
            primaryLabel="Passed (3–4)"
            primaryValue={stats.flashcards.passed_reviews}
            secondaryLabel="Failed (1–2)"
            secondaryValue={stats.flashcards.failed_reviews}
            primaryColor="var(--color-info, #3b82f6)"
            secondaryColor="var(--color-warning, #f59e0b)"
          />
        </section>

        <section className="card border border-base-300 bg-base-200">
          <div className="card-body p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="card-title text-lg">Daily Activity</h2>
              <div className="flex items-center gap-4 text-xs text-base-content/70">
                <span className="flex items-center gap-1.5">
                  <span className="inline-block size-2.5 rounded-sm bg-success" />
                  Quizzes
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="inline-block size-2.5 rounded-sm bg-info" />
                  Flashcards
                </span>
              </div>
            </div>

            {dailyActivity.length === 0 ? (
              <p className="text-sm text-base-content/60">
                No daily activity for this period.
              </p>
            ) : (
              <div className="flex h-44 items-end gap-3 overflow-x-auto pt-4">
                {dailyActivity.map((day) => {
                  const quizH = (day.quizzes / maxDailyValue) * 100;
                  const flashH = (day.flashcards / maxDailyValue) * 100;
                  return (
                    <div
                      key={day.date}
                      className="flex min-w-10 flex-1 flex-col items-center gap-1.5"
                      title={`${day.date}: ${day.quizzes} quizzes, ${day.flashcards} flashcards`}
                    >
                      <div className="flex h-32 w-full max-w-10 items-end justify-center gap-1">
                        <div
                          className="w-1/2 rounded-t bg-success transition-all"
                          style={{ height: `${quizH}%` }}
                        />
                        <div
                          className="w-1/2 rounded-t bg-info transition-all"
                          style={{ height: `${flashH}%` }}
                        />
                      </div>
                      <span className="text-[10px] text-base-content/60">
                        {day.date.slice(5)}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        <section className="grid gap-6 lg:grid-cols-2">
          <div className="card border border-base-300 bg-base-200">
            <div className="card-body p-5 space-y-4">
              <h2 className="card-title text-lg">Quiz Breakdown by Topic</h2>

              {stats.quizzes.by_topic.length === 0 ? (
                <p className="text-sm text-base-content/60">No completed quizzes yet.</p>
              ) : (
                <div className="space-y-3">
                  {stats.quizzes.by_topic.map((t) => {
                    const acc = pct(t.correct_answers, t.total_questions);
                    return (
                      <div key={t.topic_id} className="space-y-1">
                        <div className="flex items-center justify-between text-sm">
                          <Link
                            to={`/topic/${t.topic_id}`}
                            className="font-medium hover:underline truncate"
                          >
                            {t.topic_name}
                          </Link>
                          <span className="shrink-0 text-base-content/70">
                            {t.correct_answers}/{t.total_questions} ({acc}%) · {t.quizzes_completed}{" "}
                            {t.quizzes_completed === 1 ? "quiz" : "quizzes"}
                          </span>
                        </div>
                        <progress
                          className="progress progress-success w-full"
                          value={acc}
                          max={100}
                        />
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          <div className="card border border-base-300 bg-base-200">
            <div className="card-body p-5 space-y-4">
              <h2 className="card-title text-lg">Flashcard Breakdown by Topic</h2>

              <div className="grid grid-cols-4 gap-2 text-center text-xs">
                <div className="rounded-lg bg-error/10 p-2 text-error">
                  <div className="font-semibold text-base">
                    {stats.flashcards.rating_counts[1]}
                  </div>
                  <div>1 · Again</div>
                </div>
                <div className="rounded-lg bg-warning/10 p-2 text-warning">
                  <div className="font-semibold text-base">
                    {stats.flashcards.rating_counts[2]}
                  </div>
                  <div>2 · Hard</div>
                </div>
                <div className="rounded-lg bg-info/10 p-2 text-info">
                  <div className="font-semibold text-base">
                    {stats.flashcards.rating_counts[3]}
                  </div>
                  <div>3 · Good</div>
                </div>
                <div className="rounded-lg bg-success/10 p-2 text-success">
                  <div className="font-semibold text-base">
                    {stats.flashcards.rating_counts[4]}
                  </div>
                  <div>4 · Easy</div>
                </div>
              </div>

              {stats.flashcards.by_topic.length === 0 ? (
                <p className="text-sm text-base-content/60">No flashcard reviews yet.</p>
              ) : (
                <div className="space-y-3 pt-2">
                  {stats.flashcards.by_topic.map((t) => {
                    const rate = pct(t.passed_reviews, t.total_reviews);
                    return (
                      <div key={t.topic_id} className="space-y-1">
                        <div className="flex items-center justify-between text-sm">
                          <Link
                            to={`/topic/${t.topic_id}`}
                            className="font-medium hover:underline truncate"
                          >
                            {t.topic_name}
                          </Link>
                          <span className="shrink-0 text-base-content/70">
                            {t.passed_reviews}/{t.total_reviews} passed ({rate}%) · {t.due_cards} due
                          </span>
                        </div>
                        <progress
                          className="progress progress-info w-full"
                          value={rate}
                          max={100}
                        />
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};

export default Stats;
