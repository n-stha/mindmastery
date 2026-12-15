import { apiClient } from "~/core/api/client";
import type {
  FlashcardReviewRequest,
  FlashcardReviewResult,
  GenerateRequest,
  GenerateResponse,
  QuizResult,
  QuizSubmitRequest,
  TopicRequest,
  TopicResponse,
} from "./types";

export const getTopics = async (): Promise<TopicResponse[]> => {
  const response = await apiClient.get<TopicResponse[]>("/topics/");
  return response.data;
};

export const getTopic = async (
  publicId: string,
): Promise<TopicResponse> => {
  const response = await apiClient.get<TopicResponse>(
    `/topics/${encodeURIComponent(publicId)}`,
  );
  return response.data;
};

export const createTopic = async (
  data: TopicRequest,
): Promise<TopicResponse> => {
  const response = await apiClient.post<TopicResponse>(
    "/topics/",
    data,
  );
  return response.data;
};

export const updateTopic = async (
  publicId: string,
  data: TopicRequest,
): Promise<TopicResponse> => {
  const response = await apiClient.put<TopicResponse>(
    `/topics/${encodeURIComponent(publicId)}`,
    data,
  );
  return response.data;
};

export const deleteTopic = async (
  publicId: string,
): Promise<void> => {
  await apiClient.delete(
    `/topics/${encodeURIComponent(publicId)}`,
  );
};

export const generateMaterial = async (
  topicId: string,
  data: GenerateRequest,
): Promise<GenerateResponse> => {
  const response = await apiClient.post<GenerateResponse>(
    `/topics/${encodeURIComponent(topicId)}/generate`,
    data,
  );
  return response.data;
};

export const submitQuiz = async (
  topicId: string,
  quizId: string,
  data: QuizSubmitRequest,
): Promise<QuizResult> => {
  const response = await apiClient.post<QuizResult>(
    `/topics/${encodeURIComponent(topicId)}/quizzes/${encodeURIComponent(quizId)}/submit`,
    data,
  );
  return response.data;
};

export const reviewFlashcard = async (
  topicId: string,
  flashcardId: string,
  data: FlashcardReviewRequest,
): Promise<FlashcardReviewResult> => {
  const response = await apiClient.post<FlashcardReviewResult>(
    `/topics/${encodeURIComponent(topicId)}/flashcards/${encodeURIComponent(flashcardId)}/review`,
    data,
  );
  return response.data;
};