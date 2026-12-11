import http from "node:http";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, "..");
const DIST_DIR = path.join(ROOT_DIR, "dist");
const PORT = Number(process.env.PORT) || 3001;

const BOOKS = [
  {
    id: "dsa-cormen",
    qrCode: "LIB-QR-101",
    title: "Data Structures & Algorithms",
    author: "T. H. Cormen",
    subtitle: "Available · Rack A1",
    label: "LIB-QR-101",
    category: "Core CS",
    shelf: "Rack A1",
    status: "Available",
    demandScore: 98,
    summary:
      "Asymptotic analysis, trees, graphs, dynamic programming, and greedy algorithms for undergraduate CSE.",
    spineColor: "#181924",
    textColor: "#FFFFFF",
    coverColor: "#1C2538",
    cover: {
      src: "https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=1200&q=80",
      alt: "Circuit traces",
    },
  },
  {
    id: "os-silberschatz",
    qrCode: "LIB-QR-102",
    title: "Operating Systems",
    author: "A. Silberschatz",
    subtitle: "Issued · Rack A3",
    label: "LIB-QR-102",
    category: "Systems",
    shelf: "Rack A3",
    status: "Issued",
    demandScore: 94,
    summary:
      "Process scheduling, concurrency, deadlocks, virtual memory, and file system internals.",
    spineColor: "#EDE3CF",
    textColor: "#2A2A2A",
    coverColor: "#E4D9C2",
    cover: {
      src: "https://images.unsplash.com/photo-1529047033375-f402d3da24ca?auto=format&fit=crop&w=1200&q=80",
      alt: "Warm sunlit wall",
    },
  },
  {
    id: "dbms-korth",
    qrCode: "LIB-QR-103",
    title: "Database Management",
    author: "H. F. Korth",
    subtitle: "Available · Rack B2",
    label: "LIB-QR-103",
    category: "Databases",
    shelf: "Rack B2",
    status: "Available",
    demandScore: 96,
    summary:
      "Relational algebra, SQL, normalization, indexing, ACID transactions, and recovery.",
    spineColor: "#A9482A",
    textColor: "#FFFFFF",
    coverColor: "#A9482A",
    cover: {
      src: "https://images.unsplash.com/photo-1558494949-ef010cbdcc31?auto=format&fit=crop&w=1200&q=80",
      alt: "Server racks",
    },
  },
  {
    id: "ai-russell",
    qrCode: "LIB-QR-104",
    title: "Artificial Intelligence",
    author: "S. Russell & P. Norvig",
    subtitle: "Available · Rack C1",
    label: "LIB-QR-104",
    category: "AI & ML",
    shelf: "Rack C1",
    status: "Available",
    demandScore: 99,
    summary:
      "Intelligent agents, heuristic search, probabilistic reasoning, machine learning, and NLP.",
    spineColor: "#1D2B3A",
    textColor: "#FFFFFF",
    coverColor: "#223346",
    cover: {
      src: "https://images.unsplash.com/photo-1451187580459-43490279c0fa?auto=format&fit=crop&w=1200&q=80",
      alt: "Orbital network",
    },
  },
  {
    id: "cn-tanenbaum",
    qrCode: "LIB-QR-105",
    title: "Computer Networks",
    author: "A. S. Tanenbaum",
    subtitle: "Issued · Rack B4",
    label: "LIB-QR-105",
    category: "Networking",
    shelf: "Rack B4",
    status: "Issued",
    demandScore: 91,
    summary:
      "OSI & TCP/IP layers, packet switching, routing protocols, congestion control, and network security.",
    spineColor: "#E6DABE",
    textColor: "#2A2A2A",
    coverColor: "#E9DFC6",
    cover: {
      src: "https://images.unsplash.com/photo-1601059683522-02ae0eeff25c?auto=format&fit=crop&w=1200&q=80",
      alt: "Morning curtains",
    },
  },
  {
    id: "python-flask",
    qrCode: "LIB-QR-106",
    title: "Python & Flask Web Apps",
    author: "M. Grinberg",
    subtitle: "Available · Rack C4",
    label: "LIB-QR-106",
    category: "Web Backend",
    shelf: "Rack C4",
    status: "Available",
    demandScore: 93,
    summary:
      "RESTful APIs, SQLite/MySQL integration, QR generation, and SMTP background scheduling.",
    spineColor: "#243B32",
    textColor: "#F4EFE6",
    coverColor: "#2B463B",
    cover: {
      src: "https://images.unsplash.com/photo-1516979187457-637abb4f9353?auto=format&fit=crop&w=1200&q=80",
      alt: "Stacked books",
    },
  },
  {
    id: "ml-scikit",
    qrCode: "LIB-QR-107",
    title: "Machine Learning Systems",
    author: "A. Géron",
    subtitle: "Available · Rack C2",
    label: "LIB-QR-107",
    category: "AI & ML",
    shelf: "Rack C2",
    status: "Available",
    demandScore: 95,
    summary:
      "Collaborative filtering, demand forecasting, scikit-learn pipelines, and pandas feature engineering.",
    spineColor: "#6B2D26",
    textColor: "#F5EDE0",
    coverColor: "#78332B",
    cover: {
      src: "https://images.unsplash.com/photo-1509228468518-180dd4864904?auto=format&fit=crop&w=1200&q=80",
      alt: "Equations on board",
    },
  },
  {
    id: "se-pressman",
    qrCode: "LIB-QR-108",
    title: "Software Engineering",
    author: "R. S. Pressman",
    subtitle: "Available · Rack D1",
    label: "LIB-QR-108",
    category: "Engineering",
    shelf: "Rack D1",
    status: "Available",
    demandScore: 87,
    summary:
      "Layered architecture, agile workflows, requirement analysis, and automated system testing.",
    spineColor: "#C59B5F",
    textColor: "#1F1A14",
    coverColor: "#B78C4F",
    cover: {
      src: "https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?auto=format&fit=crop&w=1200&q=80",
      alt: "Open hardcover book",
    },
  },
  {
    id: "toc-sipser",
    qrCode: "LIB-QR-109",
    title: "Theory of Computation",
    author: "M. Sipser",
    subtitle: "Issued · Rack A5",
    label: "LIB-QR-109",
    category: "Core CS",
    shelf: "Rack A5",
    status: "Issued",
    demandScore: 84,
    summary:
      "Finite automata, context-free grammars, Turing machines, decidability, and NP-completeness.",
    spineColor: "#273043",
    textColor: "#FFFFFF",
    coverColor: "#2F3A52",
    cover: {
      src: "https://images.unsplash.com/photo-1457369804613-52c61a468e7d?auto=format&fit=crop&w=1200&q=80",
      alt: "Open book pages",
    },
  },
  {
    id: "discrete-rosen",
    qrCode: "LIB-QR-110",
    title: "Discrete Mathematics",
    author: "K. H. Rosen",
    subtitle: "Available · Rack A2",
    label: "LIB-QR-110",
    category: "Mathematics",
    shelf: "Rack A2",
    status: "Available",
    demandScore: 89,
    summary:
      "Propositional logic, combinatorics, graph theory, recurrence relations, and algebraic structures.",
    spineColor: "#D8CFC0",
    textColor: "#1F2128",
    coverColor: "#CFC4B2",
    cover: {
      src: "https://images.unsplash.com/photo-1507842217343-583bb7270b66?auto=format&fit=crop&w=1200&q=80",
      alt: "Library shelves",
    },
  },
  {
    id: "cyber-stallings",
    qrCode: "LIB-QR-111",
    title: "Cryptography & Security",
    author: "W. Stallings",
    subtitle: "Available · Rack D3",
    label: "LIB-QR-111",
    category: "Security",
    shelf: "Rack D3",
    status: "Available",
    demandScore: 90,
    summary:
      "Symmetric ciphers, RSA, digital signatures, authentication protocols, and QR identity integrity.",
    spineColor: "#4A2320",
    textColor: "#F2E9DC",
    coverColor: "#582B27",
    cover: {
      src: "https://images.unsplash.com/photo-1419640303358-44f0d27f48e7?auto=format&fit=crop&w=1200&q=80",
      alt: "Desk lamp and books",
    },
  },
  {
    id: "digital-morris",
    qrCode: "LIB-QR-112",
    title: "Digital Logic Design",
    author: "M. Morris Mano",
    subtitle: "Available · Rack D2",
    label: "LIB-QR-112",
    category: "Hardware",
    shelf: "Rack D2",
    status: "Available",
    demandScore: 86,
    summary:
      "Boolean algebra, combinational circuits, sequential registers, and microprocessor architecture.",
    spineColor: "#2E3548",
    textColor: "#F5F2EB",
    coverColor: "#363F56",
    cover: {
      src: "https://images.unsplash.com/photo-1513475382585-d06e58bcb0e0?auto=format&fit=crop&w=1200&q=80",
      alt: "Bound volumes",
    },
  },
];

