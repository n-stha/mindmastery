import { useState } from "react";
import { IconRefresh, IconX } from "@tabler/icons-react";

import { generateMaterial, reviewFlashcard } from "../api";
import { useTopics } from "../context/TopicsContext";
import type { FlashcardOut, FlashcardRating } from "../types";

type Props = {
  topicId: string;
  onClose: () => void;
};

const RATING_OPTIONS: { rating: FlashcardRating; label: string; btnClass: string }[] = [
  { rating: 1, label: "1 · Again", btnClass: "btn-error" },
  { rating: 2, label: "2 · Hard", btnClass: "btn-warning" },
  { rating: 3, label: "3 · Good", btnClass: "btn-info" },
  { rating: 4, label: "4 · Easy", btnClass: "btn-success" },
];

const Flashcards = ({ topicId, onClose }: Props) => {
  const { refetchTopics } = useTopics();
  const [query, setQuery] = useState("");
  const [count, setCount] = useState(10);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isReviewing, setIsReviewing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [cards, setCards] = useState<FlashcardOut[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [reviewedCount, setReviewedCount] = useState(0);

  const handleGenerate = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    setIsGenerating(true);

    try {
      const response = await generateMaterial(topicId, {
        type: "flashcards",
        query: query.trim() || null,
        count,
      });

      const generated = response.flashcards ?? [];
      if (generated.length === 0) {
        setError("No flashcards were generated. Try adding files or adjusting your prompt.");
        return;
      }

      setCards(generated);
      setCurrentIndex(0);
      setIsFlipped(false);
      setReviewedCount(0);
    } catch {
      setError("Failed to generate flashcards. Please try again.");
    } finally {
      setIsGenerating(false);
    }
  };

  const handleReview = async (rating: FlashcardRating) => {
    const currentCard = cards[currentIndex];
    if (!currentCard || isReviewing) return;

    setError(null);
    setIsReviewing(true);

    try {
      const result = await reviewFlashcard(topicId, currentCard.id, { rating });
      setCards((prev) =>
        prev.map((card) =>
          card.id === result.flashcard_id
            ? {
                ...card,
                repetition_duration: result.repetition_duration,
                due_at: result.due_at,
              }
            : card,
        ),
      );
      setReviewedCount((prev) => prev + 1);
      setIsFlipped(false);
      setCurrentIndex((prev) => prev + 1);
      void refetchTopics();
    } catch {
      setError("Failed to save review. Please try again.");
    } finally {
      setIsReviewing(false);
    }
  };

  const handleReset = () => {
    setCards([]);
    setCurrentIndex(0);
    setIsFlipped(false);
    setReviewedCount(0);
    setError(null);
  };

  const currentCard = cards[currentIndex];
  const isCompleted = cards.length > 0 && currentIndex >= cards.length;

  return (
    <div
      className="modal modal-open bg-base-300/60 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby="flashcards-title"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="modal-box w-11/12 max-w-5xl min-h-[70vh] flex flex-col p-6 sm:p-8">
        <div className="flex items-center justify-between shrink-0">
          <h2 id="flashcards-title" className="text-xl font-semibold">
            Flashcards
          </h2>

          <button
            type="button"
            className="btn btn-ghost btn-sm btn-square"
            aria-label="Close flashcards"
            onClick={onClose}
          >
            <IconX size={20} />
          </button>
        </div>

        {error && (
          <div role="alert" className="alert alert-error mt-4 text-sm">
            <span>{error}</span>
          </div>
        )}

        {cards.length === 0 ? (
          <form onSubmit={handleGenerate} className="mt-8 flex flex-1 flex-col justify-between">
            <div className="mx-auto w-full max-w-xl space-y-6 my-auto">
              <div className="form-control">
                <label htmlFor="flashcard-query" className="label">
                  <span className="label-text font-medium">Focus topic (optional)</span>
                </label>
                <input
                  id="flashcard-query"
                  type="text"
                  maxLength={500}
                  placeholder="e.g. Key definitions, chapter 3 concepts..."
                  className="input input-bordered w-full"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  disabled={isGenerating}
                />
              </div>

              <div className="form-control">
                <label htmlFor="flashcard-count" className="label">
                  <span className="label-text font-medium">Number of flashcards (1–30)</span>
                </label>
                <input
                  id="flashcard-count"
                  type="number"
                  min={1}
                  max={30}
                  className="input input-bordered w-32"
                  value={count}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    if (!Number.isNaN(val)) {
                      setCount(Math.min(30, Math.max(1, val)));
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
                {isGenerating ? "Generating..." : "Generate Flashcards"}
              </button>
            </div>
          </form>
        ) : isCompleted ? (
          <div className="flex flex-1 flex-col items-center justify-center py-8 text-center space-y-4">
            <p className="text-lg font-medium">Session complete!</p>
            <p className="text-base-content/70">
              You reviewed {reviewedCount} {reviewedCount === 1 ? "card" : "cards"}.
            </p>
            <div className="flex justify-center gap-2 pt-2">
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => {
                  setCurrentIndex(0);
                  setIsFlipped(false);
                }}
              >
                <IconRefresh size={16} />
                Review Again
              </button>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={handleReset}
              >
                Generate New Set
              </button>
            </div>
          </div>
        ) : (
          <div className="mt-6 flex flex-1 flex-col justify-between gap-6">
            <div className="flex items-center justify-between text-sm text-base-content/70 shrink-0">
              <span>
                Card {currentIndex + 1} of {cards.length}
              </span>
              <button
                type="button"
                className="btn btn-ghost btn-xs"
                onClick={handleReset}
              >
                New Set
              </button>
            </div>

            <div
              role="button"
              tabIndex={0}
              onClick={() => setIsFlipped((prev) => !prev)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  setIsFlipped((prev) => !prev);
                }
              }}
              className="card flex-1 bg-base-200 border border-base-300 min-h-72 cursor-pointer select-none transition hover:border-primary/50"
            >
              <div className="card-body items-center justify-center text-center p-8">
                <span className="badge badge-ghost badge-sm uppercase tracking-wider">
                  {isFlipped ? "Back" : "Front"}
                </span>
                <p className="mt-3 text-xl sm:text-2xl whitespace-pre-wrap leading-relaxed">
                  {isFlipped ? currentCard.back_text : currentCard.front_text}
                </p>
                {!isFlipped && (
                  <p className="mt-4 text-xs text-base-content/50">
                    Click card to reveal answer
                  </p>
                )}
              </div>
            </div>

            {isFlipped ? (
              <div className="space-y-2">
                <p className="text-center text-xs text-base-content/70">
                  How well did you recall this?
                </p>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {RATING_OPTIONS.map(({ rating, label, btnClass }) => (
                    <button
                      key={rating}
                      type="button"
                      className={`btn btn-sm ${btnClass}`}
                      disabled={isReviewing}
                      onClick={() => void handleReview(rating)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="flex justify-center">
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => setIsFlipped(true)}
                >
                  Show Answer
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default Flashcards;
