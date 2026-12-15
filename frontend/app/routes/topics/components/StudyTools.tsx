import type { ActiveView } from "../types";

import Flashcards from "./Flashcard";
import Quiz from "./Quiz";
type Props = {
  topicId: string;
  activeView: ActiveView | null;
  onClose: () => void;
};

const StudyTools = ({ topicId, activeView, onClose }: Props) => {
  switch (activeView) {
    case "quiz":
      return <Quiz topicId={topicId} onClose={onClose} />;

    case "flashcards":
      return <Flashcards topicId={topicId} onClose={onClose} />;

    default:
      return null;
  }
};

export default StudyTools;