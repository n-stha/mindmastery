interface TopicRequest {
    name: string
}

interface TopicResponse {
    public_id: string
    name: string
}

type ActiveView = "quiz" | "flashcards";

type Message = {
  id: string;
  text: string;
  sender: "user" | "assistant";
};

export type {TopicRequest, TopicResponse, ActiveView, Message};

export type GenerateType = "quiz" | "flashcards";

export interface GenerateRequest {
  type: GenerateType;
  query?: string | null;
  count?: number;
}

export interface FlashcardOut {
  id: string;
  front_text: string;
  back_text: string;
  repetition_duration: number;
  due_at: string;
}

export interface QuizQuestionOut {
  id: string;
  position: number;
  question: string;
  options: string[];
}

export interface QuizOut {
  id: string;
  questions: QuizQuestionOut[];
}

export interface GenerateResponse {
  type: GenerateType;
  flashcards: FlashcardOut[] | null;
  quiz: QuizOut | null;
}

export interface QuizAnswer {
  question_id: string;
  selected: string;
}

export interface QuizSubmitRequest {
  answers: QuizAnswer[];
}

export interface QuizResultQuestion {
  question_id: string;
  position: number;
  question: string;
  options: string[];
  selected: string | null;
  answer: string;
  is_correct: boolean;
  explanation: string | null;
}

export interface QuizResult {
  quiz_id: string;
  score: number;
  total: number;
  completed_at: string;
  questions: QuizResultQuestion[];
}

export type FlashcardRating = 1 | 2 | 3 | 4;

export interface FlashcardReviewRequest {
  rating: FlashcardRating;
}

export interface FlashcardReviewResult {
  flashcard_id: string;
  repetition_duration: number;
  due_at: string;
}