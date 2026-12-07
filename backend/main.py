
from fastapi import FastAPI
from datetime import datetime

from models.user import User
from database import Session

app = FastAPI()


@app.get("/")
def root():
    return {"message": "Hello Sergei!"}


@app.get("/users")
def get_users():
    session = Session()
    try:
        users = session.query(User).all()
        return [user.to_dict() for user in users]
    finally:
        session.close()


def initialize_admin():
    session = Session()
    try:
        existing_user = session.query(User).filter(
            User.login == "sers"
        ).first()

        if existing_user is None:
            admin = User(
                name="Sers",
                login="sers",
                password_hash="123456789",
                created_at=datetime.now(),
                role="ADMIN"
            )

            session.add(admin)
            session.commit()
            print("Initial admin user created.")
        else:
            print("Initial admin user already exists.")

    except Exception:
        session.rollback()
        raise
    finally:
        session.close()


initialize_admin()
