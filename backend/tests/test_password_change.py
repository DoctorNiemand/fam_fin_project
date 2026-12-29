from datetime import datetime

import pytest
from fastapi.testclient import TestClient

from api.main import app
from database import Session
from models.user import Role, User


@pytest.fixture
def login():
    with Session() as db:
        db.query(User).delete()
        db.add(User(name="Test", login="test", password_hash="old-password",
                    created_at=datetime.now(), role=Role.USER))
        db.commit()

    def sign_in(password):
        client = TestClient(app)
        response = client.post("/auth/login", json={"login": "test", "password": password})
        return client, response.status_code

    return sign_in


def change(client, current, new):
    return client.post("/auth/change-password", json={"current_password": current, "new_password": new}).status_code


def test_change_signs_out_other_devices_only(login):
    phone, _ = login("old-password")
    laptop, _ = login("old-password")
    assert change(phone, "old-password", "new-password") == 200
    assert phone.get("/auth/me").status_code == 200
    assert laptop.get("/auth/me").status_code == 401
    assert login("old-password")[1] == 401
    assert login("new-password")[1] == 200


def test_rejects_bad_requests(login):
    client, _ = login("old-password")
    assert change(client, "wrong", "new-password") == 400
    assert change(client, "old-password", "old-password") == 400
    assert change(client, "old-password", "short") == 422
    assert change(TestClient(app), "old-password", "new-password") == 401
    assert login("old-password")[1] == 200
