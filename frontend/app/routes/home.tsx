import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router";
import {
  IconArrowRight,
  IconBook,
  IconCards,
  IconCheckbox,
  IconPlus,
} from "@tabler/icons-react";

import type { Route } from "./+types/home";
import { useTopics } from "./topics/context/TopicsContext";

export const meta = ({}: Route.MetaArgs) => [
  { title: "Mindmastery: Learn with AI" },
  { name: "description", content: "Welcome to Mindmastery!" },
];

const Home = () => {
  const { topics, addTopic } = useTopics();
  const navigate = useNavigate();

  const [topicName, setTopicName] = useState("");
  const [isCreating, setIsCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleCreateTopic = async (event: FormEvent) => {
    event.preventDefault();
    const trimmed = topicName.trim();
    if (!trimmed || isCreating) return;

    setIsCreating(true);
    setError(null);
    try {
      const created = await addTopic(trimmed);
      setTopicName("");
      navigate(`/topic/${created.public_id}`);
    } catch {
      setError("Could not create the topic. Please try again.");
    } finally {
      setIsCreating(false);
    }
  };

  return (
    <div className="flex h-full overflow-y-auto px-6 py-10 text-base-content">
      <div className="mx-auto flex w-full max-w-4xl flex-col gap-10">
        <section className="space-y-4 text-center">
          <h1 className="text-4xl font-bold tracking-tight">
            Learn faster with Mindmastery
          </h1>
          <p className="mx-auto max-w-xl text-base-content/70">
            Create a topic, upload your study materials, chat with your notes,
            and generate flashcards or quizzes to test your understanding.
          </p>

          <form
            onSubmit={handleCreateTopic}
            className="mx-auto mt-6 flex w-full max-w-lg items-center gap-2"
          >
            <input
              type="text"
              placeholder="Enter a new topic name..."
              className="input input-bordered flex-1"
              value={topicName}
              onChange={(e) => setTopicName(e.target.value)}
              disabled={isCreating}
            />
            <button
              type="submit"
              className="btn btn-primary"
              disabled={isCreating || !topicName.trim()}
            >
              {isCreating ? (
                <span className="loading loading-spinner loading-xs" />
              ) : (
                <IconPlus size={18} />
              )}
              Create Topic
            </button>
          </form>

          {error && (
            <div role="alert" className="alert alert-error mx-auto max-w-lg text-sm">
              <span>{error}</span>
            </div>
          )}
        </section>

        <section className="grid gap-4 sm:grid-cols-3">
          <div className="card border border-base-300 bg-base-200">
            <div className="card-body p-5">
              <IconBook size={24} className="text-primary" />
              <h2 className="card-title text-base">Chat with Files</h2>
              <p className="text-sm text-base-content/70">
                Upload PDFs or notes to a topic and ask questions grounded in your material.
              </p>
            </div>
          </div>

          <div className="card border border-base-300 bg-base-200">
            <div className="card-body p-5">
              <IconCards size={24} className="text-primary" />
              <h2 className="card-title text-base">Spaced Flashcards</h2>
              <p className="text-sm text-base-content/70">
                Generate flashcards from your files and rate your recall from 1 to 4.
              </p>
            </div>
          </div>

          <div className="card border border-base-300 bg-base-200">
            <div className="card-body p-5">
              <IconCheckbox size={24} className="text-primary" />
              <h2 className="card-title text-base">Practice Quizzes</h2>
              <p className="text-sm text-base-content/70">
                Test yourself one question at a time with instant grading and explanations.
              </p>
            </div>
          </div>
        </section>

        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold">Your Topics</h2>
            <span className="text-sm text-base-content/60">
              {topics.length} {topics.length === 1 ? "topic" : "topics"}
            </span>
          </div>

          {topics.length === 0 ? (
            <div className="rounded-box border border-dashed border-base-300 p-8 text-center text-base-content/60">
              No topics yet. Create your first topic above to get started.
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {topics.map((topic) => (
                <Link
                  key={topic.public_id}
                  to={`/topic/${topic.public_id}`}
                  className="card border border-base-300 bg-base-200 transition hover:border-primary/60 hover:bg-base-300/50"
                >
                  <div className="card-body flex-row items-center justify-between p-4">
                    <span className="truncate font-medium">{topic.name}</span>
                    <IconArrowRight size={18} className="shrink-0 text-base-content/60" />
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};

export default Home;
