from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from database import get_db
from sqlalchemy.orm import Session
from fastapi import Depends

from models.account import AccountType
from models.user import User
from shared.currency import Currency

import services.account_services as serv_acc
import services.user_services as serv_usr


from api.auth_utils import get_current_user


router = APIRouter(
    prefix="/accounts",
    tags=["accounts"],
    dependencies=[Depends(get_current_user)]
)

class AccountCreate(BaseModel):
    user_id: int
    name: str
    acc_type: AccountType
    currency: Currency

class AccountResponse(BaseModel):
    id: int
    name: str
    acc_type: str
    currency: str
    owner_id: int
    active: bool

class AccountUpdate(BaseModel):
    name: str
    acc_type: AccountType

class MessageResponse(BaseModel):
	message: str


@router.post("/", response_model=AccountResponse)
def create_account(data: AccountCreate, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):

    try:
        account = serv_acc.create_account(
            session=db,
            user_id=current_user.id,
            name=data.name,
            acc_type=data.acc_type,
            currency=data.currency
        )
    except ValueError as e:
        raise HTTPException(
            status_code=400,
            detail=str(e)
        )

    return {
        "id": account.id,
        "name": account.name,
        "acc_type": account.acc_type.value,
        "currency": account.currency.value,
        "owner_id": account.owner_id,
        "active": account.active
    }

	        
@router.get("/user/{user_id}", response_model=list[AccountResponse])
def get_user_accounts(user_id: int, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):

    try:
        accounts = serv_usr.get_accounts(
            db,
            current_user.id
        )
    except ValueError as e:
        raise HTTPException(
            status_code=404,
            detail=str(e)
        )

    return [
        {
            "id": account.id,
            "name": account.name,
            "acc_type": account.acc_type.value,
            "currency": account.currency.value,
            "owner_id": account.owner_id,
            "active": account.active
        }
        for account in accounts
    ]

@router.get("/{account_id}", response_model=AccountResponse)
def get_account(
    account_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    try:
        account = serv_usr.get_account(
            db,
            account_id,
            current_user.id
        )
    except ValueError as e:
        raise HTTPException(
            status_code=404,
            detail=str(e)
        )

    return {
        "id": account.id,
        "name": account.name,
        "acc_type": account.acc_type.value,
        "currency": account.currency.value,
        "owner_id": account.owner_id,
        "active": account.active
    }

@router.get("/{account_id}/value")
def get_account_value(
    account_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    try:
        serv_usr.get_account(
            db,
            account_id,
            current_user.id
        )

        value = serv_acc.get_account_value(
            db,
            account_id
        )
    except ValueError as e:
        raise HTTPException(
            status_code=404,
            detail=str(e)
        )

    return {
        "account_id": account_id,
        "value": value
    }

@router.patch("/{account_id}", response_model=AccountResponse)
def update_account(
    account_id: int,
    data: AccountUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    try:
        account = serv_acc.update_account(
            db,
            account_id,
            current_user.id,
            data.name,
            data.acc_type
        )
    except ValueError as e:
        raise HTTPException(
            status_code=400,
            detail=str(e)
        )

    return {
        "id": account.id,
        "name": account.name,
        "acc_type": account.acc_type.value,
        "currency": account.currency.value,
        "owner_id": account.owner_id,
        "active": account.active
    }

@router.delete("/{account_id}",response_model=MessageResponse)
def delete_account(
    account_id: int,
    current_user: User = Depends(get_current_user),
    delete_related_transactions: bool = False,
    db: Session = Depends(get_db)
):
    try:
        serv_acc.delete_account(
            db,
            account_id,
            current_user.id,
            delete_related_transactions
        )
    except ValueError as e:
        raise HTTPException(
            status_code=400,
            detail=str(e)
        )

    return {"message": "Account deleted"}
