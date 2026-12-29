from fastapi import APIRouter, HTTPException
from pydantic import BaseModel


from database import get_db
from sqlalchemy.orm import Session
from fastapi import Depends

from models.user import User, Role
from api.auth_utils import get_current_user, require_admin, hash_password
import services.db_services as serv_db
import services.user_services as serv_usr


router = APIRouter(
    prefix="/users",
    tags=["users"]
)

class UserCreate(BaseModel):
    name: str
    login: str
    password: str
    role: Role = Role.USER

class LoginRequest(BaseModel):
    login: str
    password: str

class DebtResponse(BaseModel):
    usd: float
    eur: float
    rub: float

class PairDebtResponse(BaseModel):
    user_id: int
    workspace_member_id: int | None = None
    name: str
    usd: float
    eur: float
    rub: float


@router.get("/", dependencies=[Depends(require_admin)])
def get_users(db: Session = Depends(get_db)):
    users = serv_db.get_users(db)

    return [
        {
            "id": user.id,
            "name": user.name,
            "login": user.login,
            "role": user.role.value
        }
        for user in users
    ]

@router.get("/{user_id}", dependencies=[Depends(get_current_user)])
def get_user(user_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    if user_id != current_user.id:
        raise HTTPException(status_code=403, detail="You can only access your own user profile.")

    try:
        user = serv_usr.get_user(
            db,
            user_id
        )
    except ValueError as e:
        raise HTTPException(
            status_code=404,
            detail=str(e)
        )

    return {
        "id": user.id,
        "name": user.name,
        "login": user.login,
        "role": user.role.value
    }

@router.get("/{user_id}/debts", response_model=DebtResponse, dependencies=[Depends(get_current_user)])
def get_user_debt(user_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    if user_id != current_user.id:
        raise HTTPException(status_code=403, detail="You can only access your own debts.")
    try:
        debt_usd, debt_eur, debt_rub = serv_usr.get_cumulative_debt(
            db,
            user_id
        )
    except ValueError as e:
        raise HTTPException(
            status_code=404,
            detail=str(e)
        )

    return {
        "usd": debt_usd,
        "eur": debt_eur,
        "rub": debt_rub
    }

@router.get("/{user_id}/workspace_pair_debts", response_model=list[PairDebtResponse], dependencies=[Depends(get_current_user)])
def get_workspace_pair_debts(workspace_id: int, user_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    if user_id != current_user.id:
        raise HTTPException(status_code=403, detail="You can only access your own debts.")
    try:
        serv_usr.require_workspace_member(
            db,
            user_id,
            workspace_id
        )
    except ValueError as e:
        raise HTTPException(
            status_code=403,
            detail=str(e)
        )

    try:
        debts = serv_usr.get_workspace_pair_debts(
            db,
            user_id,
            workspace_id
        )
    except ValueError as e:
        raise HTTPException(
            status_code=404,
            detail=str(e)
        )

    return [
        {
            "user_id": member.user_id,
            "workspace_member_id": member.id,
            "name": member.user.name,
            "usd": debt_usd,
            "eur": debt_eur,
            "rub": debt_rub
        }
        for member, (
            debt_usd,
            debt_eur,
            debt_rub
        ) in debts
    ]

@router.get("/{user_id}/cumulative_pair_debts", response_model=list[PairDebtResponse], dependencies=[Depends(get_current_user)])
def get_cumulative_pair_debts(user_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    if user_id != current_user.id:
        raise HTTPException(status_code=403, detail="You can only access your own debts.")
    try:
        debts = serv_usr.get_all_cumulative_pair_debts(
            db,
            user_id
        )
    except ValueError as e:
        raise HTTPException(
            status_code=404,
            detail=str(e)
        )

    return [
        {
            "user_id": user.id,
            "name": user.name,
            "usd": debt_usd,
            "eur": debt_eur,
            "rub": debt_rub
        }
        for user, (
            debt_usd,
            debt_eur,
            debt_rub
        ) in debts
    ]


@router.get("/{user_id}/workspaces", dependencies=[Depends(get_current_user)])
def get_user_workspaces(user_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    if user_id != current_user.id:
        raise HTTPException(status_code=403, detail="You can only access your own workspaces.")

    try:
        workspaces = serv_usr.get_workspaces(
            db,
            user_id
        )
    except ValueError as e:
        raise HTTPException(
            status_code=404,
            detail=str(e)
        )

    return [
        {
            "id": workspace.id,
            "name": workspace.name,
            "description": workspace.description
        }
        for workspace in workspaces
    ]

@router.post("/", dependencies=[Depends(require_admin)])
def create_user(user_data: UserCreate, db: Session = Depends(get_db)):

    user = User(
        name=user_data.name,
        login=user_data.login,
        password_hash=hash_password(user_data.password),
        role=Role.USER
    )

    db.add(user)
    db.commit()
    db.refresh(user)

    return {
        "id": user.id,
        "name": user.name,
        "login": user.login,
        "role": user.role.value
    }


