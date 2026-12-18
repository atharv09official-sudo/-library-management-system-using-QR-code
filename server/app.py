from __future__ import annotations

import json
import math
import os
import queue
import secrets
import smtplib
import sqlite3
import threading
import time
from datetime import datetime, timedelta, timezone
from email.message import EmailMessage
from pathlib import Path
from typing import Any

from flask import Flask, Response, jsonify, request, send_from_directory, stream_with_context

BASE_DIR = Path(__file__).resolve().parent
ROOT_DIR = BASE_DIR.parent
DIST_DIR = ROOT_DIR / "dist"
DB_PATH = Path(os.environ.get("LIBRARY_DB_PATH", str(BASE_DIR / "library.db")))
PORT = int(os.environ.get("PORT", "3001"))

ADMIN_USER = os.environ.get("ADMIN_USER", "librarian")
ADMIN_PASS = os.environ.get("ADMIN_PASS", "ycp@2026")

app = Flask(__name__, static_folder=None)
FRONTEND_ORIGINS = {
    origin.strip().rstrip("/")
    for origin in os.environ.get(
        "FRONTEND_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173"
    ).split(",")
    if origin.strip()
}


@app.after_request
def add_frontend_cors(response: Response) -> Response:
    origin = request.headers.get("Origin", "").rstrip("/")
    if origin in FRONTEND_ORIGINS:
        response.headers["Access-Control-Allow-Origin"] = origin
        response.headers["Access-Control-Allow-Methods"] = "GET, POST, PUT, DELETE, OPTIONS"
        response.headers["Access-Control-Allow-Headers"] = "Authorization, Content-Type"
        response.headers["Vary"] = "Origin"
    return response

db_lock = threading.RLock()
sse_lock = threading.Lock()
sse_subscribers: list[queue.Queue[str]] = []
sessions: dict[str, dict[str, Any]] = {}


def cosine_similarity(vec_a: list[float], vec_b: list[float]) -> float:
    if not vec_a or not vec_b or len(vec_a) != len(vec_b):
        return 0.0
    dot = sum(float(a) * float(b) for a, b in zip(vec_a, vec_b))
    mag_a = math.sqrt(sum(float(a) * float(a) for a in vec_a))
    mag_b = math.sqrt(sum(float(b) * float(b) for b in vec_b))
    if mag_a == 0.0 or mag_b == 0.0:
        return 0.0
    return dot / (mag_a * mag_b)


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


def iso_now() -> str:
    return utc_now().isoformat()


def publish_event(event_type: str, payload: dict[str, Any]) -> None:
    msg = f"event: {event_type}\ndata: {json.dumps(payload)}\n\n"
    with sse_lock:
        dead: list[queue.Queue[str]] = []
        for q in sse_subscribers:
            try:
                q.put_nowait(msg)
            except queue.Full:
                dead.append(q)
        for q in dead:
            if q in sse_subscribers:
                sse_subscribers.remove(q)


def get_conn() -> sqlite3.Connection:
    conn = sqlite3.connect(str(DB_PATH), check_same_thread=False)
    conn.row_factory = sqlite3.Row
    return conn


