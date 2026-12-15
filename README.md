# Getting Started

MindMastery lets you upload study documents and learn from them through RAG chat, flashcards, and quizzes powered by Groq.

1. Add `GENAI_API_KEY=<your_groq_api_key>` to `.env` in the project root.
2. Run `docker compose up --build` (or `podman compose up --build`).
3. Open http://localhost:3000.

Default ports:
- Frontend: 3000 (http://localhost:3000)
- Backend: 8000 (http://localhost:8000, API docs at http://localhost:8000/docs)
- PostgreSQL (pgvector): 5432

Default database credentials (override in .env if needed):
- POSTGRES_USER: mindmastery
- POSTGRES_PASSWORD: mindmastery
- POSTGRES_DB: mindmastery

Note: Initial setup may take some time due to installing ML libraries (such as PyTorch and SentenceTransformers) and downloading the Hugging Face embedding model (intfloat/multilingual-e5-small) on first run.


# What It Uses

Frontend:
- React, React Router, TypeScript, Vite
- Tailwind CSS, DaisyUI

Backend:
- Python, FastAPI, SQLModel, Alembic, uv
- LangChain, Groq (langchain-groq), SentenceTransformers

Database:
- PostgreSQL with pgvector
