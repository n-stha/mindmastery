from uuid import UUID

from langchain.agents import create_agent
from langchain_core.tools import tool
from langchain_groq import ChatGroq
from sqlalchemy.ext.asyncio import AsyncSession

from backend.config import get_settings
from backend.db.models import FlashcardList
from backend.services.retrieval import search_topic_chunks

settings = get_settings()

llm = ChatGroq(
    model="qwen/qwen3.8-27b",
    temperature=0,
    max_tokens=None,
    reasoning_format="parsed",
    timeout=None,
    max_retries=2,
    api_key=settings.GENAI_API_KEY,
)

SYSTEM_PROMPT = """
You are an AI assistant for learning.
Explain questions from the ground up.
Create quizzes and flashcards only when explicitly asked to.

The user has uploaded study material to this topic. When a question could
relate to that material, call `search_topic_files` first and base your answer
on what it returns. If the results don't cover the question, say so, then
answer from general knowledge and make clear which parts are not from the files.
Skip the search for greetings or small talk.
"""


def build_agent(topic_id: UUID, session: AsyncSession, sources: list[dict]):
    """Build a per-request agent with a topic-scoped file search tool."""

    @tool
    async def search_topic_files(query: str) -> str:
        """Search the user's uploaded files for this topic with a focused natural-language query."""
        hits = await search_topic_chunks(session, topic_id, query, k=5)
        if not hits:
            return "No relevant content found in the uploaded files."
        sources.extend(
            {k: h[k] for k in ("file_id", "filename", "chunk_index", "distance")}
            for h in hits
        )
        return "\n\n".join(
            f"[{h['filename']} #{h['chunk_index']}]\n{h['content']}" for h in hits
        )

    return create_agent(
        model=llm,
        tools=[search_topic_files],
        system_prompt=SYSTEM_PROMPT,
    )


async def generate_flashcard(query: str, count: int = 10):
    prompt = f"""
    Create {count} flashcards for
    {query}

    Requirements:
    - Cover the most important concepts.
    - Use clear, concise questions.
    - Give accurate, self-contained answers.
    - Avoid duplicate questions.
    """
    return await llm.with_structured_output(schema=FlashcardList, method="json_schema").ainvoke(prompt)