from fastapi import APIRouter, Depends, HTTPException, Request, Response
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from database import get_db
from models.user import User
from api.auth_utils import get_current_user, hash_password, start_session, verify_password

router = APIRouter(prefix="/auth", tags=["authentication"])


class LoginRequest(BaseModel):
    login: str = Field(min_length=1, max_length=100)
    password: str = Field(min_length=1, max_length=256)


class PasswordChange(BaseModel):
    current_password: str = Field(min_length=1, max_length=256)
    new_password: str = Field(min_length=8, max_length=256)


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

    start_session(request, user)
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


@router.post("/change-password")
def change_password(
    data: PasswordChange,
    request: Request,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    valid, _ = verify_password(data.current_password, user.password_hash)
    if not valid:
        raise HTTPException(status_code=400, detail="Your current password is not correct.")
    if data.new_password == data.current_password:
        raise HTTPException(status_code=400, detail="Choose a password different from the current one.")

    user.password_hash = hash_password(data.new_password)
    db.commit()

    # Keep this device signed in; every other session is now invalid.
    start_session(request, user)
    return {"message": "Password changed"}


@router.post("/logout")
def logout(request: Request, response: Response):
    request.session.clear()
    response.delete_cookie("family_finance_session", path="/")
    return {"message": "Logged out"}
