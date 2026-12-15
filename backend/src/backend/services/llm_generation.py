from backend.db.models import FlashcardList, QuizQuestionList

from .llm_client import llm


def _focus(query: str | None) -> str:
    return f"\nFocus on: {query}\n" if query else ""


async def generate_flashcards(context: str, count: int, query: str | None) -> FlashcardList:
    """Ask the model for flashcards grounded in the given material."""
    prompt = f"""
    Create {count} flashcards from the study material below.
    {_focus(query)}
    Requirements:
    - Cover the most important concepts.
    - Front: a clear, concise question or term.
    - Back: an accurate, self-contained answer.
    - Avoid duplicate cards.
    - Use only the material below.

    Material:
    {context}
    """
    return await llm.with_structured_output(schema=FlashcardList, method="json_schema").ainvoke(prompt)


async def generate_quiz(context: str, count: int, query: str | None) -> QuizQuestionList:
    """Ask the model for multiple-choice questions grounded in the given material."""
    prompt = f"""
    Create {count} multiple-choice questions from the study material below.
    {_focus(query)}
    Requirements:
    - Each question has exactly 4 distinct options.
    - Exactly one option is correct, and "answer" must be copied exactly from the options.
    - Make the wrong options plausible, not obviously wrong.
    - "explanation" is one or two sentences on why the answer is correct.
    - Avoid duplicate questions.
    - Use only the material below.

    Material:
    {context}
    """
    return await llm.with_structured_output(schema=QuizQuestionList, method="json_schema").ainvoke(prompt)