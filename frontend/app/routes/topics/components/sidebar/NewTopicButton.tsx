import { IconCheck, IconPlus, IconX } from "@tabler/icons-react";
import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router";
import { useTopics } from "../../context/TopicsContext";

const NewTopicButton = () => {
  const { addTopic } = useTopics();
  const navigate = useNavigate();
  const [isEditing, setIsEditing] = useState(false);
  const [name, setName] = useState("");
  const [isCreating, setIsCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const reset = () => {
    setIsEditing(false);
    setName("");
    setError(null);
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const trimmed = name.trim();
    if (!trimmed || isCreating) return;

    setIsCreating(true);
    setError(null);
    try {
      const created = await addTopic(trimmed);
      reset();
      navigate(`/topic/${created.public_id}`);
    } catch (err) {
      console.error("Failed to create topic:", err);
      setError("Could not create the topic. Try again.");
    } finally {
      setIsCreating(false);
    }
  };

  if (!isEditing) {
    return (
      <li>
        <button
          className="flex h-10 items-center"
          type="button"
          onClick={() => setIsEditing(true)}
        >
          <IconPlus size={18} />
          New
        </button>
      </li>
    );
  }

  return (
    <li className="[&>*]:hover:bg-transparent">
      <form
        onSubmit={handleSubmit}
        className="w-full flex-col gap-1 py-1 pl-2 pr-0"
      >
        <div className="flex w-full min-w-0 items-center gap-1">
          <input
            type="text"
            autoFocus
            placeholder="Topic name..."
            aria-label="New topic name"
            className="min-w-0 flex-1 border-0 bg-transparent p-0 text-sm outline-none focus:border-0 focus:outline-none focus:ring-0"
            value={name}
            disabled={isCreating}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => e.key === "Escape" && reset()}
          />

          <button
            type="submit"
            className="btn btn-primary btn-square btn-sm shrink-0"
            aria-label="Create topic"
            disabled={isCreating || !name.trim()}
          >
            {isCreating ? (
              <span className="loading loading-spinner loading-sm" />
            ) : (
              <IconCheck size={14} />
            )}
          </button>

          <button
            type="button"
            className="btn btn-ghost btn-square btn-sm shrink-0"
            aria-label="Cancel"
            disabled={isCreating}
            onClick={reset}
          >
            <IconX size={14} />
          </button>
        </div>
        {error && <p className="text-xs text-error">{error}</p>}
      </form>
    </li>
  );
};

export default NewTopicButton;
