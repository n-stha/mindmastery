import type { ReactNode } from "react";
import { useTopicList } from "../hooks/useTopicList";
import { TopicsContext } from "./TopicsContext";

export const TopicsProvider = ({ children }: { children: ReactNode }) => {
  const value = useTopicList();
  return (
    <TopicsContext.Provider value={value}>{children}</TopicsContext.Provider>
  );
};
