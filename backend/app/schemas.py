from datetime import datetime
from typing import List, Optional
from pydantic import BaseModel, ConfigDict
from app.models import SentimentEnum


class LoginRequest(BaseModel):
    username: str
    password: str


class ProjectCreate(BaseModel):
    title: str
    description: Optional[str] = None


class ProjectOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    title: str
    description: Optional[str] = None
    created_at: datetime


class ScrapeRequest(BaseModel):
    post_url: str


class CommentOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    post_id: str
    parent_comment_id: Optional[str] = None
    author_name: Optional[str] = None
    comment_text: str
    sentiment: Optional[SentimentEnum] = None
    scraped_at: datetime
    replies: List["CommentOut"] = []


class SentimentUpdate(BaseModel):
    sentiment: SentimentEnum


class PostOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    project_id: str
    post_url: str
    author_name: Optional[str] = None
    content: Optional[str] = None
    total_comments: int
    tagged_comments: int
    scraped_at: datetime