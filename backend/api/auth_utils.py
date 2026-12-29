"""Session authentication and password utilities for Family Finance."""

import hashlib
import hmac
import secrets

from fastapi import Depends, HTTPException, Request, status
from sqlalchemy.orm import Session

from database import get_db
from models.user import User, Role

PBKDF2_ITERATIONS = 600_000


def hash_password(password: str) -> str:
    salt = secrets.token_bytes(16)
    digest = hashlib.pbkdf2_hmac(
        "sha256", password.encode("utf-8"), salt, PBKDF2_ITERATIONS
    )
    return "pbkdf2_sha256${}${}${}".format(
        PBKDF2_ITERATIONS,
        salt.hex(),
        digest.hex(),
    )


def verify_password(password: str, stored_value: str) -> tuple[bool, bool]:
    """Return (valid, needs_rehash). Legacy plaintext is accepted once for migration."""
    if not stored_value.startswith("pbkdf2_sha256$"):
        return hmac.compare_digest(password, stored_value), True

    try:
        algorithm, iterations, salt_hex, digest_hex = stored_value.split("$", 3)
        if algorithm != "pbkdf2_sha256":
            return False, False
        iterations = int(iterations)
        salt = bytes.fromhex(salt_hex)
        expected = bytes.fromhex(digest_hex)
        actual = hashlib.pbkdf2_hmac(
            "sha256", password.encode("utf-8"), salt, iterations
        )
        return hmac.compare_digest(actual, expected), iterations < PBKDF2_ITERATIONS
    except (ValueError, TypeError):
        return False, False


def session_stamp(user: User) -> str:
    """Tie a session to the current password, so changing it ends the others."""
    return hashlib.sha256(user.password_hash.encode("utf-8")).hexdigest()[:32]


def start_session(request: Request, user: User) -> None:
    request.session.clear()
    request.session["user_id"] = user.id
    request.session["stamp"] = session_stamp(user)


def get_current_user(
    request: Request,
    db: Session = Depends(get_db),
) -> User:
    user_id = request.session.get("user_id")
    if not user_id:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required",
        )

    user = db.query(User).filter(User.id == int(user_id)).first()
    if user is None:
        request.session.clear()
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Session user no longer exists",
        )

    if not hmac.compare_digest(str(request.session.get("stamp", "")), session_stamp(user)):
        request.session.clear()
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Please sign in again",
        )

    # Existing routes still accept user_id in the URL. Never allow it to
    # override the identity established by the authenticated session.
    supplied_user_id = request.path_params.get("user_id")
    if supplied_user_id is None:
        supplied_user_id = request.query_params.get("user_id")
    if supplied_user_id is not None and str(supplied_user_id) != str(user.id):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You cannot access another user's data",
        )

    return user


def require_admin(user: User = Depends(get_current_user)) -> User:
    if user.role != Role.ADMIN:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Administrator privileges required",
        )
    return user
