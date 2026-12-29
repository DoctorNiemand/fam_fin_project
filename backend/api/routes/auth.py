from fastapi import APIRouter, Depends, HTTPException, Request, Response
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from database import get_db
from models.user import User
from api.auth_utils import get_current_user, hash_password, verify_password

router = APIRouter(prefix="/auth", tags=["authentication"])


class LoginRequest(BaseModel):
    login: str = Field(min_length=1, max_length=100)
    password: str = Field(min_length=1, max_length=256)


@router.post("/login")
def login(data: LoginRequest, request: Request, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.login == data.login.strip()).first()
    if user is None:
        raise HTTPException(status_code=401, detail="Invalid login or password")

    valid, needs_rehash = verify_password(data.password, user.password_hash)
    if not valid:
        raise HTTPException(status_code=401, detail="Invalid login or password")

    # Transparently migrate old plaintext passwords (and weaker hashes).
    if needs_rehash:
        user.password_hash = hash_password(data.password)
        db.commit()

    request.session.clear()
    request.session["user_id"] = user.id
    return {
        "id": user.id,
        "name": user.name,
        "login": user.login,
        "role": user.role.value,
    }


@router.get("/me")
def get_me(user: User = Depends(get_current_user)):
    return {
        "id": user.id,
        "name": user.name,
        "login": user.login,
        "role": user.role.value,
    }


@router.post("/logout")
def logout(request: Request, response: Response):
    request.session.clear()
    response.delete_cookie("family_finance_session", path="/")
    return {"message": "Logged out"}