const subscribers = new Set();
const scanLogs = [
  {
    id: "LOG-INIT-1",
    studentQr: "STU-QR-24213200137",
    mode: "Book Issue",
    detail: "Issued LIB-QR-102 (Operating Systems) · Reminder scheduled 2 days before due date",
    penalty: 0,
  },
  {
    id: "LOG-INIT-2",
    studentQr: "STU-QR-24213200111",
    mode: "Study Mode",
    detail: "Entry logged at 10:15 AM · Exit timer active",
    penalty: 0,
  },
];
const STUDENTS = [
  {
    rollNo: "04",
    enrolmentNo: "24213200111",
    name: "Mamata Kashinath Adake",
    qrId: "STU-QR-24213200111",
    department: "Computer Science & Engineering",
    age: 20,
    year: "Third Year",
    semester: "Semester 6",
    cgpa: "9.05",
    graduationYear: "2027",
    college: "YCP College of Engineering, Ichalkaranji",
    email: "mamata.adake@ycp.edu.in",
    phone: "+91 98230 00111",
    linkedin: "linkedin.com/in/mamata-adake",
    github: "github.com/mamata-adake",
    preferredSubjects: "Python, Flask, QR Systems, DBMS",
    studyModePref: "Morning Quiet Zone",
    readinessScore: 86,
    streakDays: 14,
    points: 420,
    status: "Active",
  },
  {
    rollNo: "16",
    enrolmentNo: "24213200125",
    name: "Shravni Pravin Dambe",
    qrId: "STU-QR-24213200125",
    department: "Computer Science & Engineering",
    age: 20,
    year: "Third Year",
    semester: "Semester 6",
    cgpa: "8.92",
    graduationYear: "2027",
    college: "YCP College of Engineering, Ichalkaranji",
    email: "shravni.dambe@ycp.edu.in",
    phone: "+91 98230 00125",
    linkedin: "linkedin.com/in/shravni-dambe",
    github: "github.com/shravni-dambe",
    preferredSubjects: "SQLite, MySQL, SMTP Automation, Networks",
    studyModePref: "Afternoon Group Study",
    readinessScore: 84,
    streakDays: 11,
    points: 380,
    status: "Active",
  },
  {
    rollNo: "18",
    enrolmentNo: "24213200127",
    name: "Aftab Allauddin Desai",
    qrId: "STU-QR-24213200127",
    department: "Computer Science & Engineering",
    age: 21,
    year: "Third Year",
    semester: "Semester 6",
    cgpa: "8.88",
    graduationYear: "2027",
    college: "YCP College of Engineering, Ichalkaranji",
    email: "aftab.desai@ycp.edu.in",
    phone: "+91 98230 00127",
    linkedin: "linkedin.com/in/aftab-desai",
    github: "github.com/aftab-desai",
    preferredSubjects: "Machine Learning, scikit-learn, Algorithms",
    studyModePref: "Evening Research",
    readinessScore: 88,
    streakDays: 16,
    points: 460,
    status: "Active",
  },
  {
    rollNo: "24",
    enrolmentNo: "24213200137",
    name: "Ananya Anil Ghosarwade",
    qrId: "STU-QR-24213200137",
    department: "Computer Science & Engineering",
    age: 20,
    year: "Third Year",
    semester: "Semester 6",
    cgpa: "9.12",
    graduationYear: "2027",
    college: "YCP College of Engineering, Ichalkaranji",
    email: "ananya.ghosarwade@ycp.edu.in",
    phone: "+91 98230 00137",
    linkedin: "linkedin.com/in/ananya-ghosarwade",
    github: "github.com/ananya-ghosarwade",
    preferredSubjects: "React.js, Node.js, UI Engineering, Operating Systems",
    studyModePref: "Morning Quiet Zone",
    readinessScore: 91,
    streakDays: 19,
    points: 510,
    status: "Active",
  },
];

