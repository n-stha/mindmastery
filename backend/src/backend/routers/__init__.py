from .chat import router as chat_router
from .file import router as file_router
from .generate import router as generate_router
from .topic import router as topic_router
from .stats import router as stats_router

all_routers = [chat_router, file_router, generate_router, stats_router, topic_router]