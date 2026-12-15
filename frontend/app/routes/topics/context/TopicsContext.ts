import { createContext, useContext } from "react";
import type { useTopicList } from "../hooks/useTopicList";

export type TopicsContextValue = ReturnType<typeof useTopicList>;

export const TopicsContext = createContext<TopicsContextValue | null>(null);

export const useTopics = () => {
  const value = useContext(TopicsContext);
  if (!value) {
    throw new Error("useTopics must be used inside <TopicsProvider>");
  }
  return value;
};