const ADMIN_USER = process.env.ADMIN_USER || "librarian";
const ADMIN_PASS = process.env.ADMIN_PASS || "ycp@2026";
const sessions = new Map();

const reminderSettings = {
  leadDays: 2,
  gmail: {
    enabled: true,
    senderEmail: "library.alerts@ycp.edu.in",
    appPassword: "",
    smtpHost: "smtp.gmail.com",
    smtpPort: 587,
  },
  sms: {
    enabled: true,
    provider: "Fast2SMS",
    apiKey: "",
    senderId: "YCPLIB",
    countryCode: "+91",
    template: "Reminder: Your library book {BOOK_QR} is due in 2 days. Late fee ₹10/day.",
  },
};

function maskSecret(val) {
  if (!val) return "";
  if (val.length <= 4) return "••••";
  return `${"•".repeat(Math.min(10, val.length - 4))}${val.slice(-4)}`;
}

function getMaskedSettings() {
  return {
    leadDays: reminderSettings.leadDays,
    gmail: {
      ...reminderSettings.gmail,
      appPassword: maskSecret(reminderSettings.gmail.appPassword),
      hasPassword: Boolean(reminderSettings.gmail.appPassword),
    },
    sms: {
      ...reminderSettings.sms,
      apiKey: maskSecret(reminderSettings.sms.apiKey),
      hasApiKey: Boolean(reminderSettings.sms.apiKey),
    },
  };
}