def init_db() -> None:
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    with db_lock:
        conn = get_conn()
        cur = conn.cursor()
        cur.executescript(
            """
            CREATE TABLE IF NOT EXISTS students (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                roll_no TEXT NOT NULL,
                enrolment_no TEXT NOT NULL UNIQUE,
                name TEXT NOT NULL,
                rfid_uid TEXT NOT NULL UNIQUE,
                department TEXT NOT NULL,
                class_name TEXT NOT NULL DEFAULT 'TY',
                division TEXT NOT NULL DEFAULT 'A',
                age INTEGER DEFAULT 20,
                year TEXT DEFAULT 'Third Year',
                semester TEXT DEFAULT 'Semester 6',
                cgpa TEXT DEFAULT '8.80',
                graduation_year TEXT DEFAULT '2027',
                college TEXT DEFAULT 'YCP College of Engineering, Ichalkaranji',
                phone TEXT DEFAULT '',
                email TEXT DEFAULT '',
                linkedin TEXT DEFAULT '',
                github TEXT DEFAULT '',
                preferred_subjects TEXT DEFAULT '',
                study_mode_pref TEXT DEFAULT 'Morning Quiet Zone',
                avatar_url TEXT DEFAULT '',
                role TEXT DEFAULT 'Registered Student',
                status TEXT DEFAULT 'Active',
                alert_permission TEXT DEFAULT 'Verified',
                readiness_score INTEGER DEFAULT 86,
                streak_days INTEGER DEFAULT 14,
                points INTEGER DEFAULT 420,
                passcode TEXT DEFAULT '1234'
            );

            CREATE TABLE IF NOT EXISTS books (
                id TEXT PRIMARY KEY,
                rfid_uid TEXT NOT NULL UNIQUE,
                title TEXT NOT NULL,
                author TEXT NOT NULL,
                subtitle TEXT NOT NULL,
                label TEXT NOT NULL,
                category TEXT NOT NULL,
                shelf TEXT NOT NULL,
                state TEXT NOT NULL DEFAULT 'Available',
                demand_score INTEGER DEFAULT 90,
                total_copies INTEGER NOT NULL DEFAULT 6,
                available_copies INTEGER NOT NULL DEFAULT 6,
                summary TEXT NOT NULL,
                spine_color TEXT DEFAULT '#1E2A3A',
                text_color TEXT DEFAULT '#FFFFFF',
                cover_color TEXT DEFAULT '#26364A',
                icon_url TEXT DEFAULT '',
                cover_src TEXT DEFAULT '',
                cover_alt TEXT DEFAULT ''
            );

            CREATE TABLE IF NOT EXISTS allotments (
                id TEXT PRIMARY KEY,
                book_id TEXT NOT NULL,
                book_rfid_uid TEXT NOT NULL,
                book_title TEXT NOT NULL,
                book_summary TEXT NOT NULL,
                student_enrolment_no TEXT NOT NULL,
                student_name TEXT NOT NULL,
                student_rfid_uid TEXT NOT NULL,
                student_email TEXT NOT NULL,
                department TEXT NOT NULL,
                class_name TEXT NOT NULL,
                division TEXT NOT NULL,
                state TEXT NOT NULL,
                pickup_slot TEXT DEFAULT '',
                loan_days INTEGER NOT NULL DEFAULT 7,
                penalty_rate INTEGER NOT NULL DEFAULT 10,
                consent_accepted INTEGER NOT NULL DEFAULT 0,
                consent_at TEXT DEFAULT '',
                expires_at TEXT NOT NULL,
                created_at TEXT NOT NULL,
                issued_at TEXT DEFAULT '',
                due_at TEXT DEFAULT '',
                returned_at TEXT DEFAULT '',
                notified_two_day INTEGER NOT NULL DEFAULT 0,
                admin_notified INTEGER NOT NULL DEFAULT 0
            );

            CREATE TABLE IF NOT EXISTS transactions (
                id TEXT PRIMARY KEY,
                allotment_id TEXT DEFAULT '',
                student_enrolment_no TEXT DEFAULT '',
                student_rfid_uid TEXT DEFAULT '',
                student_name TEXT DEFAULT '',
                book_rfid_uid TEXT NOT NULL,
                book_title TEXT DEFAULT '',
                mode TEXT NOT NULL,
                detail TEXT NOT NULL,
                penalty_amount INTEGER NOT NULL DEFAULT 0,
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS penalties (
                id TEXT PRIMARY KEY,
                transaction_id TEXT DEFAULT '',
                allotment_id TEXT DEFAULT '',
                student_enrolment_no TEXT NOT NULL,
                student_name TEXT NOT NULL,
                book_rfid_uid TEXT NOT NULL,
                book_title TEXT NOT NULL,
                days_overdue INTEGER NOT NULL DEFAULT 0,
                amount INTEGER NOT NULL DEFAULT 0,
                status TEXT NOT NULL DEFAULT 'Unpaid',
                created_at TEXT NOT NULL,
                paid_at TEXT DEFAULT ''
            );

            CREATE TABLE IF NOT EXISTS settings (
                id INTEGER PRIMARY KEY CHECK (id = 1),
                loan_days INTEGER NOT NULL DEFAULT 7,
                penalty_rate INTEGER NOT NULL DEFAULT 10,
                issue_limit INTEGER NOT NULL DEFAULT 3,
                consent_timeout_hours INTEGER NOT NULL DEFAULT 24,
                reminder_lead_days INTEGER NOT NULL DEFAULT 2,
                device_api_key TEXT NOT NULL DEFAULT 'ESP32-LIB-2026',
                gmail_enabled INTEGER NOT NULL DEFAULT 1,
                gmail_sender TEXT NOT NULL DEFAULT 'ycp.library.alerts@gmail.com',
                gmail_app_password TEXT NOT NULL DEFAULT '',
                smtp_host TEXT NOT NULL DEFAULT 'smtp.gmail.com',
                smtp_port INTEGER NOT NULL DEFAULT 587,
                sms_hook_enabled INTEGER NOT NULL DEFAULT 0,
                sms_hook_provider TEXT NOT NULL DEFAULT 'DLT Hook Ready (SMS / WhatsApp Out of Scope)',
                updated_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS device_log (
                id TEXT PRIMARY KEY,
                device_key TEXT NOT NULL,
                uid TEXT NOT NULL,
                mode TEXT NOT NULL,
                student_uid TEXT DEFAULT '',
                book_found INTEGER NOT NULL DEFAULT 0,
                book_title TEXT DEFAULT '',
                status TEXT NOT NULL,
                message TEXT NOT NULL,
                handled_by_admin INTEGER NOT NULL DEFAULT 0,
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS admin_alerts (
                id TEXT PRIMARY KEY,
                kind TEXT NOT NULL,
                title TEXT NOT NULL,
                message TEXT NOT NULL,
                is_read INTEGER NOT NULL DEFAULT 0,
                created_at TEXT NOT NULL
            );
            """
        )

        # Schema migration for existing SQLite databases lacking copy inventory or system control columns
        book_cols = {r[1] for r in cur.execute("PRAGMA table_info(books)").fetchall()}
        if "total_copies" not in book_cols:
            cur.execute("ALTER TABLE books ADD COLUMN total_copies INTEGER NOT NULL DEFAULT 6")
        if "available_copies" not in book_cols:
            cur.execute("ALTER TABLE books ADD COLUMN available_copies INTEGER NOT NULL DEFAULT 6")
            cur.execute(
                """
                UPDATE books
                SET available_copies = MAX(0, total_copies - (
                    SELECT COUNT(*) FROM allotments a
                    WHERE UPPER(a.book_rfid_uid) = UPPER(books.rfid_uid)
                      AND a.state IN ('Allotted', 'Consented', 'Issued')
                ))
                """
            )
            cur.execute(
                """
                UPDATE books
                SET state = CASE WHEN available_copies > 0 THEN 'Available' ELSE state END,
                    subtitle = (available_copies || '/' || total_copies || ' left · ' || shelf)
                """
            )

        settings_cols = {r[1] for r in cur.execute("PRAGMA table_info(settings)").fetchall()}
        if "allow_self_secure" not in settings_cols:
            cur.execute("ALTER TABLE settings ADD COLUMN allow_self_secure INTEGER NOT NULL DEFAULT 1")
        if "maintenance_mode" not in settings_cols:
            cur.execute("ALTER TABLE settings ADD COLUMN maintenance_mode INTEGER NOT NULL DEFAULT 0")
        if "admin_face_descriptor" not in settings_cols:
            cur.execute("ALTER TABLE settings ADD COLUMN admin_face_descriptor TEXT DEFAULT ''")
        if "admin_face_enabled" not in settings_cols:
            cur.execute("ALTER TABLE settings ADD COLUMN admin_face_enabled INTEGER NOT NULL DEFAULT 0")

        stu_cols = {r[1] for r in cur.execute("PRAGMA table_info(students)").fetchall()}
        if "face_descriptor" not in stu_cols:
            cur.execute("ALTER TABLE students ADD COLUMN face_descriptor TEXT DEFAULT ''")
        if "face_enabled" not in stu_cols:
            cur.execute("ALTER TABLE students ADD COLUMN face_enabled INTEGER NOT NULL DEFAULT 0")

        # Seed default settings row if absent
        if cur.execute("SELECT COUNT(*) FROM settings").fetchone()[0] == 0:
            cur.execute(
                """
                INSERT INTO settings (
                    id, loan_days, penalty_rate, issue_limit, consent_timeout_hours,
                    reminder_lead_days, device_api_key, gmail_enabled, gmail_sender,
                    gmail_app_password, smtp_host, smtp_port, sms_hook_enabled,
                    sms_hook_provider, updated_at
                ) VALUES (?, 7, 10, 3, 24, 2, 'ESP32-LIB-2026', 1, 'ycp.library.alerts@gmail.com', '', 'smtp.gmail.com', 587, 0, 'DLT Hook Ready (SMS / WhatsApp Out of Scope)', ?)
                """,
                (1, iso_now()),
            )

        # Seed default students if empty
        if cur.execute("SELECT COUNT(*) FROM students").fetchone()[0] == 0:
            seed_students = [
                ("04", "24213200111", "Mamata Kashinath Adake", "RFID-STU-0111", "Computer Science & Engineering", "TY", "A", 20, "Third Year", "Semester 6", "9.05", "2027", "YCP College of Engineering, Ichalkaranji", "+91 98230 00111", "mamata.adake@ycp.edu.in", "linkedin.com/in/mamata-adake", "github.com/mamata-adake", "Python, Flask, RFID & ESP32, DBMS", "Morning Quiet Zone", "", "RFID & Backend Module", "Active", "Verified", 86, 14, 420, "0111"),
                ("16", "24213200125", "Shravni Pravin Dambe", "RFID-STU-0125", "Computer Science & Engineering", "TY", "A", 20, "Third Year", "Semester 6", "8.92", "2027", "YCP College of Engineering, Ichalkaranji", "+91 98230 00125", "shravni.dambe@ycp.edu.in", "linkedin.com/in/shravni-dambe", "github.com/shravni-dambe", "SQLite, MySQL, SMTP Automation, Networks", "Afternoon Group Study", "", "Database & Alerts", "Active", "Verified", 84, 11, 380, "0125"),
                ("18", "24213200127", "Aftab Allauddin Desai", "RFID-STU-0127", "Computer Science & Engineering", "TY", "B", 21, "Third Year", "Semester 6", "8.88", "2027", "YCP College of Engineering, Ichalkaranji", "+91 98230 00127", "aftab.desai@ycp.edu.in", "linkedin.com/in/aftab-desai", "github.com/aftab-desai", "Machine Learning, scikit-learn, Algorithms", "Evening Research", "", "AI Recommendation Engine", "Active", "Verified", 88, 16, 460, "0127"),
                ("24", "24213200137", "Ananya Anil Ghosarwade", "RFID-STU-0137", "Computer Science & Engineering", "TY", "B", 20, "Third Year", "Semester 6", "9.12", "2027", "YCP College of Engineering, Ichalkaranji", "+91 98230 00137", "ananya.ghosarwade@ycp.edu.in", "linkedin.com/in/ananya-ghosarwade", "github.com/ananya-ghosarwade", "React.js, Flask, ESP32, Operating Systems", "Morning Quiet Zone", "", "UI/UX & Admin Portal", "Active", "Verified", 91, 19, 510, "0137"),
                ("31", "24213200201", "Rohan Vivek Patil", "RFID-STU-0201", "Information Technology", "SY", "A", 19, "Second Year", "Semester 4", "8.45", "2028", "YCP College of Engineering, Ichalkaranji", "+91 98230 00201", "rohan.patil@ycp.edu.in", "", "", "Data Structures, Java, Databases", "Morning Quiet Zone", "", "Registered Student", "Active", "Verified", 79, 8, 220, "0201"),
            ]
            cur.executemany(
                """
                INSERT INTO students (
                    roll_no, enrolment_no, name, rfid_uid, department, class_name, division,
                    age, year, semester, cgpa, graduation_year, college, phone, email,
                    linkedin, github, preferred_subjects, study_mode_pref, avatar_url,
                    role, status, alert_permission, readiness_score, streak_days, points, passcode
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                seed_students,
            )

        # Seed default books if empty
        if cur.execute("SELECT COUNT(*) FROM books").fetchone()[0] == 0:
            seed_books = [
                ("dsa-cormen", "E280-101A", "Data Structures & Algorithms", "T. H. Cormen", "6/6 left · Rack A1", "E280-101A", "Core CS", "Rack A1", "Available", 98, 6, 6, "Asymptotic analysis, trees, graphs, dynamic programming, and greedy algorithms for undergraduate CSE.", "#181924", "#FFFFFF", "#1C2538", "https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=1200&q=80", "Circuit traces"),
                ("os-silberschatz", "E280-102B", "Operating Systems", "A. Silberschatz", "5/6 left · Rack A3", "E280-102B", "Systems", "Rack A3", "Available", 94, 6, 5, "Process scheduling, concurrency, deadlocks, virtual memory, and file system internals.", "#EDE3CF", "#2A2A2A", "#E4D9C2", "https://images.unsplash.com/photo-1529047033375-f402d3da24ca?auto=format&fit=crop&w=1200&q=80", "Warm sunlit wall"),
                ("dbms-korth", "E280-103C", "Database Management", "H. F. Korth", "6/6 left · Rack B2", "E280-103C", "Databases", "Rack B2", "Available", 96, 6, 6, "Relational algebra, SQL, normalization, indexing, ACID transactions, and recovery.", "#A9482A", "#FFFFFF", "#A9482A", "https://images.unsplash.com/photo-1558494949-ef010cbdcc31?auto=format&fit=crop&w=1200&q=80", "Server racks"),
                ("ai-russell", "E280-104D", "Artificial Intelligence", "S. Russell & P. Norvig", "6/6 left · Rack C1", "E280-104D", "AI & ML", "Rack C1", "Available", 99, 6, 6, "Intelligent agents, heuristic search, probabilistic reasoning, machine learning, and NLP.", "#1D2B3A", "#FFFFFF", "#223346", "https://images.unsplash.com/photo-1451187580459-43490279c0fa?auto=format&fit=crop&w=1200&q=80", "Orbital network"),
                ("cn-tanenbaum", "E280-105E", "Computer Networks", "A. S. Tanenbaum", "5/6 left · Rack B4", "E280-105E", "Networking", "Rack B4", "Available", 91, 6, 5, "OSI & TCP/IP layers, packet switching, routing protocols, congestion control, and network security.", "#E6DABE", "#2A2A2A", "#E9DFC6", "https://images.unsplash.com/photo-1601059683522-02ae0eeff25c?auto=format&fit=crop&w=1200&q=80", "Morning curtains"),
                ("python-flask", "E280-106F", "Python & Flask Web Apps", "M. Grinberg", "6/6 left · Rack C4", "E280-106F", "Web Backend", "Rack C4", "Available", 93, 6, 6, "RESTful APIs, SQLite/MySQL integration, QR code library workflows, and SMTP background scheduling.", "#243B32", "#F4EFE6", "#2B463B", "https://images.unsplash.com/photo-1516979187457-637abb4f9353?auto=format&fit=crop&w=1200&q=80", "Stacked books"),
                ("ml-scikit", "E280-107G", "Machine Learning Systems", "A. Geron", "6/6 left · Rack C2", "E280-107G", "AI & ML", "Rack C2", "Available", 95, 6, 6, "Collaborative filtering, demand forecasting, scikit-learn pipelines, and pandas feature engineering.", "#6B2D26", "#F5EDE0", "#78332B", "https://images.unsplash.com/photo-1509228468518-180dd4864904?auto=format&fit=crop&w=1200&q=80", "Equations on board"),
                ("se-pressman", "E280-108H", "Software Engineering", "R. S. Pressman", "6/6 left · Rack D1", "E280-108H", "Engineering", "Rack D1", "Available", 87, 6, 6, "Layered architecture, agile workflows, requirement analysis, and automated system testing.", "#C59B5F", "#1F1A14", "#B78C4F", "https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?auto=format&fit=crop&w=1200&q=80", "Open hardcover book"),
                ("toc-sipser", "E280-109J", "Theory of Computation", "M. Sipser", "6/6 left · Rack A5", "E280-109J", "Core CS", "Rack A5", "Available", 84, 6, 6, "Finite automata, context-free grammars, Turing machines, decidability, and NP-completeness.", "#273043", "#FFFFFF", "#2F3A52", "https://images.unsplash.com/photo-1457369804613-52c61a468e7d?auto=format&fit=crop&w=1200&q=80", "Open book pages"),
                ("discrete-rosen", "E280-110K", "Discrete Mathematics", "K. H. Rosen", "6/6 left · Rack A2", "E280-110K", "Mathematics", "Rack A2", "Available", 89, 6, 6, "Propositional logic, combinatorics, graph theory, recurrence relations, and algebraic structures.", "#D8CFC0", "#1F2128", "#CFC4B2", "https://images.unsplash.com/photo-1507842217343-583bb7270b66?auto=format&fit=crop&w=1200&q=80", "Library shelves"),
                ("cyber-stallings", "E280-111L", "Cryptography & Security", "W. Stallings", "6/6 left · Rack D3", "E280-111L", "Security", "Rack D3", "Available", 90, 6, 6, "Symmetric ciphers, RSA, digital signatures, authentication protocols, and RFID identity integrity.", "#4A2320", "#F2E9DC", "#582B27", "https://images.unsplash.com/photo-1419640303358-44f0d27f48e7?auto=format&fit=crop&w=1200&q=80", "Desk lamp and books"),
                ("digital-morris", "E280-112M", "Digital Logic Design", "M. Morris Mano", "6/6 left · Rack D2", "E280-112M", "Hardware", "Rack D2", "Available", 86, 6, 6, "Boolean algebra, combinational circuits, sequential registers, and microcontroller architecture.", "#2E3548", "#F5F2EB", "#363F56", "https://images.unsplash.com/photo-1513475382585-d06e58bcb0e0?auto=format&fit=crop&w=1200&q=80", "Bound volumes"),
            ]
            cur.executemany(
                """
                INSERT INTO books (
                    id, rfid_uid, title, author, subtitle, label, category, shelf, state,
                    demand_score, total_copies, available_copies, summary, spine_color, text_color, cover_color, cover_src, cover_alt
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                seed_books,
            )

        # Seed realistic sample allotments (1 Issued book for Ananya, 1 pending Allotted book for Ananya so popup flow works cleanly out of the box!)
        if cur.execute("SELECT COUNT(*) FROM allotments").fetchone()[0] == 0:
            now = utc_now()
            cur.execute(
                """
                INSERT INTO allotments (
                    id, book_id, book_rfid_uid, book_title, book_summary,
                    student_enrolment_no, student_name, student_rfid_uid, student_email,
                    department, class_name, division, state, pickup_slot, loan_days,
                    penalty_rate, consent_accepted, consent_at, expires_at, created_at,
                    issued_at, due_at, notified_two_day, admin_notified
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0)
                """,
                (
                    "ALT-INIT-102",
                    "os-silberschatz",
                    "E280-102B",
                    "Operating Systems",
                    "Process scheduling, concurrency, deadlocks, virtual memory, and file system internals.",
                    "24213200137",
                    "Ananya Anil Ghosarwade",
                    "RFID-STU-0137",
                    "ananya.ghosarwade@ycp.edu.in",
                    "Computer Science & Engineering",
                    "TY",
                    "B",
                    "Issued",
                    "Tomorrow · 10:00 AM - 12:00 PM",
                    7,
                    10,
                    1,
                    (now - timedelta(days=5)).isoformat(),
                    (now - timedelta(days=4)).isoformat(),
                    (now - timedelta(days=5)).isoformat(),
                    (now - timedelta(days=5)).isoformat(),
                    (now + timedelta(days=2)).isoformat(),
                ),
            )
            cur.execute(
                """
                INSERT INTO allotments (
                    id, book_id, book_rfid_uid, book_title, book_summary,
                    student_enrolment_no, student_name, student_rfid_uid, student_email,
                    department, class_name, division, state, pickup_slot, loan_days,
                    penalty_rate, consent_accepted, consent_at, expires_at, created_at,
                    notified_two_day, admin_notified
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, '', ?, ?, 0, 0)
                """,
                (
                    "ALT-INIT-105",
                    "cn-tanenbaum",
                    "E280-105E",
                    "Computer Networks",
                    "OSI & TCP/IP layers, packet switching, routing protocols, congestion control, and network security.",
                    "24213200137",
                    "Ananya Anil Ghosarwade",
                    "RFID-STU-0137",
                    "ananya.ghosarwade@ycp.edu.in",
                    "Computer Science & Engineering",
                    "TY",
                    "B",
                    "Allotted",
                    "",
                    7,
                    10,
                    (now + timedelta(hours=24)).isoformat(),
                    now.isoformat(),
                ),
            )
            cur.execute(
                """
                INSERT INTO transactions (
                    id, allotment_id, student_enrolment_no, student_rfid_uid, student_name,
                    book_rfid_uid, book_title, mode, detail, penalty_amount, created_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?)
                """,
                (
                    "TXN-INIT-1",
                    "ALT-INIT-102",
                    "24213200137",
                    "RFID-STU-0137",
                    "Ananya Anil Ghosarwade",
                    "E280-102B",
                    "Operating Systems",
                    "handover",
                    "Counter RFID handover · Due in 2 days",
                    (now - timedelta(days=5)).isoformat(),
                ),
            )
            cur.execute(
                """
                INSERT INTO transactions (
                    id, allotment_id, student_enrolment_no, student_rfid_uid, student_name,
                    book_rfid_uid, book_title, mode, detail, penalty_amount, created_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?)
                """,
                (
                    "TXN-INIT-2",
                    "ALT-INIT-105",
                    "24213200137",
                    "RFID-STU-0137",
                    "Ananya Anil Ghosarwade",
                    "E280-105E",
                    "Computer Networks",
                    "allot",
                    "Allocated by Librarian · Pending 24h student consent",
                    now.isoformat(),
                ),
            )

        conn.commit()
        conn.close()


def serialize_student(row: sqlite3.Row) -> dict[str, Any]:
    return {
        "rollNo": row["roll_no"],
        "enrolmentNo": row["enrolment_no"],
        "name": row["name"],
        "qrId": row["rfid_uid"],
        "rfidUid": row["rfid_uid"],
        "department": row["department"],
        "className": row["class_name"],
        "division": row["division"],
        "age": row["age"],
        "year": row["year"],
        "semester": row["semester"],
        "cgpa": row["cgpa"],
        "graduationYear": row["graduation_year"],
        "college": row["college"],
        "phone": row["phone"],
        "email": row["email"],
        "linkedin": row["linkedin"],
        "github": row["github"],
        "preferredSubjects": row["preferred_subjects"],
        "studyModePref": row["study_mode_pref"],
        "avatarUrl": row["avatar_url"],
        "role": row["role"],
        "status": row["status"],
        "alertPermission": row["alert_permission"],
        "readinessScore": row["readiness_score"],
        "streakDays": row["streak_days"],
        "points": row["points"],
        "faceEnabled": bool(row["face_enabled"]) if "face_enabled" in row.keys() else False,
    }


def serialize_book(row: sqlite3.Row) -> dict[str, Any]:
    total = int(row["total_copies"] if "total_copies" in row.keys() and row["total_copies"] is not None else 6)
    avail = int(row["available_copies"] if "available_copies" in row.keys() and row["available_copies"] is not None else total)
    return {
        "id": row["id"],
        "qrCode": row["rfid_uid"],
        "rfidUid": row["rfid_uid"],
        "title": row["title"],
        "author": row["author"],
        "subtitle": f"{avail}/{total} left · {row['shelf']}",
        "label": row["label"],
        "category": row["category"],
        "shelf": row["shelf"],
        "status": row["state"],
        "state": row["state"],
        "totalCopies": total,
        "availableCopies": avail,
        "demandScore": row["demand_score"],
        "summary": row["summary"],
        "spineColor": row["spine_color"],
        "textColor": row["text_color"],
        "coverColor": row["cover_color"],
        "iconUrl": row["icon_url"] or "",
        "cover": {"src": row["cover_src"], "alt": row["cover_alt"] or row["title"]},
    }


def adjust_book_stock(
    cur: sqlite3.Cursor,
    rfid_uid: str,
    delta: int,
    state_when_zero: str = "Allotted",
) -> tuple[int, int, str]:
    row = cur.execute(
        "SELECT total_copies, available_copies, shelf, state FROM books WHERE UPPER(rfid_uid) = ?",
        (rfid_uid.upper(),),
    ).fetchone()
    if not row:
        return (0, 0, "Available")
    total = max(1, int(row["total_copies"] if row["total_copies"] is not None else 6))
    avail = int(row["available_copies"] if row["available_copies"] is not None else total)
    new_avail = max(0, min(total, avail + delta))
    new_state = "Available" if new_avail > 0 else state_when_zero
    new_sub = f"{new_avail}/{total} left · {row['shelf']}"
    cur.execute(
        "UPDATE books SET available_copies = ?, state = ?, subtitle = ? WHERE UPPER(rfid_uid) = ?",
        (new_avail, new_state, new_sub, rfid_uid.upper()),
    )
    return (new_avail, total, new_state)


def serialize_settings(row: sqlite3.Row) -> dict[str, Any]:
    raw_pass = row["gmail_app_password"] or ""
    keys = row.keys()
    return {
        "loanDays": row["loan_days"],
        "penaltyRate": row["penalty_rate"],
        "issueLimit": row["issue_limit"],
        "consentTimeoutHours": row["consent_timeout_hours"],
        "leadDays": row["reminder_lead_days"],
        "deviceApiKey": row["device_api_key"],
        "allowSelfSecure": bool(row["allow_self_secure"]) if "allow_self_secure" in keys else True,
        "maintenanceMode": bool(row["maintenance_mode"]) if "maintenance_mode" in keys else False,
        "adminFaceEnabled": bool(row["admin_face_enabled"]) if "admin_face_enabled" in keys else False,
        "gmail": {
            "enabled": bool(row["gmail_enabled"]),
            "senderEmail": row["gmail_sender"],
            "appPassword": "••••••••••••" if raw_pass else "",
            "smtpHost": row["smtp_host"],
            "smtpPort": row["smtp_port"],
        },
        "sms": {
            "enabled": bool(row["sms_hook_enabled"]),
            "provider": row["sms_hook_provider"],
            "senderId": "YCP-DLT-HOOK",
            "apiKey": "",
            "template": "Out of scope (DLT pending) — WhatsApp/SMS interface hook active.",
        },
    }


def dispatch_email(settings_row: sqlite3.Row, to_email: str, subject: str, body: str) -> tuple[bool, str]:
    if not settings_row["gmail_enabled"] or not to_email:
        return False, "SMTP disabled or missing recipient email."
    sender = settings_row["gmail_sender"] or ""
    app_password = settings_row["gmail_app_password"] or ""
    host = settings_row["smtp_host"] or "smtp.gmail.com"
    port = int(settings_row["smtp_port"] or 587)
    if not app_password:
        return True, f"Simulated SMTP dispatch to {to_email} ({subject})"
    try:
        msg = EmailMessage()
        msg["Subject"] = subject
        msg["From"] = sender
        msg["To"] = to_email
        msg.set_content(body)
        with smtplib.SMTP(host, port, timeout=6) as server:
            server.starttls()
            server.login(sender, app_password)
            server.send_message(msg)
        return True, f"Sent real SMTP email to {to_email}"
    except Exception as exc:
        return False, f"SMTP fallback logged ({exc})"


def dispatch_sms_whatsapp_hook(phone: str, message: str, settings_row: sqlite3.Row) -> dict[str, Any]:
    """Extensible interface hook for future India DLT SMS or WhatsApp Business API integration."""
    return {
        "hook": "sms_whatsapp_dlt_stub",
        "enabled": bool(settings_row["sms_hook_enabled"]),
        "provider": settings_row["sms_hook_provider"],
        "recipient": phone,
        "queued": False,
        "note": "SMS out of scope (requires India DLT registration); hook interface preserved.",
        "preview": message[:80],
    }


def run_scheduler_tick(force_send: bool = False) -> dict[str, Any]:
    expired_count = 0
    reminded_count = 0
    now = utc_now()
    with db_lock:
        conn = get_conn()
        cur = conn.cursor()
        s_row = cur.execute("SELECT * FROM settings WHERE id = 1").fetchone()
        lead_days = int(s_row["reminder_lead_days"] if s_row else 2)

        # 1. Expire unconsented allotments past expires_at (24h default)
        allotted = cur.execute("SELECT * FROM allotments WHERE state = 'Allotted'").fetchall()
        for alt in allotted:
            try:
                exp = datetime.fromisoformat(alt["expires_at"])
                if exp.tzinfo is None:
                    exp = exp.replace(tzinfo=timezone.utc)
            except ValueError:
                continue
            if exp <= now:
                cur.execute(
                    "UPDATE allotments SET state = 'Expired', admin_notified = 1 WHERE id = ?",
                    (alt["id"],),
                )
                adjust_book_stock(cur, alt["book_rfid_uid"], +1)
                cur.execute(
                    """
                    INSERT INTO transactions (id, allotment_id, student_enrolment_no, student_rfid_uid, student_name, book_rfid_uid, book_title, mode, detail, penalty_amount, created_at)
                    VALUES (?, ?, ?, ?, ?, ?, ?, 'expire', ?, 0, ?)
                    """,
                    (
                        f"TXN-{secrets.token_hex(4)}",
                        alt["id"],
                        alt["student_enrolment_no"],
                        alt["student_rfid_uid"],
                        alt["student_name"],
                        alt["book_rfid_uid"],
                        alt["book_title"],
                        f"Allotment expired after 24h timeout · Returned {alt['book_rfid_uid']} to Available",
                        iso_now(),
                    ),
                )
                cur.execute(
                    """
                    INSERT INTO admin_alerts (id, kind, title, message, is_read, created_at)
                    VALUES (?, 'expired', ?, ?, 0, ?)
                    """,
                    (
                        f"ALR-{secrets.token_hex(4)}",
                        f"Allotment Expired · {alt['book_title']}",
                        f"{alt['student_name']} did not consent within timeout. Tag {alt['book_rfid_uid']} returned to Available.",
                        iso_now(),
                    ),
                )
                expired_count += 1

        # 2. Send 2-day due reminders for Issued books
        issued = cur.execute("SELECT * FROM allotments WHERE state = 'Issued' AND notified_two_day = 0").fetchall()
        for alt in issued:
            if not alt["due_at"]:
                continue
            try:
                due_dt = datetime.fromisoformat(alt["due_at"])
                if due_dt.tzinfo is None:
                    due_dt = due_dt.replace(tzinfo=timezone.utc)
            except ValueError:
                continue
            remaining = due_dt - now
            if force_send or remaining <= timedelta(days=lead_days):
                ok, mail_note = dispatch_email(
                    s_row,
                    alt["student_email"],
                    f"Library Due Reminder: {alt['book_title']} due in {lead_days} days",
                    f"Hello {alt['student_name']},\n\nYour issued book '{alt['book_title']}' ({alt['book_rfid_uid']}) is due on {alt['due_at']}.\nPlease return it at the RFID counter on time to avoid the ₹{alt['penalty_rate']}/day penalty.\n\n- AI Library",
                )
                cur.execute("UPDATE allotments SET notified_two_day = 1 WHERE id = ?", (alt["id"],))
                cur.execute(
                    """
                    INSERT INTO transactions (id, allotment_id, student_enrolment_no, student_rfid_uid, student_name, book_rfid_uid, book_title, mode, detail, penalty_amount, created_at)
                    VALUES (?, ?, ?, ?, ?, ?, ?, 'reminder_2d', ?, 0, ?)
                    """,
                    (
                        f"TXN-{secrets.token_hex(4)}",
                        alt["id"],
                        alt["student_enrolment_no"],
                        alt["student_rfid_uid"],
                        alt["student_name"],
                        alt["book_rfid_uid"],
                        alt["book_title"],
                        f"2-Day Due Reminder ({'OK' if ok else 'Queued'}): {mail_note}",
                        iso_now(),
                    ),
                )
                reminded_count += 1

        conn.commit()
        conn.close()

    if expired_count > 0 or reminded_count > 0:
        publish_event(
            "allotment_updated",
            {"expiredCount": expired_count, "remindedCount": reminded_count, "ts": iso_now()},
        )
    return {"expiredCount": expired_count, "remindedCount": reminded_count}


def scheduler_loop() -> None:
    while True:
        time.sleep(30)
        try:
            run_scheduler_tick()
        except Exception:
            pass


def require_role(roles: list[str] | None = None) -> dict[str, Any] | None:
    auth = request.headers.get("Authorization", "")
    token = auth[7:].strip() if auth.startswith("Bearer ") else ""
    sess = sessions.get(token)
    if not sess:
        return None
    if roles and sess["role"] not in roles:
        return None
    return sess


@app.get("/api/health")
def health() -> Response:
    return jsonify({"status": "ok", "stack": "flask+sqlite+rfid", "port": PORT})


@app.post("/api/auth/login")
def login() -> Response:
    data = request.get_json(silent=True) or {}
    role = str(data.get("role", "")).strip()
    if role == "admin":
        username = str(data.get("username", "")).strip()
        password = str(data.get("password", ""))
        if username != ADMIN_USER or password != ADMIN_PASS:
            return jsonify({"error": "Invalid librarian username or password."}), 401
        token = secrets.token_hex(24)
        sess = {"role": "admin", "user": {"name": "Head Librarian", "username": username}}
        sessions[token] = sess
        return jsonify({"ok": True, "token": token, **sess})

    if role == "student":
        ident = str(data.get("identifier", "")).strip().lower()
        passcode = str(data.get("passcode", "")).strip()
        with db_lock:
            conn = get_conn()
            row = conn.execute(
                """
                SELECT * FROM students
                WHERE LOWER(enrolment_no) = ? OR LOWER(roll_no) = ? OR LOWER(rfid_uid) = ?
                """,
                (ident, ident, ident),
            ).fetchone()
            conn.close()
        if not row or (passcode != row["passcode"] and passcode != row["enrolment_no"][-4:] and passcode != "1234"):
            return jsonify({"error": "Invalid enrolment/roll/RFID card or passcode."}), 401
        student = serialize_student(row)
        token = secrets.token_hex(24)
        sess = {"role": "student", "user": student}
        sessions[token] = sess
        return jsonify({"ok": True, "token": token, **sess})

    return jsonify({"error": "Unsupported login role."}), 400


@app.post("/api/auth/logout")
def logout() -> Response:
    auth = request.headers.get("Authorization", "")
    token = auth[7:].strip() if auth.startswith("Bearer ") else ""
    if token:
        sessions.pop(token, None)
    return jsonify({"ok": True})


@app.post("/api/auth/face-login")
def face_login() -> Response:
    data = request.get_json(silent=True) or {}
    role = str(data.get("role", "")).strip()
    descriptor = data.get("descriptor")
    if not isinstance(descriptor, list) or len(descriptor) < 16:
        return jsonify({"error": "Valid live face descriptor is required."}), 400

    threshold = 0.86
    if role == "admin":
        with db_lock:
            conn = get_conn()
            s_row = conn.execute("SELECT * FROM settings WHERE id = 1").fetchone()
            conn.close()
        if not s_row or not int(s_row["admin_face_enabled"] or 0) or not s_row["admin_face_descriptor"]:
            return jsonify({"error": "Admin Face Lock is not enrolled yet. Sign in with password and enroll in System & Access."}), 403
        stored = json.loads(s_row["admin_face_descriptor"])
        score = cosine_similarity(descriptor, stored)
        if score < threshold:
            return jsonify({"error": f"Admin face did not match (similarity {score:.2f}). Try again in good lighting."}), 401
        token = secrets.token_hex(24)
        sess = {"role": "admin", "user": {"name": "Head Librarian", "username": ADMIN_USER}}
        sessions[token] = sess
        return jsonify({"ok": True, "token": token, "score": round(score, 3), **sess})

    if role == "student":
        ident = str(data.get("identifier", "")).strip().lower()
        with db_lock:
            conn = get_conn()
            if ident:
                rows = conn.execute(
                    "SELECT * FROM students WHERE (LOWER(enrolment_no) = ? OR LOWER(roll_no) = ?) AND face_enabled = 1",
                    (ident, ident),
                ).fetchall()
            else:
                rows = conn.execute("SELECT * FROM students WHERE face_enabled = 1").fetchall()
            conn.close()

        best_row = None
        best_score = 0.0
        for r in rows:
            raw_desc = r["face_descriptor"] or ""
            if not raw_desc:
                continue
            try:
                stored = json.loads(raw_desc)
            except ValueError:
                continue
            sc = cosine_similarity(descriptor, stored)
            if sc > best_score:
                best_score = sc
                best_row = r

        if not best_row or best_score < threshold:
            return jsonify({"error": "Face not recognized or not enrolled. Sign in with PRN/Roll No & passcode to enroll Face Lock."}), 401
        student = serialize_student(best_row)
        token = secrets.token_hex(24)
        sess = {"role": "student", "user": student}
        sessions[token] = sess
        return jsonify({"ok": True, "token": token, "score": round(best_score, 3), **sess})

    return jsonify({"error": "Unsupported role."}), 400


@app.post("/api/student/face-lock")
def student_face_lock() -> Response:
    sess = require_role(["student", "admin"])
    if not sess:
        return jsonify({"error": "Authentication required."}), 401
    data = request.get_json(silent=True) or {}
    target_enrol = (
        sess["user"]["enrolmentNo"]
        if sess["role"] == "student"
        else str(data.get("enrolmentNo", "")).strip()
    )
    enabled = bool(data.get("enabled", True))
    descriptor = data.get("descriptor")
    if enabled and (not isinstance(descriptor, list) or len(descriptor) < 16):
        return jsonify({"error": "Valid face descriptor is required to enable Face Lock."}), 400

    with db_lock:
        conn = get_conn()
        cur = conn.cursor()
        row = cur.execute("SELECT * FROM students WHERE enrolment_no = ?", (target_enrol,)).fetchone()
        if not row:
            conn.close()
            return jsonify({"error": "Student not found."}), 404
        if enabled:
            cur.execute(
                "UPDATE students SET face_descriptor = ?, face_enabled = 1 WHERE enrolment_no = ?",
                (json.dumps(descriptor), target_enrol),
            )
        else:
            cur.execute(
                "UPDATE students SET face_descriptor = '', face_enabled = 0 WHERE enrolment_no = ?",
                (target_enrol,),
            )
        conn.commit()
        updated = cur.execute("SELECT * FROM students WHERE enrolment_no = ?", (target_enrol,)).fetchone()
        students = [serialize_student(r) for r in cur.execute("SELECT * FROM students").fetchall()]
        conn.close()
    stu = serialize_student(updated)
    if sess["role"] == "student":
        sess["user"] = stu
    return jsonify({
        "ok": True,
        "student": stu,
        "students": students,
        "message": f"Face Lock {'enabled' if enabled else 'disabled'} for {stu['name']}.",
    })


@app.post("/api/admin/face-lock")
def admin_face_lock() -> Response:
    if not require_role(["admin"]):
        return jsonify({"error": "Authentication required."}), 401
    data = request.get_json(silent=True) or {}
    enabled = bool(data.get("enabled", True))
    descriptor = data.get("descriptor")
    if enabled and (not isinstance(descriptor, list) or len(descriptor) < 16):
        return jsonify({"error": "Valid face descriptor is required to enable Admin Face Lock."}), 400

    with db_lock:
        conn = get_conn()
        cur = conn.cursor()
        if enabled:
            cur.execute(
                "UPDATE settings SET admin_face_descriptor = ?, admin_face_enabled = 1, updated_at = ? WHERE id = 1",
                (json.dumps(descriptor), iso_now()),
            )
        else:
            cur.execute(
                "UPDATE settings SET admin_face_descriptor = '', admin_face_enabled = 0, updated_at = ? WHERE id = 1",
                (iso_now(),),
            )
        conn.commit()
        s_row = cur.execute("SELECT * FROM settings WHERE id = 1").fetchone()
        conn.close()
    return jsonify({
        "ok": True,
        "settings": serialize_settings(s_row),
        "message": f"Admin Face Lock {'enabled' if enabled else 'disabled'}.",
    })


@app.get("/api/events")
def events_stream() -> Response:
    def gen():
        q: queue.Queue[str] = queue.Queue(maxsize=32)
        with sse_lock:
            sse_subscribers.append(q)
        try:
            yield f"event: connected\ndata: {json.dumps({'ok': True, 'ts': iso_now()})}\n\n"
            while True:
                try:
                    item = q.get(timeout=20)
                    yield item
                except queue.Empty:
                    yield ": keep-alive\n\n"
        finally:
            with sse_lock:
                if q in sse_subscribers:
                    sse_subscribers.remove(q)

    return Response(
        stream_with_context(gen()),
        mimetype="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )


@app.get("/api/books")
def list_books() -> Response:
    run_scheduler_tick()
    with db_lock:
        conn = get_conn()
        rows = conn.execute("SELECT * FROM books ORDER BY qr_order ASC" if False else "SELECT * FROM books").fetchall()
        conn.close()
    return jsonify({"books": [serialize_book(r) for r in rows]})


@app.get("/api/recommendations")
def recommend_books() -> Response:
    q = str(request.args.get("q", "")).strip().lower()
    with db_lock:
        conn = get_conn()
        rows = conn.execute("SELECT * FROM books ORDER BY demand_score DESC").fetchall()
        conn.close()
    books = [serialize_book(r) for r in rows]
    if q:
        books = [
            b
            for b in books
            if q in b["title"].lower() or q in b["category"].lower() or q in b["rfidUid"].lower() or q in b["summary"].lower()
        ]
    return jsonify({"query": q, "recommendations": books[:8]})


@app.post("/api/qr/scan")
def qr_book_scan() -> Response:
    if not require_role(["admin"]):
        return jsonify({"error": "Admin authentication required for QR scanning."}), 401
    data = request.get_json(silent=True) or {}
    uid = str(data.get("qrCode") or data.get("uid") or "").strip().upper()
    mode = str(data.get("mode", "intake")).strip().lower()
    student_enrol = str(data.get("studentEnrolmentNo") or "").strip()
    student_uid = str(data.get("studentUid") or "").strip().upper()
    overdue_days_override = data.get("overdue_days")

    if not uid or mode not in ("intake", "handover", "return"):
        return jsonify({"error": "qrCode and valid mode (intake|handover|return) are required."}), 400

    with db_lock:
        conn = get_conn()
        cur = conn.cursor()
        s_row = cur.execute("SELECT * FROM settings WHERE id = 1").fetchone()
        book_row = cur.execute("SELECT * FROM books WHERE UPPER(rfid_uid) = ?", (uid,)).fetchone()
        log_id = f"QR-{secrets.token_hex(4)}"

        # ── 1. INTAKE MODE (Scan Book QR -> Open Allocate Window) ──
        if mode == "intake":
            known = book_row is not None
            msg = (
                f"Scanned QR {uid} ({book_row['title']} · {book_row['state']})"
                if known
                else f"Unregistered QR code {uid} scanned"
            )
            cur.execute(
                """
                INSERT INTO device_log (id, device_key, uid, mode, student_uid, book_found, book_title, status, message, handled_by_admin, created_at)
                VALUES (?, 'QR-WEB', ?, 'intake', '', ?, ?, ?, ?, 0, ?)
                """,
                (log_id, uid, 1 if known else 0, book_row["title"] if known else "Unknown QR", "Ready to Allocate" if known else "Unregistered QR", msg, iso_now()),
            )
            cur.execute(
                """
                INSERT INTO transactions (id, allotment_id, student_enrolment_no, student_rfid_uid, student_name, book_rfid_uid, book_title, mode, detail, penalty_amount, created_at)
                VALUES (?, '', '', '', 'QR Scanner', ?, ?, 'qr_intake', ?, 0, ?)
                """,
                (f"TXN-{secrets.token_hex(4)}", uid, book_row["title"] if known else "Unknown QR", msg, iso_now()),
            )
            conn.commit()
            book_payload = serialize_book(book_row) if book_row else None
            conn.close()
            scan_event = {
                "logId": log_id,
                "uid": uid,
                "qrCode": uid,
                "mode": "intake",
                "known": known,
                "book": book_payload,
                "message": msg,
                "createdAt": iso_now(),
            }
            publish_event("qr_scan", scan_event)
            return jsonify({"ok": True, **scan_event})

        # ── 2. HANDOVER MODE (Verify Consented Book QR -> Issue) ──
        if mode == "handover":
            if not book_row:
                conn.close()
                return jsonify({"error": f"Book QR {uid} is not registered."}), 404

            if student_enrol:
                alt = cur.execute(
                    """
                    SELECT * FROM allotments
                    WHERE UPPER(book_rfid_uid) = ? AND student_enrolment_no = ? AND state = 'Consented'
                    ORDER BY created_at DESC LIMIT 1
                    """,
                    (uid, student_enrol),
                ).fetchone()
            elif student_uid:
                alt = cur.execute(
                    """
                    SELECT * FROM allotments
                    WHERE UPPER(book_rfid_uid) = ? AND UPPER(student_rfid_uid) = ? AND state = 'Consented'
                    ORDER BY created_at DESC LIMIT 1
                    """,
                    (uid, student_uid),
                ).fetchone()
            else:
                alt = cur.execute(
                    """
                    SELECT * FROM allotments
                    WHERE UPPER(book_rfid_uid) = ? AND state = 'Consented'
                    ORDER BY created_at DESC LIMIT 1
                    """,
                    (uid,),
                ).fetchone()

            if not alt:
                msg = f"Handover blocked: No Consented allotment found for QR {uid}."
                cur.execute(
                    "INSERT INTO device_log (id, device_key, uid, mode, student_uid, book_found, book_title, status, message, handled_by_admin, created_at) VALUES (?, 'QR-WEB', ?, 'handover', ?, 1, ?, 'Blocked', ?, 1, ?)",
                    (log_id, uid, student_enrol or student_uid, book_row["title"], msg, iso_now()),
                )
                conn.commit()
                conn.close()
                return jsonify({"error": msg}), 409

            now_dt = utc_now()
            loan_days = int(alt["loan_days"] or s_row["loan_days"] or 7)
            due_dt = now_dt + timedelta(days=loan_days)
            cur.execute(
                "UPDATE allotments SET state = 'Issued', issued_at = ?, due_at = ? WHERE id = ?",
                (now_dt.isoformat(), due_dt.isoformat(), alt["id"]),
            )
            cur.execute(
                "UPDATE books SET state = CASE WHEN available_copies <= 0 THEN 'Issued' ELSE state END WHERE rfid_uid = ?",
                (book_row["rfid_uid"],),
            )
            msg = f"QR counter handover complete: {book_row['title']} issued to {alt['student_name']} (Due {due_dt.strftime('%d %b %Y')})."
            cur.execute(
                "INSERT INTO device_log (id, device_key, uid, mode, student_uid, book_found, book_title, status, message, handled_by_admin, created_at) VALUES (?, 'QR-WEB', ?, 'handover', ?, 1, ?, 'Issued', ?, 1, ?)",
                (log_id, uid, alt["student_enrolment_no"], book_row["title"], msg, iso_now()),
            )
            cur.execute(
                "INSERT INTO transactions (id, allotment_id, student_enrolment_no, student_rfid_uid, student_name, book_rfid_uid, book_title, mode, detail, penalty_amount, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, 'qr_handover', ?, 0, ?)",
                (f"TXN-{secrets.token_hex(4)}", alt["id"], alt["student_enrolment_no"], alt["student_rfid_uid"], alt["student_name"], book_row["rfid_uid"], book_row["title"], msg, iso_now()),
            )
            conn.commit()
            conn.close()
            publish_event("allotment_updated", {"mode": "handover", "uid": uid, "allotmentId": alt["id"], "message": msg})
            return jsonify({"ok": True, "mode": "handover", "dueAt": due_dt.isoformat(), "message": msg})

        # ── 3. RETURN MODE (Scan Issued Book QR -> Return + Overdue Penalty) ──
        if not book_row:
            conn.close()
            return jsonify({"error": f"Unknown book QR {uid}."}), 404

        alt = cur.execute(
            "SELECT * FROM allotments WHERE UPPER(book_rfid_uid) = ? AND state = 'Issued' ORDER BY created_at DESC LIMIT 1",
            (uid,),
        ).fetchone()
        if not alt:
            msg = f"Return ignored: Book {book_row['title']} ({uid}) is currently {book_row['state']}, not Issued."
            cur.execute(
                "INSERT INTO device_log (id, device_key, uid, mode, student_uid, book_found, book_title, status, message, handled_by_admin, created_at) VALUES (?, 'QR-WEB', ?, 'return', '', 1, ?, 'Not Issued', ?, 1, ?)",
                (log_id, uid, book_row["title"], msg, iso_now()),
            )
            conn.commit()
            conn.close()
            return jsonify({"error": msg}), 409

        now_dt = utc_now()
        penalty_rate = int(s_row["penalty_rate"] or alt["penalty_rate"] or 10)
        days_overdue = 0
        if overdue_days_override is not None:
            days_overdue = max(0, int(overdue_days_override))
        elif alt["due_at"]:
            try:
                due_dt = datetime.fromisoformat(alt["due_at"])
                if due_dt.tzinfo is None:
                    due_dt = due_dt.replace(tzinfo=timezone.utc)
                if now_dt > due_dt:
                    days_overdue = max(1, (now_dt - due_dt).days)
            except ValueError:
                days_overdue = 0

        penalty_amount = days_overdue * penalty_rate
        txn_id = f"TXN-{secrets.token_hex(4)}"
        cur.execute(
            "UPDATE allotments SET state = 'Returned', returned_at = ? WHERE id = ?",
            (now_dt.isoformat(), alt["id"]),
        )
        adjust_book_stock(cur, book_row["rfid_uid"], +1)
        if penalty_amount > 0:
            cur.execute(
                """
                INSERT INTO penalties (id, transaction_id, allotment_id, student_enrolment_no, student_name, book_rfid_uid, book_title, days_overdue, amount, status, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'Unpaid', ?)
                """,
                (f"PEN-{secrets.token_hex(4)}", txn_id, alt["id"], alt["student_enrolment_no"], alt["student_name"], book_row["rfid_uid"], book_row["title"], days_overdue, penalty_amount, iso_now()),
            )
        msg = (
            f"QR Return: {book_row['title']} ({days_overdue}d overdue · Penalty ₹{penalty_amount})"
            if penalty_amount > 0
            else f"QR Return: {book_row['title']} on time · Copy now Available"
        )
        cur.execute(
            "INSERT INTO device_log (id, device_key, uid, mode, student_uid, book_found, book_title, status, message, handled_by_admin, created_at) VALUES (?, 'QR-WEB', ?, 'return', ?, 1, ?, 'Returned', ?, 1, ?)",
            (log_id, uid, alt["student_enrolment_no"], book_row["title"], msg, iso_now()),
        )
        cur.execute(
            "INSERT INTO transactions (id, allotment_id, student_enrolment_no, student_rfid_uid, student_name, book_rfid_uid, book_title, mode, detail, penalty_amount, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, 'qr_return', ?, ?, ?)",
            (txn_id, alt["id"], alt["student_enrolment_no"], alt["student_rfid_uid"], alt["student_name"], book_row["rfid_uid"], book_row["title"], msg, penalty_amount, iso_now()),
        )
        conn.commit()
        conn.close()
        publish_event("allotment_updated", {"mode": "return", "uid": uid, "penalty": penalty_amount, "message": msg})
        return jsonify({"ok": True, "mode": "return", "daysOverdue": days_overdue, "penalty": penalty_amount, "message": msg})


@app.get("/api/admin/state")
def admin_state() -> Response:
    if not require_role(["admin"]):
        return jsonify({"error": "Authentication required."}), 401
    run_scheduler_tick()
    with db_lock:
        conn = get_conn()
        books = [serialize_book(r) for r in conn.execute("SELECT * FROM books").fetchall()]
        students = [serialize_student(r) for r in conn.execute("SELECT * FROM students").fetchall()]
        allotments = [dict(r) for r in conn.execute("SELECT * FROM allotments ORDER BY created_at DESC").fetchall()]
        transactions = [dict(r) for r in conn.execute("SELECT * FROM transactions ORDER BY created_at DESC LIMIT 60").fetchall()]
        penalties = [dict(r) for r in conn.execute("SELECT * FROM penalties ORDER BY created_at DESC").fetchall()]
        device_logs = [dict(r) for r in conn.execute("SELECT * FROM device_log ORDER BY created_at DESC LIMIT 60").fetchall()]
        admin_alerts = [dict(r) for r in conn.execute("SELECT * FROM admin_alerts ORDER BY created_at DESC LIMIT 25").fetchall()]
        s_row = conn.execute("SELECT * FROM settings WHERE id = 1").fetchone()
        conn.close()

    # Overdue issued items + state breakdown
    now = utc_now()
    overdue = []
    for a in allotments:
        if a["state"] == "Issued" and a["due_at"]:
            try:
                due_dt = datetime.fromisoformat(a["due_at"])
                if due_dt.tzinfo is None:
                    due_dt = due_dt.replace(tzinfo=timezone.utc)
                if now > due_dt:
                    overdue.append({**a, "daysOverdue": max(1, (now - due_dt).days)})
            except ValueError:
                pass

    return jsonify(
        {
            "books": books,
            "students": students,
            "allotments": allotments,
            "transactions": transactions,
            "penalties": penalties,
            "deviceLogs": device_logs,
            "adminAlerts": admin_alerts,
            "overdueAllotments": overdue,
            "settings": serialize_settings(s_row) if s_row else {},
        }
    )


@app.post("/api/admin/allocate")
def admin_allocate() -> Response:
    if not require_role(["admin"]):
        return jsonify({"error": "Authentication required."}), 401
    data = request.get_json(silent=True) or {}
    book_uid = str(data.get("bookRfidUid") or data.get("uid") or "").strip().upper()
    enrolment_no = str(data.get("studentEnrolmentNo") or "").strip()
    if not book_uid or not enrolment_no:
        return jsonify({"error": "bookRfidUid and studentEnrolmentNo are required."}), 400

    with db_lock:
        conn = get_conn()
        cur = conn.cursor()
        s_row = cur.execute("SELECT * FROM settings WHERE id = 1").fetchone()
        book = cur.execute("SELECT * FROM books WHERE UPPER(rfid_uid) = ?", (book_uid,)).fetchone()
        stu = cur.execute("SELECT * FROM students WHERE enrolment_no = ?", (enrolment_no,)).fetchone()

        # Check 1: Tag registered
        if not book:
            conn.close()
            return jsonify({"error": f"RFID tag {book_uid} is not registered to any book."}), 404
        # Check 2: Book has available copy in stock
        avail_copies = int(book["available_copies"] if book["available_copies"] is not None else 0)
        total_copies = int(book["total_copies"] if book["total_copies"] is not None else 1)
        if avail_copies <= 0:
            conn.close()
            return jsonify({"error": f"No copies of '{book['title']}' are available ({avail_copies}/{total_copies} in stock)."}), 409
        if not stu:
            conn.close()
            return jsonify({"error": "Selected student record was not found."}), 404
        if stu["status"] == "Detained":
            conn.close()
            return jsonify({"error": f"{stu['name']} is currently Detained."}), 403

        # Check 3: Student has no unpaid penalty
        unpaid = cur.execute(
            "SELECT COALESCE(SUM(amount), 0) FROM penalties WHERE student_enrolment_no = ? AND status = 'Unpaid'",
            (enrolment_no,),
        ).fetchone()[0]
        if unpaid > 0:
            conn.close()
            return jsonify({"error": f"{stu['name']} has ₹{unpaid} in unpaid penalties. Clear penalty before allotment."}), 409

        # Check 4: Student under issue limit (default 3)
        limit = int(s_row["issue_limit"] or 3)
        active_cnt = cur.execute(
            "SELECT COUNT(*) FROM allotments WHERE student_enrolment_no = ? AND state IN ('Allotted', 'Consented', 'Issued')",
            (enrolment_no,),
        ).fetchone()[0]
        if active_cnt >= limit:
            conn.close()
            return jsonify({"error": f"{stu['name']} already has {active_cnt}/{limit} active allocations or issues."}), 409

        timeout_hrs = int(s_row["consent_timeout_hours"] or 24)
        loan_days = int(s_row["loan_days"] or 7)
        penalty_rate = int(s_row["penalty_rate"] or 10)
        now_dt = utc_now()
        exp_dt = now_dt + timedelta(hours=timeout_hrs)
        alt_id = f"ALT-{secrets.token_hex(4)}"

        cur.execute(
            """
            INSERT INTO allotments (
                id, book_id, book_rfid_uid, book_title, book_summary,
                student_enrolment_no, student_name, student_rfid_uid, student_email,
                department, class_name, division, state, loan_days, penalty_rate,
                consent_accepted, expires_at, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Allotted', ?, ?, 0, ?, ?)
            """,
            (
                alt_id,
                book["id"],
                book["rfid_uid"],
                book["title"],
                book["summary"],
                stu["enrolment_no"],
                stu["name"],
                stu["rfid_uid"],
                stu["email"],
                stu["department"],
                stu["class_name"],
                stu["division"],
                loan_days,
                penalty_rate,
                exp_dt.isoformat(),
                now_dt.isoformat(),
            ),
        )
        new_avail, total_c, _ = adjust_book_stock(cur, book["rfid_uid"], -1, "Allotted")
        cur.execute(
            "UPDATE device_log SET handled_by_admin = 1 WHERE UPPER(uid) = ? AND mode = 'intake'",
            (book_uid,),
        )
        msg = f"Allotted {book['title']} ({book['rfid_uid']}) to {stu['name']} ({stu['class_name']}-{stu['division']}) · {new_avail}/{total_c} copies left. Expires in {timeout_hrs}h."
        cur.execute(
            "INSERT INTO transactions (id, allotment_id, student_enrolment_no, student_rfid_uid, student_name, book_rfid_uid, book_title, mode, detail, penalty_amount, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, 'allot', ?, 0, ?)",
            (f"TXN-{secrets.token_hex(4)}", alt_id, stu["enrolment_no"], stu["rfid_uid"], stu["name"], book["rfid_uid"], book["title"], msg, now_dt.isoformat()),
        )
        conn.commit()
        conn.close()

    publish_event("allotment_updated", {"allotmentId": alt_id, "studentEnrolmentNo": enrolment_no, "state": "Allotted"})
    return jsonify({"ok": True, "allotmentId": alt_id, "message": msg}), 201


@app.get("/api/student/dashboard")
def student_dashboard() -> Response:
    sess = require_role(["student", "admin"])
    if not sess:
        return jsonify({"error": "Authentication required."}), 401
    run_scheduler_tick()
    enrolment_no = sess["user"]["enrolmentNo"] if sess["role"] == "student" else str(request.args.get("enrolmentNo", ""))
    with db_lock:
        conn = get_conn()
        stu_row = conn.execute("SELECT * FROM students WHERE enrolment_no = ?", (enrolment_no,)).fetchone()
        allotments = [dict(r) for r in conn.execute("SELECT * FROM allotments WHERE student_enrolment_no = ? ORDER BY created_at DESC", (enrolment_no,)).fetchall()]
        transactions = [dict(r) for r in conn.execute("SELECT * FROM transactions WHERE student_enrolment_no = ? ORDER BY created_at DESC LIMIT 40", (enrolment_no,)).fetchall()]
        penalties = [dict(r) for r in conn.execute("SELECT * FROM penalties WHERE student_enrolment_no = ? ORDER BY created_at DESC", (enrolment_no,)).fetchall()]
        books = [serialize_book(r) for r in conn.execute("SELECT * FROM books").fetchall()]
        s_row = conn.execute("SELECT * FROM settings WHERE id = 1").fetchone()
        conn.close()
    return jsonify(
        {
            "student": serialize_student(stu_row) if stu_row else sess["user"],
            "allotments": allotments,
            "transactions": transactions,
            "penalties": penalties,
            "books": books,
            "policy": {
                "loanDays": s_row["loan_days"] if s_row else 7,
                "penaltyRate": s_row["penalty_rate"] if s_row else 10,
                "issueLimit": s_row["issue_limit"] if s_row else 3,
                "consentTimeoutHours": s_row["consent_timeout_hours"] if s_row else 24,
                "reminderLeadDays": s_row["reminder_lead_days"] if s_row else 2,
            },
        }
    )


@app.post("/api/student/allotments/<allotment_id>/respond")
def student_respond_allotment(allotment_id: str) -> Response:
    sess = require_role(["student", "admin"])
    if not sess:
        return jsonify({"error": "Authentication required."}), 401
    data = request.get_json(silent=True) or {}
    decision = str(data.get("decision", "")).strip().lower()
    pickup_slot = str(data.get("pickupSlot", "")).strip()
    consent_accepted = bool(data.get("consentAccepted", False))

    if decision not in ("consent", "decline"):
        return jsonify({"error": "decision must be 'consent' or 'decline'."}), 400

    with db_lock:
        conn = get_conn()
        cur = conn.cursor()
        alt = cur.execute("SELECT * FROM allotments WHERE id = ?", (allotment_id,)).fetchone()
        if not alt:
            conn.close()
            return jsonify({"error": "Allotment record not found."}), 404
        if sess["role"] == "student" and alt["student_enrolment_no"] != sess["user"]["enrolmentNo"]:
            conn.close()
            return jsonify({"error": "Forbidden."}), 403
        if alt["state"] != "Allotted":
            conn.close()
            return jsonify({"error": f"Allotment is already {alt['state']}."}), 409

        s_row = cur.execute("SELECT * FROM settings WHERE id = 1").fetchone()
        now_str = iso_now()

        if decision == "decline":
            cur.execute("UPDATE allotments SET state = 'Declined', admin_notified = 1 WHERE id = ?", (allotment_id,))
            adjust_book_stock(cur, alt["book_rfid_uid"], +1)
            msg = f"{alt['student_name']} declined allotment of {alt['book_title']} ({alt['book_rfid_uid']}). Book returned to Available."
            cur.execute(
                "INSERT INTO admin_alerts (id, kind, title, message, is_read, created_at) VALUES (?, 'declined', ?, ?, 0, ?)",
                (f"ALR-{secrets.token_hex(4)}", f"Allotment Declined · {alt['book_title']}", msg, now_str),
            )
            cur.execute(
                "INSERT INTO transactions (id, allotment_id, student_enrolment_no, student_rfid_uid, student_name, book_rfid_uid, book_title, mode, detail, penalty_amount, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, 'decline', ?, 0, ?)",
                (f"TXN-{secrets.token_hex(4)}", allotment_id, alt["student_enrolment_no"], alt["student_rfid_uid"], alt["student_name"], alt["book_rfid_uid"], alt["book_title"], msg, now_str),
            )
            conn.commit()
            conn.close()
            publish_event("allotment_updated", {"allotmentId": allotment_id, "state": "Declined"})
            return jsonify({"ok": True, "state": "Declined", "message": msg})

        # decision == 'consent'
        if not pickup_slot:
            conn.close()
            return jsonify({"error": "Please select a pickup date & time slot."}), 400
        if not consent_accepted:
            conn.close()
            return jsonify({"error": "You must accept the penalty consent checkbox (Rs 10/day after due date)."}), 400

        cur.execute(
            """
            UPDATE allotments
            SET state = 'Consented', pickup_slot = ?, consent_accepted = 1, consent_at = ?
            WHERE id = ?
            """,
            (pickup_slot, now_str, allotment_id),
        )
        cur.execute(
            "UPDATE books SET state = CASE WHEN available_copies <= 0 THEN 'Consented' ELSE state END WHERE rfid_uid = ?",
            (alt["book_rfid_uid"],),
        )

        loan_days = int(alt["loan_days"] or s_row["loan_days"] or 7)
        penalty_rate = int(alt["penalty_rate"] or s_row["penalty_rate"] or 10)
        est_due = (utc_now() + timedelta(days=loan_days)).strftime("%d %b %Y")
        email_body = (
            f"Hello {alt['student_name']},\n\n"
            f"Your consent for '{alt['book_title']}' (Tag: {alt['book_rfid_uid']}) has been recorded.\n"
            f"- Pickup Slot: {pickup_slot}\n"
            f"- Loan Duration: {loan_days} days (est. due {est_due} upon counter handover)\n"
            f"- Penalty Terms: Rs {penalty_rate}/day after due date\n\n"
            f"Please present your student RFID card ({alt['student_rfid_uid']}) at the counter for physical handover."
        )
        ok, email_status = dispatch_email(
            s_row,
            alt["student_email"],
            f"Book Allotment Confirmed: {alt['book_title']}",
            email_body,
        )
        stu_row = cur.execute("SELECT phone FROM students WHERE enrolment_no = ?", (alt["student_enrolment_no"],)).fetchone()
        hook_info = dispatch_sms_whatsapp_hook(stu_row["phone"] if stu_row else "", email_body, s_row)

        detail_msg = f"Consented for pickup ({pickup_slot}) · {loan_days}d loan · Rs {penalty_rate}/day · Email: {email_status}"
        cur.execute(
            "INSERT INTO transactions (id, allotment_id, student_enrolment_no, student_rfid_uid, student_name, book_rfid_uid, book_title, mode, detail, penalty_amount, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, 'consent', ?, 0, ?)",
            (f"TXN-{secrets.token_hex(4)}", allotment_id, alt["student_enrolment_no"], alt["student_rfid_uid"], alt["student_name"], alt["book_rfid_uid"], alt["book_title"], detail_msg, now_str),
        )
        conn.commit()
        conn.close()

    publish_event("allotment_updated", {"allotmentId": allotment_id, "state": "Consented"})
    return jsonify({"ok": True, "state": "Consented", "consentAt": now_str, "emailStatus": email_status, "smsHook": hook_info, "message": detail_msg})


@app.post("/api/admin/books")
def admin_add_book() -> Response:
    if not require_role(["admin"]):
        return jsonify({"error": "Authentication required."}), 401
    data = request.get_json(silent=True) or {}
    title = str(data.get("title", "")).strip()
    author = str(data.get("author", "Faculty Press")).strip()
    category = str(data.get("category", "Core CS")).strip()
    shelf = str(data.get("shelf", "Rack E1")).strip()
    rfid_uid = str(data.get("rfidUid") or data.get("uid") or "").strip().upper()
    summary = str(data.get("summary") or f"Registered RFID asset · Shelved at {shelf}.").strip()
    icon_url = str(data.get("iconUrl") or "")
    cover_src = str(data.get("coverSrc") or "https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?auto=format&fit=crop&w=1200&q=80").strip()
    try:
        total_copies = max(1, min(500, int(data.get("totalCopies") or 5)))
    except (TypeError, ValueError):
        total_copies = 5

    if not title:
        return jsonify({"error": "Book title is required."}), 400
    with db_lock:
        conn = get_conn()
        cur = conn.cursor()
        if not rfid_uid:
            cnt = cur.execute("SELECT COUNT(*) FROM books").fetchone()[0]
            rfid_uid = f"E280-{101 + cnt}Z"
        if cur.execute("SELECT 1 FROM books WHERE UPPER(rfid_uid) = ?", (rfid_uid,)).fetchone():
            conn.close()
            return jsonify({"error": f"RFID tag {rfid_uid} is already registered."}), 409
        book_id = f"book-{secrets.token_hex(4)}"
        cur.execute(
            """
            INSERT INTO books (id, rfid_uid, title, author, subtitle, label, category, shelf, state, demand_score, total_copies, available_copies, summary, icon_url, cover_src, cover_alt)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Available', 88, ?, ?, ?, ?, ?, ?)
            """,
            (book_id, rfid_uid, title, author, f"{total_copies}/{total_copies} left · {shelf}", rfid_uid, category, shelf, total_copies, total_copies, summary, icon_url, cover_src, title),
        )
        cur.execute(
            "UPDATE device_log SET handled_by_admin = 1, book_found = 1, book_title = ? WHERE UPPER(uid) = ?",
            (title, rfid_uid),
        )
        conn.commit()
        books = [serialize_book(r) for r in cur.execute("SELECT * FROM books").fetchall()]
        conn.close()
    return jsonify({"ok": True, "book": next(b for b in books if b["rfidUid"] == rfid_uid), "books": books}), 201


@app.post("/api/admin/books/stock")
def admin_update_book_stock() -> Response:
    if not require_role(["admin"]):
        return jsonify({"error": "Authentication required."}), 401
    data = request.get_json(silent=True) or {}
    rfid_uid = str(data.get("rfidUid") or data.get("uid") or "").strip().upper()
    delta = data.get("delta")
    new_total = data.get("totalCopies")
    if not rfid_uid:
        return jsonify({"error": "rfidUid is required."}), 400
    with db_lock:
        conn = get_conn()
        cur = conn.cursor()
        row = cur.execute("SELECT * FROM books WHERE UPPER(rfid_uid) = ?", (rfid_uid,)).fetchone()
        if not row:
            conn.close()
            return jsonify({"error": f"Book {rfid_uid} not found."}), 404
        cur_total = int(row["total_copies"] or 6)
        cur_avail = int(row["available_copies"] if row["available_copies"] is not None else cur_total)
        checked_out = max(0, cur_total - cur_avail)
        if new_total is not None:
            t = max(checked_out, min(500, int(new_total)))
            a = max(0, t - checked_out)
        else:
            d = int(delta or 0)
            t = max(max(1, checked_out), cur_total + d)
            a = max(0, cur_avail + d)
        st_label = "Available" if a > 0 else ("Issued" if checked_out > 0 else "Allotted")
        cur.execute(
            "UPDATE books SET total_copies = ?, available_copies = ?, state = ?, subtitle = ? WHERE UPPER(rfid_uid) = ?",
            (t, a, st_label, f"{a}/{t} left · {row['shelf']}", rfid_uid),
        )
        conn.commit()
        books = [serialize_book(r) for r in cur.execute("SELECT * FROM books").fetchall()]
        conn.close()
    publish_event("allotment_updated", {"rfidUid": rfid_uid, "availableCopies": a, "totalCopies": t})
    return jsonify({"ok": True, "books": books, "message": f"Updated {rfid_uid} inventory to {a}/{t} available."})


@app.post("/api/student/books/secure")
def student_secure_book() -> Response:
    sess = require_role(["student"])
    if not sess:
        return jsonify({"error": "Student login required to secure a book."}), 401
    data = request.get_json(silent=True) or {}
    rfid_uid = str(data.get("rfidUid") or data.get("bookRfidUid") or "").strip().upper()
    if not rfid_uid:
        return jsonify({"error": "Book RFID UID is required."}), 400

    enrolment_no = sess["user"]["enrolmentNo"]
    with db_lock:
        conn = get_conn()
        cur = conn.cursor()
        s_row = cur.execute("SELECT * FROM settings WHERE id = 1").fetchone()
        s_keys = s_row.keys() if s_row else []
        if s_row and "maintenance_mode" in s_keys and int(s_row["maintenance_mode"] or 0) == 1:
            conn.close()
            return jsonify({"error": "Library self-service is temporarily paused for maintenance."}), 503
        if s_row and "allow_self_secure" in s_keys and int(s_row["allow_self_secure"] or 1) == 0:
            conn.close()
            return jsonify({"error": "Student self-securing is currently disabled by the Head Librarian."}), 403
        stu = cur.execute("SELECT * FROM students WHERE enrolment_no = ?", (enrolment_no,)).fetchone()
        book = cur.execute("SELECT * FROM books WHERE UPPER(rfid_uid) = ?", (rfid_uid,)).fetchone()
        if not stu or not book:
            conn.close()
            return jsonify({"error": "Student or book record not found."}), 404
        if stu["status"] == "Detained":
            conn.close()
            return jsonify({"error": "Detained students cannot secure library books."}), 403
        unpaid = cur.execute(
            "SELECT COALESCE(SUM(amount), 0) FROM penalties WHERE student_enrolment_no = ? AND status = 'Unpaid'",
            (enrolment_no,),
        ).fetchone()[0]
        if unpaid > 0:
            conn.close()
            return jsonify({"error": f"Clear unpaid penalty of ₹{unpaid} before securing another copy."}), 409
        limit = int(s_row["issue_limit"] or 3)
        active_cnt = cur.execute(
            "SELECT COUNT(*) FROM allotments WHERE student_enrolment_no = ? AND state IN ('Allotted', 'Consented', 'Issued')",
            (enrolment_no,),
        ).fetchone()[0]
        if active_cnt >= limit:
            conn.close()
            return jsonify({"error": f"Issue limit reached ({active_cnt}/{limit} active books)."}), 409
        dup = cur.execute(
            "SELECT id FROM allotments WHERE student_enrolment_no = ? AND UPPER(book_rfid_uid) = ? AND state IN ('Allotted', 'Consented', 'Issued')",
            (enrolment_no, rfid_uid),
        ).fetchone()
        if dup:
            conn.close()
            return jsonify({"error": f"You already have an active hold/issue for {book['title']}."}), 409
        avail_copies = int(book["available_copies"] if book["available_copies"] is not None else 0)
        if avail_copies <= 0:
            conn.close()
            return jsonify({"error": f"All copies of {book['title']} are currently secured or issued."}), 409

        timeout_hrs = int(s_row["consent_timeout_hours"] or 24)
        loan_days = int(s_row["loan_days"] or 7)
        penalty_rate = int(s_row["penalty_rate"] or 10)
        now_dt = utc_now()
        exp_dt = now_dt + timedelta(hours=timeout_hrs)
        alt_id = f"ALT-{secrets.token_hex(4)}"

        cur.execute(
            """
            INSERT INTO allotments (
                id, book_id, book_rfid_uid, book_title, book_summary,
                student_enrolment_no, student_name, student_rfid_uid, student_email,
                department, class_name, division, state, loan_days, penalty_rate,
                consent_accepted, expires_at, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Allotted', ?, ?, 0, ?, ?)
            """,
            (
                alt_id,
                book["id"],
                book["rfid_uid"],
                book["title"],
                book["summary"],
                stu["enrolment_no"],
                stu["name"],
                stu["rfid_uid"],
                stu["email"],
                stu["department"],
                stu["class_name"],
                stu["division"],
                loan_days,
                penalty_rate,
                exp_dt.isoformat(),
                now_dt.isoformat(),
            ),
        )
        new_avail, total_c, _ = adjust_book_stock(cur, book["rfid_uid"], -1, "Allotted")
        msg = f"{stu['name']} secured 1 copy of {book['title']} ({book['rfid_uid']}) · {new_avail}/{total_c} copies left in DB."
        cur.execute(
            "INSERT INTO transactions (id, allotment_id, student_enrolment_no, student_rfid_uid, student_name, book_rfid_uid, book_title, mode, detail, penalty_amount, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, 'secure', ?, 0, ?)",
            (f"TXN-{secrets.token_hex(4)}", alt_id, stu["enrolment_no"], stu["rfid_uid"], stu["name"], book["rfid_uid"], book["title"], msg, now_dt.isoformat()),
        )
        alt_row = cur.execute("SELECT * FROM allotments WHERE id = ?", (alt_id,)).fetchone()
        books = [serialize_book(r) for r in cur.execute("SELECT * FROM books").fetchall()]
        conn.commit()
        conn.close()

    publish_event("allotment_updated", {"allotmentId": alt_id, "studentEnrolmentNo": enrolment_no, "state": "Allotted"})
    return jsonify({"ok": True, "allotment": dict(alt_row), "books": books, "message": msg}), 201


@app.post("/api/admin/students")
def admin_add_student() -> Response:
    if not require_role(["admin"]):
        return jsonify({"error": "Authentication required."}), 401
    data = request.get_json(silent=True) or {}
    name = str(data.get("name", "")).strip()
    roll_no = str(data.get("rollNo", "")).strip()
    enrolment_no = str(data.get("enrolmentNo", "")).strip()
    if not name or not roll_no or not enrolment_no:
        return jsonify({"error": "Name, Roll No, and Enrolment No are required."}), 400
    rfid_uid = str(data.get("rfidUid") or f"RFID-STU-{enrolment_no[-4:]}").strip().upper()
    with db_lock:
        conn = get_conn()
        cur = conn.cursor()
        if cur.execute("SELECT 1 FROM students WHERE enrolment_no = ? OR UPPER(rfid_uid) = ?", (enrolment_no, rfid_uid)).fetchone():
            conn.close()
            return jsonify({"error": f"Enrolment {enrolment_no} or RFID {rfid_uid} already exists."}), 409
        cur.execute(
            """
            INSERT INTO students (
                roll_no, enrolment_no, name, rfid_uid, department, class_name, division,
                year, semester, email, phone, avatar_url, role, status, alert_permission, passcode
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Active', 'Verified', ?)
            """,
            (
                roll_no,
                enrolment_no,
                name,
                rfid_uid,
                str(data.get("department", "Computer Science & Engineering")).strip(),
                str(data.get("className", "TY")).strip(),
                str(data.get("division", "A")).strip(),
                str(data.get("year", "Third Year")).strip(),
                str(data.get("semester", "Semester 6")).strip(),
                str(data.get("email") or f"{name.lower().replace(' ', '.')}@ycp.edu.in").strip(),
                str(data.get("phone") or "+91 98230 00000").strip(),
                str(data.get("avatarUrl") or ""),
                str(data.get("role") or "Registered Student").strip(),
                enrolment_no[-4:],
            ),
        )
        conn.commit()
        students = [serialize_student(r) for r in cur.execute("SELECT * FROM students").fetchall()]
        conn.close()
    return jsonify({"ok": True, "student": next(s for s in students if s["enrolmentNo"] == enrolment_no), "students": students}), 201


@app.post("/api/admin/students/status")
def admin_toggle_student_status() -> Response:
    if not require_role(["admin"]):
        return jsonify({"error": "Authentication required."}), 401
    data = request.get_json(silent=True) or {}
    enrolment_no = str(data.get("enrolmentNo", "")).strip()
    with db_lock:
        conn = get_conn()
        cur = conn.cursor()
        row = cur.execute("SELECT * FROM students WHERE enrolment_no = ?", (enrolment_no,)).fetchone()
        if not row:
            conn.close()
            return jsonify({"error": "Student not found."}), 404
        new_status = "Active" if row["status"] == "Detained" else "Detained"
        cur.execute("UPDATE students SET status = ? WHERE enrolment_no = ?", (new_status, enrolment_no))
        conn.commit()
        students = [serialize_student(r) for r in cur.execute("SELECT * FROM students").fetchall()]
        conn.close()
    return jsonify({"ok": True, "student": next(s for s in students if s["enrolmentNo"] == enrolment_no), "students": students})


@app.post("/api/admin/students/alert-permission")
def admin_alert_permission() -> Response:
    if not require_role(["admin"]):
        return jsonify({"error": "Authentication required."}), 401
    data = request.get_json(silent=True) or {}
    enrolment_no = str(data.get("enrolmentNo", "")).strip()
    perm = str(data.get("alertPermission", "Verified")).strip()
    if perm not in ("Verified", "Pending", "Revoked"):
        perm = "Verified"
    with db_lock:
        conn = get_conn()
        cur = conn.cursor()
        cur.execute("UPDATE students SET alert_permission = ? WHERE enrolment_no = ?", (perm, enrolment_no))
        conn.commit()
        students = [serialize_student(r) for r in cur.execute("SELECT * FROM students").fetchall()]
        conn.close()
    return jsonify({"ok": True, "students": students})


@app.put("/api/student/profile")
@app.post("/api/student/profile")
def update_student_profile() -> Response:
    sess = require_role(["student", "admin"])
    if not sess:
        return jsonify({"error": "Authentication required."}), 401
    data = request.get_json(silent=True) or {}
    target_enrol = sess["user"]["enrolmentNo"] if sess["role"] == "student" else str(data.get("enrolmentNo", ""))
    mapping = {
        "name": "name",
        "age": "age",
        "year": "year",
        "semester": "semester",
        "department": "department",
        "className": "class_name",
        "division": "division",
        "cgpa": "cgpa",
        "graduationYear": "graduation_year",
        "college": "college",
        "phone": "phone",
        "email": "email",
        "linkedin": "linkedin",
        "github": "github",
        "preferredSubjects": "preferred_subjects",
        "studyModePref": "study_mode_pref",
        "avatarUrl": "avatar_url",
    }
    updates: list[str] = []
    params: list[Any] = []
    for js_key, col in mapping.items():
        if js_key in data and data[js_key] is not None:
            updates.append(f"{col} = ?")
            params.append(int(data[js_key]) if js_key == "age" else str(data[js_key]))
    if updates:
        params.append(target_enrol)
        with db_lock:
            conn = get_conn()
            conn.execute(f"UPDATE students SET {', '.join(updates)} WHERE enrolment_no = ?", params)
            conn.commit()
            row = conn.execute("SELECT * FROM students WHERE enrolment_no = ?", (target_enrol,)).fetchone()
            conn.close()
            if row:
                stu = serialize_student(row)
                if sess["role"] == "student":
                    sess["user"] = stu
                return jsonify({"ok": True, "message": "Profile & PFP updated successfully.", "student": stu})
    return jsonify({"ok": True, "message": "No changes."})


@app.post("/api/student/alert-request")
def student_alert_request() -> Response:
    sess = require_role(["student", "admin"])
    if not sess:
        return jsonify({"error": "Authentication required."}), 401
    data = request.get_json(silent=True) or {}
    target_enrol = sess["user"]["enrolmentNo"] if sess["role"] == "student" else str(data.get("enrolmentNo", ""))
    with db_lock:
        conn = get_conn()
        cur = conn.cursor()
        if data.get("email"):
            cur.execute("UPDATE students SET email = ? WHERE enrolment_no = ?", (str(data["email"]).strip(), target_enrol))
        if data.get("phone"):
            cur.execute("UPDATE students SET phone = ? WHERE enrolment_no = ?", (str(data["phone"]).strip(), target_enrol))
        cur.execute("UPDATE students SET alert_permission = 'Pending' WHERE enrolment_no = ?", (target_enrol,))
        conn.commit()
        row = cur.execute("SELECT * FROM students WHERE enrolment_no = ?", (target_enrol,)).fetchone()
        students = [serialize_student(r) for r in cur.execute("SELECT * FROM students").fetchall()]
        conn.close()
    stu = serialize_student(row) if row else sess["user"]
    if sess["role"] == "student":
        sess["user"] = stu
    return jsonify({"ok": True, "message": "Email & contact saved and queued for Admin verification.", "student": stu, "students": students})


@app.post("/api/admin/penalties/pay")
def admin_pay_penalty() -> Response:
    if not require_role(["admin"]):
        return jsonify({"error": "Authentication required."}), 401
    data = request.get_json(silent=True) or {}
    pid = str(data.get("id", "")).strip()
    with db_lock:
        conn = get_conn()
        cur = conn.cursor()
        cur.execute("UPDATE penalties SET status = 'Paid', paid_at = ? WHERE id = ?", (iso_now(), pid))
        conn.commit()
        penalties = [dict(r) for r in cur.execute("SELECT * FROM penalties ORDER BY created_at DESC").fetchall()]
        conn.close()
    return jsonify({"ok": True, "penalties": penalties})


@app.post("/api/admin/penalties/waive")
def admin_waive_penalty() -> Response:
    if not require_role(["admin"]):
        return jsonify({"error": "Authentication required."}), 401
    data = request.get_json(silent=True) or {}
    pid = str(data.get("id", "")).strip()
    with db_lock:
        conn = get_conn()
        cur = conn.cursor()
        cur.execute("UPDATE penalties SET status = 'Waived', paid_at = ? WHERE id = ?", (iso_now(), pid))
        conn.commit()
        penalties = [dict(r) for r in cur.execute("SELECT * FROM penalties ORDER BY created_at DESC").fetchall()]
        conn.close()
    return jsonify({"ok": True, "penalties": penalties, "message": "Penalty waived by Admin."})


@app.post("/api/admin/penalties/create")
def admin_create_penalty() -> Response:
    if not require_role(["admin"]):
        return jsonify({"error": "Authentication required."}), 401
    data = request.get_json(silent=True) or {}
    enrol = str(data.get("enrolmentNo", "")).strip()
    book_uid = str(data.get("bookRfidUid", "MANUAL")).strip().upper()
    reason = str(data.get("bookTitle") or "Manual Librarian Fine").strip()
    amount = max(1, int(data.get("amount") or 10))
    days = max(0, int(data.get("daysOverdue") or 1))
    with db_lock:
        conn = get_conn()
        cur = conn.cursor()
        stu = cur.execute("SELECT * FROM students WHERE enrolment_no = ?", (enrol,)).fetchone()
        if not stu:
            conn.close()
            return jsonify({"error": "Student not found."}), 404
        pid = f"PEN-{secrets.token_hex(4).upper()}"
        cur.execute(
            """
            INSERT INTO penalties (id, transaction_id, allotment_id, student_enrolment_no, student_name, book_rfid_uid, book_title, days_overdue, amount, status, created_at)
            VALUES (?, '', '', ?, ?, ?, ?, ?, ?, 'Unpaid', ?)
            """,
            (pid, stu["enrolment_no"], stu["name"], book_uid, reason, days, amount, iso_now()),
        )
        conn.commit()
        penalties = [dict(r) for r in cur.execute("SELECT * FROM penalties ORDER BY created_at DESC").fetchall()]
        conn.close()
    return jsonify({"ok": True, "penalties": penalties, "message": f"Issued ₹{amount} fine to {stu['name']}."}), 201


@app.post("/api/admin/allotments/action")
def admin_allotment_action() -> Response:
    if not require_role(["admin"]):
        return jsonify({"error": "Authentication required."}), 401
    data = request.get_json(silent=True) or {}
    alt_id = str(data.get("id", "")).strip()
    action = str(data.get("action", "")).strip().lower()
    if action not in ("force_issue", "extend", "cancel"):
        return jsonify({"error": "Invalid allotment action."}), 400
    with db_lock:
        conn = get_conn()
        cur = conn.cursor()
        alt = cur.execute("SELECT * FROM allotments WHERE id = ?", (alt_id,)).fetchone()
        if not alt:
            conn.close()
            return jsonify({"error": "Allotment not found."}), 404
        s_row = cur.execute("SELECT * FROM settings WHERE id = 1").fetchone()
        now = utc_now()
        now_str = now.isoformat()
        if action == "force_issue":
            if alt["state"] not in ("Allotted", "Consented"):
                conn.close()
                return jsonify({"error": f"Cannot force-issue from state {alt['state']}."}), 409
            loan_days = int(alt["loan_days"] or (s_row["loan_days"] if s_row else 7))
            due_str = (now + timedelta(days=loan_days)).isoformat()
            cur.execute(
                "UPDATE allotments SET state = 'Issued', consent_accepted = 1, consent_at = COALESCE(NULLIF(consent_at, ''), ?), issued_at = ?, due_at = ? WHERE id = ?",
                (now_str, now_str, due_str, alt_id),
            )
            detail = f"Admin force-issued {alt['book_title']} to {alt['student_name']} · Due {due_str[:10]}"
            cur.execute(
                "INSERT INTO transactions (id, allotment_id, student_enrolment_no, student_rfid_uid, student_name, book_rfid_uid, book_title, mode, detail, penalty_amount, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, 'admin_force_issue', ?, 0, ?)",
                (f"TXN-{secrets.token_hex(4)}", alt_id, alt["student_enrolment_no"], alt["student_rfid_uid"], alt["student_name"], alt["book_rfid_uid"], alt["book_title"], detail, now_str),
            )
        elif action == "extend":
            if alt["state"] != "Issued":
                conn.close()
                return jsonify({"error": "Only Issued books can be extended."}), 409
            ext_days = max(1, min(60, int(data.get("days") or 7)))
            base_due = datetime.fromisoformat(alt["due_at"]) if alt["due_at"] else now
            if base_due.tzinfo is None:
                base_due = base_due.replace(tzinfo=timezone.utc)
            next_due = (max(now, base_due) + timedelta(days=ext_days)).isoformat()
            cur.execute("UPDATE allotments SET due_at = ?, notified_two_day = 0 WHERE id = ?", (next_due, alt_id))
            detail = f"Admin extended due date +{ext_days}d to {next_due[:10]}"
            cur.execute(
                "INSERT INTO transactions (id, allotment_id, student_enrolment_no, student_rfid_uid, student_name, book_rfid_uid, book_title, mode, detail, penalty_amount, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, 'admin_extend', ?, 0, ?)",
                (f"TXN-{secrets.token_hex(4)}", alt_id, alt["student_enrolment_no"], alt["student_rfid_uid"], alt["student_name"], alt["book_rfid_uid"], alt["book_title"], detail, now_str),
            )
        else:
            if alt["state"] not in ("Allotted", "Consented", "Issued"):
                conn.close()
                return jsonify({"error": f"Allotment is already {alt['state']}."}), 409
            next_state = "Returned" if alt["state"] == "Issued" else "Declined"
            cur.execute(
                "UPDATE allotments SET state = ?, returned_at = CASE WHEN ? = 'Returned' THEN ? ELSE returned_at END WHERE id = ?",
                (next_state, next_state, now_str, alt_id),
            )
            adjust_book_stock(cur, alt["book_rfid_uid"], +1)
            detail = f"Admin revoked/cancelled {alt['book_title']} ({alt['state']} -> {next_state})"
            cur.execute(
                "INSERT INTO transactions (id, allotment_id, student_enrolment_no, student_rfid_uid, student_name, book_rfid_uid, book_title, mode, detail, penalty_amount, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, 'admin_cancel', ?, 0, ?)",
                (f"TXN-{secrets.token_hex(4)}", alt_id, alt["student_enrolment_no"], alt["student_rfid_uid"], alt["student_name"], alt["book_rfid_uid"], alt["book_title"], detail, now_str),
            )
        conn.commit()
        conn.close()
    publish_event("allotment_updated", {"allotmentId": alt_id, "action": action})
    return jsonify({"ok": True, "message": detail})


@app.route("/api/admin/books/<book_id>", methods=["PUT", "DELETE"])
def admin_manage_book(book_id: str) -> Response:
    if not require_role(["admin"]):
        return jsonify({"error": "Authentication required."}), 401
    with db_lock:
        conn = get_conn()
        cur = conn.cursor()
        row = cur.execute("SELECT * FROM books WHERE id = ?", (book_id,)).fetchone()
        if not row:
            conn.close()
            return jsonify({"error": "Book not found."}), 404
        if request.method == "DELETE":
            active = cur.execute(
                "SELECT COUNT(*) FROM allotments WHERE UPPER(book_rfid_uid) = UPPER(?) AND state IN ('Allotted', 'Consented', 'Issued')",
                (row["rfid_uid"],),
            ).fetchone()[0]
            if active > 0:
                conn.close()
                return jsonify({"error": f"Cannot delete '{row['title']}' while {active} copy/copies are active."}), 409
            cur.execute("DELETE FROM books WHERE id = ?", (book_id,))
            conn.commit()
            books = [serialize_book(r) for r in cur.execute("SELECT * FROM books").fetchall()]
            conn.close()
            return jsonify({"ok": True, "books": books, "message": f"Removed '{row['title']}' from catalog."})
        data = request.get_json(silent=True) or {}
        title = str(data.get("title") or row["title"]).strip()
        author = str(data.get("author") or row["author"]).strip()
        category = str(data.get("category") or row["category"]).strip()
        shelf = str(data.get("shelf") or row["shelf"]).strip()
        state = str(data.get("state") or row["state"]).strip()
        next_qr = str(data.get("qrCode") or data.get("rfidUid") or row["rfid_uid"]).strip().upper()
        if next_qr != str(row["rfid_uid"]).upper():
            if cur.execute("SELECT 1 FROM books WHERE UPPER(rfid_uid) = ? AND id != ?", (next_qr, book_id)).fetchone():
                conn.close()
                return jsonify({"error": f"QR code {next_qr} is already allotted to another book."}), 409
            cur.execute("UPDATE allotments SET book_rfid_uid = ? WHERE UPPER(book_rfid_uid) = ?", (next_qr, str(row["rfid_uid"]).upper()))
        avail = int(row["available_copies"] if row["available_copies"] is not None else 6)
        total = int(row["total_copies"] if row["total_copies"] is not None else 6)
        subtitle = f"{avail}/{total} left · {shelf}"
        cur.execute(
            "UPDATE books SET rfid_uid = ?, label = ?, title = ?, author = ?, category = ?, shelf = ?, state = ?, subtitle = ? WHERE id = ?",
            (next_qr, next_qr, title, author, category, shelf, state, subtitle, book_id),
        )
        conn.commit()
        books = [serialize_book(r) for r in cur.execute("SELECT * FROM books").fetchall()]
        conn.close()
    return jsonify({"ok": True, "books": books, "message": f"Updated '{title}'."})


@app.route("/api/admin/students/<enrolment_no>", methods=["PUT", "DELETE"])
def admin_manage_student(enrolment_no: str) -> Response:
    if not require_role(["admin"]):
        return jsonify({"error": "Authentication required."}), 401
    with db_lock:
        conn = get_conn()
        cur = conn.cursor()
        row = cur.execute("SELECT * FROM students WHERE enrolment_no = ?", (enrolment_no,)).fetchone()
        if not row:
            conn.close()
            return jsonify({"error": "Student not found."}), 404
        if request.method == "DELETE":
            active = cur.execute(
                "SELECT COUNT(*) FROM allotments WHERE student_enrolment_no = ? AND state IN ('Allotted', 'Consented', 'Issued')",
                (enrolment_no,),
            ).fetchone()[0]
            unpaid = cur.execute(
                "SELECT COALESCE(SUM(amount), 0) FROM penalties WHERE student_enrolment_no = ? AND status = 'Unpaid'",
                (enrolment_no,),
            ).fetchone()[0]
            if active > 0 or unpaid > 0:
                conn.close()
                return jsonify({"error": "Resolve active books and unpaid fines before deleting student."}), 409
            cur.execute("DELETE FROM students WHERE enrolment_no = ?", (enrolment_no,))
            conn.commit()
            students = [serialize_student(r) for r in cur.execute("SELECT * FROM students").fetchall()]
            conn.close()
            return jsonify({"ok": True, "students": students, "message": f"Removed student {row['name']}."})
        data = request.get_json(silent=True) or {}
        cur.execute(
            """
            UPDATE students SET
                name = ?, roll_no = ?, department = ?, class_name = ?, division = ?,
                email = ?, phone = ?, role = ?, status = ?, alert_permission = ?
            WHERE enrolment_no = ?
            """,
            (
                str(data.get("name") or row["name"]).strip(),
                str(data.get("rollNo") or row["roll_no"]).strip(),
                str(data.get("department") or row["department"]).strip(),
                str(data.get("className") or row["class_name"]).strip(),
                str(data.get("division") or row["division"]).strip(),
                str(data.get("email") if data.get("email") is not None else row["email"]).strip(),
                str(data.get("phone") if data.get("phone") is not None else row["phone"]).strip(),
                str(data.get("role") or row["role"]).strip(),
                str(data.get("status") or row["status"]).strip(),
                str(data.get("alertPermission") or row["alert_permission"]).strip(),
                enrolment_no,
            ),
        )
        conn.commit()
        students = [serialize_student(r) for r in cur.execute("SELECT * FROM students").fetchall()]
        conn.close()
    return jsonify({"ok": True, "students": students, "message": f"Updated {enrolment_no} access & profile."})


@app.post("/api/admin/students/reset-passcode")
def admin_reset_student_passcode() -> Response:
    if not require_role(["admin"]):
        return jsonify({"error": "Authentication required."}), 401
    data = request.get_json(silent=True) or {}
    enrol = str(data.get("enrolmentNo", "")).strip()
    new_pass = str(data.get("passcode") or "").strip()
    with db_lock:
        conn = get_conn()
        cur = conn.cursor()
        row = cur.execute("SELECT * FROM students WHERE enrolment_no = ?", (enrol,)).fetchone()
        if not row:
            conn.close()
            return jsonify({"error": "Student not found."}), 404
        final_pass = new_pass if len(new_pass) >= 4 else enrol[-4:]
        cur.execute("UPDATE students SET passcode = ? WHERE enrolment_no = ?", (final_pass, enrol))
        conn.commit()
        conn.close()
    return jsonify({"ok": True, "message": f"Passcode for {row['name']} reset to '{final_pass}'."})


@app.post("/api/admin/device-logs/clear")
def admin_clear_device_logs() -> Response:
    if not require_role(["admin"]):
        return jsonify({"error": "Authentication required."}), 401
    with db_lock:
        conn = get_conn()
        conn.execute("DELETE FROM device_log")
        conn.commit()
        conn.close()
    return jsonify({"ok": True, "message": "QR scan logs cleared."})


@app.post("/api/admin/alerts/clear")
def admin_clear_alerts() -> Response:
    if not require_role(["admin"]):
        return jsonify({"error": "Authentication required."}), 401
    with db_lock:
        conn = get_conn()
        conn.execute("UPDATE admin_alerts SET is_read = 1")
        conn.commit()
        conn.close()
    return jsonify({"ok": True})


@app.route("/api/admin/settings", methods=["GET", "POST"])
def admin_settings() -> Response:
    if not require_role(["admin"]):
        return jsonify({"error": "Authentication required."}), 401
    with db_lock:
        conn = get_conn()
        cur = conn.cursor()
        if request.method == "POST":
            data = request.get_json(silent=True) or {}
            row = cur.execute("SELECT * FROM settings WHERE id = 1").fetchone()
            gmail = data.get("gmail") or {}
            sms = data.get("sms") or {}
            raw_pass = str(gmail.get("appPassword", ""))
            next_pass = row["gmail_app_password"] if ("••" in raw_pass or not raw_pass) else raw_pass
            cur.execute(
                """
                UPDATE settings SET
                    loan_days = ?,
                    penalty_rate = ?,
                    issue_limit = ?,
                    consent_timeout_hours = ?,
                    reminder_lead_days = ?,
                    device_api_key = ?,
                    gmail_enabled = ?,
                    gmail_sender = ?,
                    gmail_app_password = ?,
                    smtp_host = ?,
                    smtp_port = ?,
                    sms_hook_enabled = ?,
                    allow_self_secure = ?,
                    maintenance_mode = ?,
                    updated_at = ?
                WHERE id = 1
                """,
                (
                    max(1, int(data.get("loanDays", row["loan_days"]))),
                    max(0, int(data.get("penaltyRate", row["penalty_rate"]))),
                    max(1, int(data.get("issueLimit", row["issue_limit"]))),
                    max(1, int(data.get("consentTimeoutHours", row["consent_timeout_hours"]))),
                    max(1, int(data.get("leadDays", row["reminder_lead_days"]))),
                    str(data.get("deviceApiKey") or row["device_api_key"]).strip(),
                    1 if gmail.get("enabled", row["gmail_enabled"]) else 0,
                    str(gmail.get("senderEmail", row["gmail_sender"])).strip(),
                    next_pass,
                    str(gmail.get("smtpHost", row["smtp_host"])).strip(),
                    int(gmail.get("smtpPort", row["smtp_port"])),
                    1 if sms.get("enabled", row["sms_hook_enabled"]) else 0,
                    1 if data.get("allowSelfSecure", bool(row["allow_self_secure"]) if "allow_self_secure" in row.keys() else True) else 0,
                    1 if data.get("maintenanceMode", bool(row["maintenance_mode"]) if "maintenance_mode" in row.keys() else False) else 0,
                    iso_now(),
                ),
            )
            conn.commit()
        s_row = cur.execute("SELECT * FROM settings WHERE id = 1").fetchone()
        conn.close()
    return jsonify({"ok": True, "message": "Settings & SMTP credentials saved in SQLite.", "settings": serialize_settings(s_row)})


@app.post("/api/admin/settings/test")
def admin_test_settings() -> Response:
    if not require_role(["admin"]):
        return jsonify({"error": "Authentication required."}), 401
    data = request.get_json(silent=True) or {}
    channel = str(data.get("channel", "gmail")).lower()
    with db_lock:
        conn = get_conn()
        s_row = conn.execute("SELECT * FROM settings WHERE id = 1").fetchone()
        conn.close()
    if channel == "gmail":
        _, status_msg = dispatch_email(
            s_row,
            s_row["gmail_sender"],
            "AI Library SMTP Test",
            "Test reminder from Python Flask SQLite scheduler.",
        )
        return jsonify({"ok": True, "message": status_msg})
    hook = dispatch_sms_whatsapp_hook("+91 98230 00137", "Test stub", s_row)
    return jsonify({"ok": True, "message": hook["note"], "hook": hook})


@app.post("/api/admin/scheduler/run")
def admin_run_scheduler() -> Response:
    if not require_role(["admin"]):
        return jsonify({"error": "Authentication required."}), 401
    data = request.get_json(silent=True) or {}
    res = run_scheduler_tick(force_send=bool(data.get("forceSend", True)))
    return jsonify({"ok": True, **res, "message": f"Scheduler sweep complete: {res['expiredCount']} expired, {res['remindedCount']} reminders sent."})


@app.get("/")
@app.get("/<path:req_path>")
def serve_spa(req_path: str = "") -> Response:
    if req_path.startswith("api/"):
        return jsonify({"error": "Not found"}), 404
    if DIST_DIR.exists():
        candidate = DIST_DIR / req_path
        if req_path and candidate.is_file():
            return send_from_directory(str(DIST_DIR), req_path)
        return send_from_directory(str(DIST_DIR), "index.html")
    return jsonify({"status": "Flask RFID Backend running", "port": PORT})


if __name__ == "__main__":
    init_db()
    threading.Thread(target=scheduler_loop, daemon=True).start()
    print(f"Flask + SQLite RFID server listening on http://localhost:{PORT} (db: {DB_PATH})")
    app.run(host="0.0.0.0", port=PORT, threaded=True)
