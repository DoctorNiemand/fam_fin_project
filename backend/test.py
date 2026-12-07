import sqlite3

# Update this path if your database is stored elsewhere
DATABASE_PATH = "finance.db"

connection = sqlite3.connect(DATABASE_PATH)
cursor = connection.cursor()

cursor.execute("""
    UPDATE users
    SET role = 'ADMIN'
    WHERE login = 'sergei'
      AND role = 'Admin'
""")

connection.commit()

print(f"Updated records: {cursor.rowcount}")

cursor.execute("""
    SELECT id, name, login, role
    FROM users
    WHERE login = 'sergei'
""")

print("Current user record:")
print(cursor.fetchone())

connection.close()