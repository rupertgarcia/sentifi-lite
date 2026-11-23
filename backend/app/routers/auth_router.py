import hashlib
import uuid
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from app import models, schemas
from app.database import get_db

router = APIRouter(prefix="/api/auth", tags=["auth"])


def _hash_pw(password: str) -> str:
    return hashlib.sha256(password.encode("utf-8")).hexdigest()


@router.post("/login")
def login(payload: schemas.LoginRequest, db: Session = Depends(get_db)):
    user_count = db.query(models.User).count()
    if user_count == 0 and payload.username == "admin" and payload.password == "admin123":
        default_user = models.User(
            id=str(uuid.uuid4()),
            username="admin",
            password_hash=_hash_pw("admin123"),
        )
        db.add(default_user)
        db.commit()
        db.refresh(default_user)
        return {"id": default_user.id, "username": default_user.username, "status": "ok"}

    user = db.query(models.User).filter(models.User.username == payload.username).first()
    if not user or user.password_hash != _hash_pw(payload.password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid username or password",
        )

    return {"id": user.id, "username": user.username, "status": "ok"}