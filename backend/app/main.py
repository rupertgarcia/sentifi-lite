import asyncio
import sys

if sys.platform.startswith("win"):
    asyncio.set_event_loop_policy(asyncio.WindowsProactorEventLoopPolicy())

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.database import Base, engine
from app.routers import auth_router, comment_router, post_router, project_router

Base.metadata.create_all(bind=engine)

app = FastAPI(title="Sentifi Lite API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router.router)
app.include_router(project_router.router)
app.include_router(post_router.router)
app.include_router(comment_router.router)


@app.get("/api/health")
def health_check():
    return {"status": "ok"}