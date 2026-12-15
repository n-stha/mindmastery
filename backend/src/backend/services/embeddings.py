
import threading

from sentence_transformers import SentenceTransformer

from backend.config import get_settings

settings = get_settings()

MODEL_NAME = settings.EMBEDDING_MODEL
DEVICE = settings.EMBEDDING_DEVICE
EMBEDDING_DIMENSIONS = 384
BATCH_SIZE = settings.EMBEDDING_BATCH_SIZE
MAX_SEQUENCE_LENGTH = 512

_model: SentenceTransformer | None = None

_model_lock = threading.Lock()
_inference_lock = threading.Lock()


def load_embedding_model() -> None:
    """Load the embedding model once during application startup."""
    global _model

    with _model_lock:
        if _model is not None:
            return

        model = SentenceTransformer(
            MODEL_NAME,
            device=DEVICE,
        )

        model.max_seq_length = MAX_SEQUENCE_LENGTH

        dimensions = model.get_embedding_dimension()

        if dimensions != EMBEDDING_DIMENSIONS:
            raise RuntimeError(
                f"Expected {EMBEDDING_DIMENSIONS} dimensions, "
                f"got {dimensions}"
            )

        _model = model


def get_model() -> SentenceTransformer:
    """Return the singleton model instance."""
    if _model is None:
        load_embedding_model()

    return _model


def generate_embeddings(
    chunks: list[str],
) -> list[list[float]]:
    """Generate normalized document embeddings."""
    if not chunks:
        return []

    model = get_model()

    passages = [f"passage: {chunk}" for chunk in chunks]

    with _inference_lock:
        embeddings = model.encode(
            passages,
            batch_size=BATCH_SIZE,
            normalize_embeddings=True,
            convert_to_numpy=True,
            show_progress_bar=False,
        )

    result = embeddings.tolist()

    if len(result) != len(chunks):
        raise ValueError("Embedding count mismatch")

    if any(len(vector) != EMBEDDING_DIMENSIONS for vector in result):
        raise ValueError("Invalid embedding dimensions")

    return result


def generate_query_embedding(query: str) -> list[float]:
    """Generate an embedding for a search query."""
    if not query or not query.strip():
        raise ValueError("Query cannot be empty")

    model = get_model()

    with _inference_lock:
        embedding = model.encode(
            [f"query: {query}"],
            normalize_embeddings=True,
            convert_to_numpy=True,
            show_progress_bar=False,
        )[0]

    result = embedding.tolist()

    if len(result) != EMBEDDING_DIMENSIONS:
        raise ValueError("Invalid embedding dimensions")

    return result
