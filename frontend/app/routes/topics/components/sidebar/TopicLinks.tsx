import type { TopicResponse } from "../../types";
import TopicItem from "./TopicItem";

type TopicLinksProps = {
  topics: TopicResponse[];
};

const TopicLinks = ({ topics }: TopicLinksProps) => (
  <>
    {topics.map((topic) => (
      <TopicItem key={topic.public_id} topic={topic} />
    ))}
  </>
);

export default TopicLinks;