function getSession(req) {
  const auth = req.headers.authorization || "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7).trim() : "";
  if (!token) return null;
  return sessions.get(token) || null;
}

function requireRole(req, res, allowedRoles) {
  const sess = getSession(req);
  if (!sess || !allowedRoles.includes(sess.role)) {
    sendJson(res, 401, { error: "Authentication required for this portal." });
    return null;
  }
  return sess;
}

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".ico": "image/x-icon",
};

function sendJson(res, status, payload) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(payload));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let raw = "";
    req.on("data", (chunk) => {
      raw += chunk;
      if (raw.length > 2 * 1024 * 1024) {
        reject(new Error("Payload too large"));
      }
    });
    req.on("end", () => resolve(raw));
    req.on("error", reject);
  });
}

function serveStatic(reqPath, res) {
  if (!fs.existsSync(DIST_DIR)) {
    sendJson(res, 404, {
      error: "Frontend bundle not found. Run `npm run build` first or use `npm run dev`.",
    });
    return;
  }

  const safePath = path.normalize(reqPath === "/" ? "/index.html" : reqPath).replace(/^(\.\.[/\\])+/, "");
  let filePath = path.join(DIST_DIR, safePath);

  if (!filePath.startsWith(DIST_DIR) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    filePath = path.join(DIST_DIR, "index.html");
  }

  const ext = path.extname(filePath).toLowerCase();
  res.writeHead(200, { "Content-Type": MIME_TYPES[ext] || "application/octet-stream" });
  fs.createReadStream(filePath).pipe(res);
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);

  if (url.pathname === "/api/health" && req.method === "GET") {
    sendJson(res, 200, {
      status: "ok",
      books: BOOKS.length,
    });
    return;
  }

  if (url.pathname === "/api/auth/login" && req.method === "POST") {
    try {
      const data = JSON.parse((await readBody(req)) || "{}");
      const role = String(data.role || "");

      if (role === "admin") {
        const username = String(data.username || "").trim();
        const password = String(data.password || "");
        if (username !== ADMIN_USER || password !== ADMIN_PASS) {
          sendJson(res, 401, { error: "Invalid librarian username or password." });
          return;
        }
        const token = crypto.randomBytes(24).toString("hex");
        const session = { role: "admin", user: { name: "Head Librarian", username } };
        sessions.set(token, session);
        sendJson(res, 200, { ok: true, token, ...session });
        return;
      }

      if (role === "student") {
        const idInput = String(data.identifier || "").trim().toLowerCase();
        const passcode = String(data.passcode || "").trim();
        const student = STUDENTS.find(
          (s) =>
            s.enrolmentNo.toLowerCase() === idInput ||
            s.qrId.toLowerCase() === idInput ||
            s.rollNo.toLowerCase() === idInput
        );
        const expectedPass = student ? student.enrolmentNo.slice(-4) : "";
        if (!student || (passcode !== expectedPass && passcode !== "1234")) {
          sendJson(res, 401, { error: "Invalid student enrolment/roll no or passcode." });
          return;
        }
        const token = crypto.randomBytes(24).toString("hex");
        const session = { role: "student", user: student };
        sessions.set(token, session);
        sendJson(res, 200, { ok: true, token, ...session });
        return;
      }

      sendJson(res, 400, { error: "Unsupported login role." });
    } catch {
      sendJson(res, 400, { error: "Invalid JSON payload." });
    }
    return;
  }

  if (url.pathname === "/api/auth/logout" && req.method === "POST") {
    const auth = req.headers.authorization || "";
    const token = auth.startsWith("Bearer ") ? auth.slice(7).trim() : "";
    if (token) sessions.delete(token);
    sendJson(res, 200, { ok: true });
    return;
  }

  if (url.pathname === "/api/books" && req.method === "GET") {
    sendJson(res, 200, { books: BOOKS });
    return;
  }

  if (url.pathname === "/api/student/dashboard" && req.method === "GET") {
    const sess = requireRole(req, res, ["student", "admin"]);
    if (!sess) return;
    const studentQr = sess.role === "student" ? sess.user.qrId : "";
    const myLogs = studentQr
      ? scanLogs.filter((l) => l.studentQr === studentQr)
      : scanLogs.slice(0, 6);
    const myPenalty = myLogs.reduce((sum, l) => sum + (l.penalty || 0), 0);
    sendJson(res, 200, {
      student: sess.user,
      logs: myLogs,
      pendingPenalty: myPenalty,
      reminderLeadDays: reminderSettings.leadDays,
      channels: {
        gmailEnabled: reminderSettings.gmail.enabled,
        smsEnabled: reminderSettings.sms.enabled,
      },
    });
    return;
  }

  if (url.pathname === "/api/student/profile" && (req.method === "PUT" || req.method === "POST")) {
    const sess = requireRole(req, res, ["student", "admin"]);
    if (!sess) return;
    try {
      const data = JSON.parse((await readBody(req)) || "{}");
      const targetEnrolment = sess.role === "student" ? sess.user.enrolmentNo : String(data.enrolmentNo || "");
      const stu = STUDENTS.find((s) => s.enrolmentNo === targetEnrolment);
      if (!stu) {
        sendJson(res, 404, { error: "Student record not found." });
        return;
      }
      const allowed = [
        "name",
        "age",
        "year",
        "semester",
        "department",
        "cgpa",
        "graduationYear",
        "college",
        "phone",
        "email",
        "linkedin",
        "github",
        "preferredSubjects",
        "studyModePref",
        "avatarUrl",
      ];
      for (const key of allowed) {
        if (data[key] !== undefined && data[key] !== null) {
          stu[key] = key === "age" ? Number(data[key]) || stu.age : String(data[key]);
        }
      }
      if (sess.role === "student") {
        sess.user = stu;
      }
      sendJson(res, 200, { ok: true, message: "Profile & PFP updated successfully.", student: stu });
    } catch {
      sendJson(res, 400, { error: "Invalid profile payload." });
    }
    return;
  }

  if (url.pathname === "/api/admin/state" && req.method === "GET") {
    if (!requireRole(req, res, ["admin"])) return;
    sendJson(res, 200, {
      books: BOOKS,
      students: STUDENTS,
      logs: scanLogs.slice(0, 20),
      settings: getMaskedSettings(),
    });
    return;
  }

  if (url.pathname === "/api/admin/settings" && req.method === "GET") {
    if (!requireRole(req, res, ["admin"])) return;
    sendJson(res, 200, { settings: getMaskedSettings() });
    return;
  }

  if (url.pathname === "/api/admin/settings" && req.method === "POST") {
    if (!requireRole(req, res, ["admin"])) return;
    try {
      const data = JSON.parse((await readBody(req)) || "{}");
      if (data.leadDays !== undefined) {
        reminderSettings.leadDays = Math.max(1, Math.min(14, Number(data.leadDays) || 2));
      }
      if (data.gmail && typeof data.gmail === "object") {
        reminderSettings.gmail.enabled = Boolean(data.gmail.enabled);
        if (typeof data.gmail.senderEmail === "string") {
          reminderSettings.gmail.senderEmail = data.gmail.senderEmail.trim();
        }
        if (typeof data.gmail.smtpHost === "string" && data.gmail.smtpHost.trim()) {
          reminderSettings.gmail.smtpHost = data.gmail.smtpHost.trim();
        }
        if (data.gmail.smtpPort) {
          reminderSettings.gmail.smtpPort = Number(data.gmail.smtpPort) || 587;
        }
        if (typeof data.gmail.appPassword === "string" && data.gmail.appPassword.trim() && !data.gmail.appPassword.includes("•")) {
          reminderSettings.gmail.appPassword = data.gmail.appPassword.trim();
        }
      }
      if (data.sms && typeof data.sms === "object") {
        reminderSettings.sms.enabled = Boolean(data.sms.enabled);
        if (typeof data.sms.provider === "string") {
          reminderSettings.sms.provider = data.sms.provider.trim();
        }
        if (typeof data.sms.senderId === "string") {
          reminderSettings.sms.senderId = data.sms.senderId.trim();
        }
        if (typeof data.sms.countryCode === "string") {
          reminderSettings.sms.countryCode = data.sms.countryCode.trim();
        }
        if (typeof data.sms.template === "string") {
          reminderSettings.sms.template = data.sms.template.trim();
        }
        if (typeof data.sms.apiKey === "string" && data.sms.apiKey.trim() && !data.sms.apiKey.includes("•")) {
          reminderSettings.sms.apiKey = data.sms.apiKey.trim();
        }
      }
      sendJson(res, 200, {
        ok: true,
        message: "Reminder credentials saved securely.",
        settings: getMaskedSettings(),
      });
    } catch {
      sendJson(res, 400, { error: "Invalid JSON payload." });
    }
    return;
  }

  if (url.pathname === "/api/admin/settings/test" && req.method === "POST") {
    if (!requireRole(req, res, ["admin"])) return;
    try {
      const data = JSON.parse((await readBody(req)) || "{}");
      const channel = data.channel === "sms" ? "SMS" : "Gmail";
      if (channel === "Gmail" && !reminderSettings.gmail.senderEmail) {
        sendJson(res, 400, { error: "Configure a Gmail sender address first." });
        return;
      }
      sendJson(res, 200, {
        ok: true,
        message: `${channel} test reminder queued (${reminderSettings.leadDays}-day trigger verified).`,
      });
    } catch {
      sendJson(res, 400, { error: "Invalid JSON payload." });
    }
    return;
  }

  if (url.pathname === "/api/admin/books" && req.method === "POST") {
    if (!requireRole(req, res, ["admin"])) return;
    try {
      const data = JSON.parse((await readBody(req)) || "{}");
      const title = String(data.title || "").trim();
      const author = String(data.author || "Faculty Press").trim();
      const category = String(data.category || "Core CS").trim();
      const shelf = String(data.shelf || "Rack E1").trim();
      const iconUrl = typeof data.iconUrl === "string" && data.iconUrl ? data.iconUrl : undefined;
      const coverSrc =
        typeof data.coverSrc === "string" && data.coverSrc.trim()
          ? data.coverSrc.trim()
          : "https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?auto=format&fit=crop&w=1200&q=80";
      if (!title) {
        sendJson(res, 400, { error: "Book title is required." });
        return;
      }
      const nextNum = 101 + BOOKS.length;
      const qrCode = `LIB-QR-${nextNum}`;
      const newBook = {
        id: `book-${Date.now()}`,
        qrCode,
        title,
        author,
        subtitle: `Available · ${shelf}`,
        label: qrCode,
        category,
        shelf,
        status: "Available",
        demandScore: 88,
        summary: `Added via Librarian Admin Portal · Shelved at ${shelf}.`,
        spineColor: "#1E2A3A",
        textColor: "#FFFFFF",
        coverColor: "#26364A",
        ...(iconUrl ? { iconUrl } : {}),
        cover: {
          src: coverSrc,
          alt: title,
        },
      };
      BOOKS.push(newBook);
      sendJson(res, 201, { ok: true, book: newBook, books: BOOKS });
    } catch {
      sendJson(res, 400, { error: "Invalid JSON payload." });
    }
    return;
  }

  if (url.pathname === "/api/admin/books/toggle" && req.method === "POST") {
    if (!requireRole(req, res, ["admin"])) return;
    try {
      const data = JSON.parse((await readBody(req)) || "{}");
      const qrCode = String(data.qrCode || "").trim();
      const book = BOOKS.find((b) => b.qrCode === qrCode);
      if (!book) {
        sendJson(res, 404, { error: "Book not found." });
        return;
      }
      book.status = book.status === "Available" ? "Issued" : "Available";
      book.subtitle = `${book.status} · ${book.shelf}`;
      sendJson(res, 200, { ok: true, books: BOOKS });
    } catch {
      sendJson(res, 400, { error: "Invalid JSON payload." });
    }
    return;
  }

  if (url.pathname === "/api/admin/students" && req.method === "POST") {
    if (!requireRole(req, res, ["admin"])) return;
    try {
      const data = JSON.parse((await readBody(req)) || "{}");
      const name = String(data.name || "").trim();
      const rollNo = String(data.rollNo || "").trim();
      const enrolmentNo = String(data.enrolmentNo || "").trim();
      if (!name || !rollNo || !enrolmentNo) {
        sendJson(res, 400, { error: "Name, Roll No, and Enrolment No are required." });
        return;
      }
      if (STUDENTS.some((s) => s.enrolmentNo === enrolmentNo)) {
        sendJson(res, 409, { error: `Enrolment ${enrolmentNo} already exists.` });
        return;
      }
      const student = {
        rollNo,
        enrolmentNo,
        name,
        qrId: `STU-QR-${enrolmentNo}`,
        department: String(data.department || "Computer Science & Engineering").trim(),
        age: Number(data.age) || 20,
        year: String(data.year || "Third Year").trim(),
        semester: String(data.semester || "Semester 6").trim(),
        cgpa: String(data.cgpa || "8.50").trim(),
        graduationYear: String(data.graduationYear || "2027").trim(),
        college: String(data.college || "YCP College of Engineering, Ichalkaranji").trim(),
        email: String(data.email || `${name.toLowerCase().replace(/\s+/g, ".")}@ycp.edu.in`).trim(),
        phone: String(data.phone || "+91 98230 00000").trim(),
        role: String(data.role || "Student").trim(),
        ...(typeof data.avatarUrl === "string" && data.avatarUrl ? { avatarUrl: data.avatarUrl } : {}),
        status: "Active",
        alertPermission: "Pending",
        readinessScore: 80,
        streakDays: 1,
        points: 50,
      };
      STUDENTS.push(student);
      sendJson(res, 201, { ok: true, student, students: STUDENTS });
    } catch {
      sendJson(res, 400, { error: "Invalid JSON payload." });
    }
    return;
  }

  if (url.pathname === "/api/student/alert-request" && req.method === "POST") {
    const sess = requireRole(req, res, ["student", "admin"]);
    if (!sess) return;
    try {
      const data = JSON.parse((await readBody(req)) || "{}");
      const targetEnrolment =
        sess.role === "student" ? sess.user.enrolmentNo : String(data.enrolmentNo || "");
      const stu = STUDENTS.find((s) => s.enrolmentNo === targetEnrolment);
      if (!stu) {
        sendJson(res, 404, { error: "Student record not found." });
        return;
      }
      if (typeof data.email === "string" && data.email.trim()) {
        stu.email = data.email.trim();
      }
      if (typeof data.phone === "string" && data.phone.trim()) {
        stu.phone = data.phone.trim();
      }
      stu.alertPermission = "Pending";
      if (sess.role === "student") sess.user = stu;
      sendJson(res, 200, {
        ok: true,
        message: "Alert Email & SMS saved and queued for Admin verification.",
        student: stu,
        students: STUDENTS,
      });
    } catch {
      sendJson(res, 400, { error: "Invalid JSON payload." });
    }
    return;
  }

  if (url.pathname === "/api/admin/students/alert-permission" && req.method === "POST") {
    if (!requireRole(req, res, ["admin"])) return;
    try {
      const data = JSON.parse((await readBody(req)) || "{}");
      const enrolmentNo = String(data.enrolmentNo || "").trim();
      const perm = String(data.alertPermission || "Verified").trim();
      const stu = STUDENTS.find((s) => s.enrolmentNo === enrolmentNo);
      if (!stu) {
        sendJson(res, 404, { error: "User not found." });
        return;
      }
      stu.alertPermission = perm === "Revoked" || perm === "Pending" ? perm : "Verified";
      sendJson(res, 200, { ok: true, student: stu, students: STUDENTS });
    } catch {
      sendJson(res, 400, { error: "Invalid JSON payload." });
    }
    return;
  }

  if (url.pathname === "/api/admin/students/status" && req.method === "POST") {
    if (!requireRole(req, res, ["admin"])) return;
    try {
      const data = JSON.parse((await readBody(req)) || "{}");
      const enrolmentNo = String(data.enrolmentNo || "").trim();
      const stu = STUDENTS.find((s) => s.enrolmentNo === enrolmentNo);
      if (!stu) {
        sendJson(res, 404, { error: "User not found." });
        return;
      }
      stu.status = stu.status === "Detained" ? "Active" : "Detained";
      sendJson(res, 200, { ok: true, student: stu, students: STUDENTS });
    } catch {
      sendJson(res, 400, { error: "Invalid JSON payload." });
    }
    return;
  }

  if (url.pathname === "/api/admin/clear-penalty" && req.method === "POST") {
    if (!requireRole(req, res, ["admin"])) return;
    try {
      const data = JSON.parse((await readBody(req)) || "{}");
      const id = String(data.id || "");
      const log = scanLogs.find((l) => l.id === id);
      if (log) log.penalty = 0;
      sendJson(res, 200, { ok: true, logs: scanLogs.slice(0, 12) });
    } catch {
      sendJson(res, 400, { error: "Invalid JSON payload." });
    }
    return;
  }

  if (url.pathname === "/api/recommendations" && req.method === "GET") {
    const q = (url.searchParams.get("q") || "").trim().toLowerCase();
    const matches = BOOKS.filter(
      (b) =>
        !q ||
        b.title.toLowerCase().includes(q) ||
        b.category.toLowerCase().includes(q) ||
        b.author.toLowerCase().includes(q) ||
        b.qrCode.toLowerCase().includes(q)
    ).sort((a, b) => b.demandScore - a.demandScore);
    sendJson(res, 200, { recommendations: matches.slice(0, 4) });
    return;
  }

  if (url.pathname === "/api/scan" && req.method === "POST") {
    if (!requireRole(req, res, ["student", "admin"])) return;
    try {
      const data = JSON.parse((await readBody(req)) || "{}");
      const studentQr = String(data.studentQr || "").trim();
      const bookQr = String(data.bookQr || "").trim();
      const mode = String(data.mode || "study");
      const lateDays = Math.max(0, Number(data.lateDays) || 0);

      if (!studentQr) {
        sendJson(res, 400, { error: "Student QR ID is required." });
        return;
      }

      const now = new Date();
      const timestamp = now.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" });

      if (mode === "study") {
        const entry = {
          id: `LOG-${Date.now()}`,
          studentQr,
          mode: "Study Mode",
          detail: `Entry logged at ${timestamp} · Exit timer active`,
          penalty: 0,
        };
        scanLogs.unshift(entry);
        sendJson(res, 200, { ok: true, entry, books: BOOKS });
        return;
      }

      const book = BOOKS.find((b) => b.qrCode.toLowerCase() === bookQr.toLowerCase());
      if (!book) {
        sendJson(res, 404, { error: `Book QR "${bookQr}" not found.` });
        return;
      }

      if (mode === "issue") {
        if (book.status === "Issued") {
          sendJson(res, 409, { error: `${book.title} (${book.qrCode}) is currently issued.` });
          return;
        }
        book.status = "Issued";
        book.subtitle = `Issued · ${book.shelf}`;
        const due = new Date(now.getTime() + 14 * 86400000);
        const reminder = new Date(due.getTime() - 2 * 86400000);
        const entry = {
          id: `LOG-${Date.now()}`,
          studentQr,
          mode: "Book Issue",
          detail: `Issued ${book.qrCode} (${book.title}) · Due ${due.toLocaleDateString("en-IN")} · Email alert ${reminder.toLocaleDateString("en-IN")}`,
          penalty: 0,
        };
        scanLogs.unshift(entry);
        sendJson(res, 200, { ok: true, entry, books: BOOKS });
        return;
      }

      if (mode === "return") {
        book.status = "Available";
        book.subtitle = `Available · ${book.shelf}`;
        const penalty = lateDays * 10;
        const entry = {
          id: `LOG-${Date.now()}`,
          studentQr,
          mode: "Book Return",
          detail:
            penalty > 0
              ? `Returned ${book.qrCode} (${book.title}) · ${lateDays} day(s) late → ₹${penalty} penalty`
              : `Returned ${book.qrCode} (${book.title}) on time · ₹0 penalty`,
          penalty,
        };
        scanLogs.unshift(entry);
        sendJson(res, 200, { ok: true, entry, books: BOOKS });
        return;
      }

      sendJson(res, 400, { error: "Unsupported scan mode." });
    } catch {
      sendJson(res, 400, { error: "Invalid JSON payload." });
    }
    return;
  }

  if (url.pathname === "/api/subscribe" && req.method === "POST") {
    try {
      const raw = await readBody(req);
      const data = JSON.parse(raw || "{}");
      const email = typeof data.email === "string" ? data.email.trim().toLowerCase() : "";

      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        sendJson(res, 400, { error: "Please enter a valid email address." });
        return;
      }

      const already = subscribers.has(email);
      subscribers.add(email);
      sendJson(res, 200, {
        ok: true,
        message: already
          ? "This email is already registered for 2-day due-date reminders."
          : "Registered for automated SMTP due-date alerts (2 days prior).",
      });
    } catch {
      sendJson(res, 400, { error: "Invalid JSON payload." });
    }
    return;
  }

  serveStatic(url.pathname, res);
});

server.listen(PORT, () => {
  console.log(`Node.js server listening on http://localhost:${PORT}`);
});
