import { useEffect, useState } from "react";
import { getTopics, createTopic, deleteTopic, updateTopic } from "../api";
import type { TopicResponse } from "../types";

export const useTopicList = () => {
  const [topics, setTopics] = useState<TopicResponse[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);

  const refetchTopics = async () => {
    try {
      setLoadError(false);
      const data = await getTopics();
      setTopics(data);
    } catch (error) {
      console.error("Failed to load topics:", error);
      setLoadError(true);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    void refetchTopics();
  }, []);

  const addTopic = async (name: string) => {
    const created = await createTopic({ name });
    setTopics((previous) => [created, ...previous]);
    return created;
  };

  const renameTopic = async (topic: TopicResponse, name: string) => {
    await updateTopic(topic.public_id, { name });
    await refetchTopics();
  };

  const removeTopic = async (topic: TopicResponse) => {
    await deleteTopic(topic.public_id);
    setTopics((previous) =>
      previous.filter((item) => item.public_id !== topic.public_id),
    );
  };

  return {
    topics,
    isLoading,
    loadError,
    addTopic,
    renameTopic,
    removeTopic,
    refetchTopics,
  };
};
