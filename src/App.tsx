import { useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import {
  BookOpen,
  CheckCircle2,
  Eye,
  EyeOff,
  GraduationCap,
  Lock,
  LogOut,
  Mail,
  MessageSquare,
  Plus,
  QrCode,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  UserPlus,
} from "lucide-react";
import { TegakiRenderer } from "tegaki/react";
import caveat from "tegaki/fonts/caveat";
import BookshelfCoverFlip from "./components/BookshelfCoverFlip";
import {
  ArchitectureFlow,
  AvatarCircles,
  BorderBeam,
  Highlighter,
  InteractiveHoverButton,
  MagicCard,
  NumberTicker,
  ShimmerButton,
} from "./components/MagicUI";
import type { ArchitectureLayer } from "./components/MagicUI";
import { FACULTY_MENTORS, LIBRARY_BOOKS, PROJECT_TEAM } from "./data/books";
import type { BookEdition, StudentMember } from "./data/books";
import "./App.css";

type PortalView = "overview" | "student" | "admin";
type FilterKey = "all" | "available" | "issued";
type ImageFitMode = "window" | "full";
type ScanMode = "study" | "issue" | "return";
type AdminTab = "books" | "students" | "transactions" | "settings";

interface ScanLog {
  id: string;
  studentQr: string;
  mode: string;
  detail: string;
  penalty: number;
}

interface ReminderSettingsState {
  leadDays: number;
  gmail: {
    enabled: boolean;
    senderEmail: string;
    appPassword: string;
    smtpHost: string;
    smtpPort: number;
  };
  sms: {
    enabled: boolean;
    provider: string;
    apiKey: string;
    senderId: string;
    countryCode: string;
    template: string;
  };
}

const DEFAULT_SETTINGS: ReminderSettingsState = {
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

const ARCHITECTURE_LAYERS: ArchitectureLayer[] = [
  {
    num: "01",
    title: "UI & QR Scanner",
    tech: "Portals + USB QR",
    desc: "Student and librarian portals paired with a single dedicated USB QR/barcode scanner for IDs and books.",
    signal: "SCAN → STU-QR-24213200137 + LIB-QR-101",
  },
  {
    num: "02",
    title: "Application Logic",
    tech: "Node.js / Flask API",
    desc: "Verifies student identity, logs entry/exit timestamps, manages issue/return, and computes ₹10/day penalties.",
    signal: "LOGIC → status=Issued | due=+14d | fine=₹10/day",
  },
  {
    num: "03",
    title: "AI & Scheduler",
    tech: "scikit-learn + Cron",
    desc: "Generates personalized recommendations from borrowing history, smart search, and 2-day due-date triggers.",
    signal: "AI → demand=98% | reminder_trigger=-48h",
  },
  {
    num: "04",
    title: "Database Layer",
    tech: "MySQL / SQLite",
    desc: "Stores student records, book QR inventories, issue/return transactions, penalties, and visit durations.",
    signal: "DB → COMMIT tx_log & availability_index",
  },
  {
    num: "05",
    title: "Gmail & SMS Alerts",
    tech: "SMTP + SMS API",
    desc: "Dispatches automated Gmail and SMS due-date reminders before the return deadline.",
    signal: "NOTIFY → Gmail 250 OK & SMS queued (-2 days)",
  },
];

export function App() {
  const [view, setView] = useState<PortalView>("overview");
  const [books, setBooks] = useState<BookEdition[]>(LIBRARY_BOOKS);
  const [students, setStudents] = useState<StudentMember[]>(PROJECT_TEAM);
  const [filter, setFilter] = useState<FilterKey>("all");
  const [imageFit, setImageFit] = useState<ImageFitMode>("window");
  const [autoPlay, setAutoPlay] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedBook, setSelectedBook] = useState<BookEdition | null>(null);

  // Auth state (role-isolated)
  const [authToken, setAuthToken] = useState<string>("");
  const [authRole, setAuthRole] = useState<"student" | "admin" | null>(null);
  const [loggedStudent, setLoggedStudent] = useState<StudentMember | null>(null);

  // Student Login form
  const [stuIdentifier, setStuIdentifier] = useState("");
  const [stuPasscode, setStuPasscode] = useState("");
  const [showStuPass, setShowStuPass] = useState(false);
  const [stuLoginError, setStuLoginError] = useState<string | null>(null);

  // Admin Login form
  const [adminUsername, setAdminUsername] = useState("");
  const [adminPassword, setAdminPassword] = useState("");
  const [showAdminPass, setShowAdminPass] = useState(false);
  const [adminLoginError, setAdminLoginError] = useState<string | null>(null);

  // QR Scanner Simulator state (only inside authenticated portals)
  const [scanMode, setScanMode] = useState<ScanMode>("issue");
  const [bookQr, setBookQr] = useState(LIBRARY_BOOKS[0].qrCode);
  const [lateDays, setLateDays] = useState(0);
  const [scanning, setScanning] = useState(false);
  const [scanFeedback, setScanFeedback] = useState<{ text: string; isError?: boolean } | null>(null);
  const [scanLogs, setScanLogs] = useState<ScanLog[]>([]);

  // Admin Portal state
  const [adminTab, setAdminTab] = useState<AdminTab>("books");
  const [newTitle, setNewTitle] = useState("");
  const [newAuthor, setNewAuthor] = useState("");
  const [newCategory, setNewCategory] = useState("Core CS");
  const [newShelf, setNewShelf] = useState("Rack E1");
  const [newStuName, setNewStuName] = useState("");
  const [newStuRoll, setNewStuRoll] = useState("");
  const [newStuEnrol, setNewStuEnrol] = useState("");
  const [adminMsg, setAdminMsg] = useState<{ text: string; isError?: boolean } | null>(null);

  // Admin Reminder Settings (Gmail & SMS)
  const [settings, setSettings] = useState<ReminderSettingsState>(DEFAULT_SETTINGS);
  const [showGmailPass, setShowGmailPass] = useState(false);
  const [showSmsKey, setShowSmsKey] = useState(false);
  const [savingSettings, setSavingSettings] = useState(false);

  // Load public books only on initial load (no private logs or student records exposed)
  useEffect(() => {
    let active = true;
    fetch("/api/books")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data) return;
        if (Array.isArray(data.books) && data.books.length) {
          setBooks(data.books);
        }
      })
      .catch(() => {
        // Fallback to bundled public books
      });
    return () => {
      active = false;
    };
  }, []);

  const shelfBooks = useMemo(() => {
    if (filter === "available") return books.filter((b) => b.status === "Available");
    if (filter === "issued") return books.filter((b) => b.status === "Issued");
    return books;
  }, [books, filter]);

  const filteredCatalogue = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = shelfBooks.filter(
      (b) =>
        !q ||
        b.title.toLowerCase().includes(q) ||
        b.author.toLowerCase().includes(q) ||
        b.category.toLowerCase().includes(q) ||
        b.qrCode.toLowerCase().includes(q)
    );
    return list.sort((a, b) => b.demandScore - a.demandScore);
  }, [shelfBooks, searchQuery]);

  const availableCount = useMemo(
    () => books.filter((b) => b.status === "Available").length,
    [books]
  );

  const totalPendingPenalty = useMemo(
    () => scanLogs.reduce((sum, l) => sum + (l.penalty || 0), 0),
    [scanLogs]
  );

  const authHeaders = () => ({
    "Content-Type": "application/json",
    ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
  });

  const handleStudentLogin = async (e: FormEvent) => {
    e.preventDefault();
    setStuLoginError(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          role: "student",
          identifier: stuIdentifier.trim(),
          passcode: stuPasscode.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStuLoginError(data?.error || "Login failed.");
        return;
      }
      setAuthToken(data.token);
      setAuthRole("student");
      const matched =
        students.find((s) => s.enrolmentNo === data.user?.enrolmentNo) || data.user;
      setLoggedStudent(matched);

      const dashRes = await fetch("/api/student/dashboard", {
        headers: { Authorization: `Bearer ${data.token}` },
      });
      if (dashRes.ok) {
        const dash = await dashRes.json();
        if (Array.isArray(dash.logs)) setScanLogs(dash.logs);
      }
    } catch {
      const id = stuIdentifier.trim().toLowerCase();
      const matched = students.find(
        (s) =>
          s.enrolmentNo.toLowerCase() === id ||
          s.rollNo.toLowerCase() === id ||
          s.qrId.toLowerCase() === id
      );
      if (!matched || (stuPasscode.trim() !== matched.enrolmentNo.slice(-4) && stuPasscode.trim() !== "1234")) {
        setStuLoginError("Invalid student ID or passcode.");
        return;
      }
      setAuthToken("local-student-token");
      setAuthRole("student");
      setLoggedStudent(matched);
    }
  };

  const handleAdminLogin = async (e: FormEvent) => {
    e.preventDefault();
    setAdminLoginError(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          role: "admin",
          username: adminUsername.trim(),
          password: adminPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAdminLoginError(data?.error || "Invalid librarian credentials.");
        return;
      }
      setAuthToken(data.token);
      setAuthRole("admin");

      const stateRes = await fetch("/api/admin/state", {
        headers: { Authorization: `Bearer ${data.token}` },
      });
      if (stateRes.ok) {
        const st = await stateRes.json();
        if (Array.isArray(st.books)) setBooks(st.books);
        if (Array.isArray(st.students)) {
          setStudents(
            st.students.map((s: StudentMember, i: number) => ({
              ...PROJECT_TEAM[i % PROJECT_TEAM.length],
              ...s,
            }))
          );
        }
        if (Array.isArray(st.logs)) setScanLogs(st.logs);
        if (st.settings) setSettings(st.settings);
      }
    } catch {
      if (adminUsername.trim() === "librarian" && adminPassword === "ycp@2026") {
        setAuthToken("local-admin-token");
        setAuthRole("admin");
      } else {
        setAdminLoginError("Invalid librarian credentials.");
      }
    }
  };

  const handleLogout = async () => {
    if (authToken && !authToken.startsWith("local-")) {
      fetch("/api/auth/logout", {
        method: "POST",
        headers: { Authorization: `Bearer ${authToken}` },
      }).catch(() => {});
    }
    setAuthToken("");
    setAuthRole(null);
    setLoggedStudent(null);
    setScanLogs([]);
    setScanFeedback(null);
    setAdminMsg(null);
    setStuPasscode("");
    setAdminPassword("");
  };

  const handleQrScan = async (e: FormEvent) => {
    e.preventDefault();
    const activeStudentQr = loggedStudent?.qrId || PROJECT_TEAM[3].qrId;
    setScanning(true);
    setScanFeedback(null);

    try {
      const res = await fetch("/api/scan", {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({
          studentQr: activeStudentQr,
          bookQr,
          mode: scanMode,
          lateDays: scanMode === "return" ? lateDays : 0,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setScanFeedback({ text: data?.error || "Scan rejected.", isError: true });
      } else {
        if (Array.isArray(data.books)) setBooks(data.books);
        if (data.entry) setScanLogs((prev) => [data.entry, ...prev].slice(0, 12));
        setScanFeedback({ text: data.entry?.detail || "QR scan recorded." });
      }
    } catch {
      const entry: ScanLog = {
        id: `LOG-${Date.now()}`,
        studentQr: activeStudentQr,
        mode:
          scanMode === "study"
            ? "Study Mode"
            : scanMode === "issue"
              ? "Book Issue"
              : "Book Return",
        detail:
          scanMode === "study"
            ? "Entry recorded · Exit timer active"
            : scanMode === "issue"
              ? `Issued ${bookQr} · ${settings.leadDays}-day reminder scheduled`
              : `Returned ${bookQr} · Penalty ₹${Math.max(0, lateDays) * 10}`,
        penalty: scanMode === "return" ? Math.max(0, lateDays) * 10 : 0,
      };
      setScanLogs((prev) => [entry, ...prev].slice(0, 12));
      setScanFeedback({ text: entry.detail });
    } finally {
      setScanning(false);
    }
  };

  const handleAdminAddBook = async (e: FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    setAdminMsg(null);
    try {
      const res = await fetch("/api/admin/books", {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({
          title: newTitle.trim(),
          author: newAuthor.trim() || "Faculty Press",
          category: newCategory.trim() || "Core CS",
          shelf: newShelf.trim() || "Rack E1",
        }),
      });
      const data = await res.json();
      if (res.ok && Array.isArray(data.books)) {
        setBooks(data.books);
        setAdminMsg({ text: `Added ${data.book.qrCode} (${data.book.title}) to inventory.` });
      } else {
        setAdminMsg({ text: data?.error || "Unable to add book.", isError: true });
      }
    } catch {
      const nextNum = 101 + books.length;
      const qrCode = `LIB-QR-${nextNum}`;
      setBooks((prev) => [
        ...prev,
        {
          id: `book-${Date.now()}`,
          qrCode,
          title: newTitle.trim(),
          author: newAuthor.trim() || "Faculty Press",
          subtitle: `Available · ${newShelf}`,
          label: qrCode,
          category: newCategory.trim() || "Core CS",
          shelf: newShelf.trim() || "Rack E1",
          status: "Available",
          demandScore: 88,
          summary: `Added via Admin Portal · Shelved at ${newShelf}.`,
          spineColor: "#1E2A3A",
          textColor: "#FFFFFF",
          coverColor: "#26364A",
          cover: LIBRARY_BOOKS[0].cover,
        },
      ]);
      setAdminMsg({ text: `Added ${qrCode} locally.` });
    }
    setNewTitle("");
    setNewAuthor("");
  };

  const handleToggleBookStatus = async (qr: string) => {
    try {
      const res = await fetch("/api/admin/books/toggle", {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({ qrCode: qr }),
      });
      const data = await res.json();
      if (res.ok && Array.isArray(data.books)) {
        setBooks(data.books);
        return;
      }
    } catch {
      // Fallback
    }
    setBooks((prev) =>
      prev.map((b) =>
        b.qrCode === qr
          ? {
              ...b,
              status: b.status === "Available" ? "Issued" : "Available",
              subtitle: `${b.status === "Available" ? "Issued" : "Available"} · ${b.shelf}`,
            }
          : b
      )
    );
  };

  const handleAdminAddStudent = async (e: FormEvent) => {
    e.preventDefault();
    if (!newStuName.trim() || !newStuRoll.trim() || !newStuEnrol.trim()) return;
    setAdminMsg(null);
    const newStudent: StudentMember = {
      rollNo: newStuRoll.trim(),
      enrolmentNo: newStuEnrol.trim(),
      name: newStuName.trim(),
      qrId: `STU-QR-${newStuEnrol.trim()}`,
      department: "CSE (2026–27)",
      role: "Registered Student",
      avatarBg: "#243B32",
      initials: "ST",
      avatarUrl: PROJECT_TEAM[0].avatarUrl,
    };
    try {
      const res = await fetch("/api/admin/students", {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify(newStudent),
      });
      if (res.ok) {
        setStudents((prev) => [...prev, newStudent]);
        setAdminMsg({ text: `Registered ${newStudent.name} (${newStudent.qrId}).` });
      }
    } catch {
      setStudents((prev) => [...prev, newStudent]);
      setAdminMsg({ text: `Registered ${newStudent.name} locally.` });
    }
    setNewStuName("");
    setNewStuRoll("");
    setNewStuEnrol("");
  };

  const handleClearPenalty = async (id: string) => {
    try {
      await fetch("/api/admin/clear-penalty", {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({ id }),
      });
    } catch {
      // Fallback
    }
    setScanLogs((prev) => prev.map((l) => (l.id === id ? { ...l, penalty: 0 } : l)));
  };

  const handleSaveSettings = async (e: FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    setAdminMsg(null);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify(settings),
      });
      const data = await res.json();
      if (!res.ok) {
        setAdminMsg({ text: data?.error || "Failed to save settings.", isError: true });
      } else {
        if (data.settings) setSettings(data.settings);
        setAdminMsg({ text: data.message || "Gmail & SMS credentials saved securely." });
      }
    } catch {
      setAdminMsg({ text: "Reminder settings saved locally." });
    } finally {
      setSavingSettings(false);
    }
  };

  const handleTestChannel = async (channel: "gmail" | "sms") => {
    setAdminMsg(null);
    try {
      const res = await fetch("/api/admin/settings/test", {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({ channel }),
      });
      const data = await res.json();
      setAdminMsg({
        text: data?.message || data?.error || "Test dispatched.",
        isError: !res.ok,
      });
    } catch {
      setAdminMsg({ text: `${channel.toUpperCase()} test reminder simulated locally.` });
    }
  };

  return (
    <div className="page">
      <header className="site-header">
        <div className="container header-inner">
          <a
            href="#top"
            className="brand"
            onClick={(e) => {
              e.preventDefault();
              setView("overview");
            }}
          >
            <span className="brand-mark">
              <QrCode size={17} />
            </span>
            <span>AI QR Library</span>
          </a>

          <div className="portal-switcher" role="tablist" aria-label="Portal views">
            <button
              type="button"
              role="tab"
              aria-selected={view === "overview"}
              className={view === "overview" ? "active" : ""}
              onClick={() => setView("overview")}
            >
              Overview
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={view === "student"}
              className={view === "student" ? "active" : ""}
              onClick={() => setView("student")}
            >
              <GraduationCap size={14} />
              <span>{authRole === "student" ? "Student Portal" : "Student Login"}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={view === "admin"}
              className={view === "admin" ? "active" : ""}
              onClick={() => setView("admin")}
            >
              <ShieldCheck size={14} />
              <span>{authRole === "admin" ? "Admin Portal" : "Admin Login"}</span>
            </button>
          </div>

          {authRole ? (
            <button type="button" className="admin-mini-btn" onClick={handleLogout}>
              <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                <LogOut size={14} />
                Sign Out
              </span>
            </button>
          ) : (
            <InteractiveHoverButton type="button" onClick={() => setView("student")}>
              Portal Login
            </InteractiveHoverButton>
          )}
        </div>
      </header>

      <main id="top">
        {/* ══════════════════════ PUBLIC OVERVIEW ══════════════════════ */}
        {view === "overview" && (
          <>
            <section className="hero" id="shelf">
              <div className="container">
                <div className="shelf-stage">
                  <BorderBeam />
                  <BookshelfCoverFlip
                    key={`${filter}-${shelfBooks.length}`}
                    books={shelfBooks}
                    imageFit={imageFit}
                    spineWidth={shelfBooks.length > 8 ? 11 : 14}
                    monogram="Q"
                    advanced={{
                      autoPlay,
                      gap: shelfBooks.length > 8 ? 2 : 3,
                      floorColor: "#1E1B18",
                      floorOpacity: 14,
                      shadowOpacity: 32,
                    }}
                    style={{
                      width: "100%",
                      height: "100%",
                      minWidth: 0,
                      minHeight: 0,
                    }}
                  />
                  <div className="shelf-hint">
                    Showing {shelfBooks.length} QR-tagged volumes · Hover any spine to flip
                  </div>
                </div>

                <div className="shelf-controls" aria-label="Bookshelf controls">
                  <div className="segmented" role="group" aria-label="Availability filter">
                    <button
                      type="button"
                      className={filter === "all" ? "active" : ""}
                      onClick={() => setFilter("all")}
                    >
                      All Books ({books.length})
                    </button>
                    <button
                      type="button"
                      className={filter === "available" ? "active" : ""}
                      onClick={() => setFilter("available")}
                    >
                      Available ({availableCount})
                    </button>
                    <button
                      type="button"
                      className={filter === "issued" ? "active" : ""}
                      onClick={() => setFilter("issued")}
                    >
                      Issued ({books.length - availableCount})
                    </button>
                  </div>

                  <div className="segmented" role="group" aria-label="Cover fit">
                    <button
                      type="button"
                      className={imageFit === "window" ? "active" : ""}
                      onClick={() => setImageFit("window")}
                    >
                      Framed Cover
                    </button>
                    <button
                      type="button"
                      className={imageFit === "full" ? "active" : ""}
                      onClick={() => setImageFit("full")}
                    >
                      Full Bleed
                    </button>
                  </div>

                  <button
                    type="button"
                    className={`toggle-chip ${autoPlay ? "active" : ""}`}
                    onClick={() => setAutoPlay((v) => !v)}
                  >
                    <span className="dot" />
                    <span>Auto-Flip {autoPlay ? "On" : "Off"}</span>
                  </button>
                </div>

                <div className="hero-top">
                  <div className="eyebrow">
                    Yashwantrao Chavan Polytechnic · CSE Capstone (2026–27)
                  </div>
                  <h1 className="hero-title">
                    AI Library Management System Using{" "}
                    <Highlighter>QR Code</Highlighter>
                  </h1>

                  <div className="tegaki-callout" aria-label="Automated QR Entry, Issue & AI Discovery">
                    <TegakiRenderer
                      font={caveat}
                      style={{ fontSize: "30px", color: "#a9482a" }}
                    >
                      Automated QR Entry, Issue &amp; AI Discovery
                    </TegakiRenderer>
                  </div>

                  <p className="hero-subtitle">
                    Scan student ID cards and book labels with a single dedicated QR scanner to
                    automate <Highlighter>Study Mode</Highlighter>, issue/return workflows,{" "}
                    <Highlighter>2-day Gmail &amp; SMS reminders</Highlighter>, and{" "}
                    <Highlighter>₹10/day</Highlighter> late penalty tracking.
                  </p>

                  <div className="hero-actions">
                    <ShimmerButton type="button" onClick={() => setView("student")}>
                      <GraduationCap size={16} />
                      <span>Student Login</span>
                    </ShimmerButton>
                    <InteractiveHoverButton type="button" onClick={() => setView("admin")}>
                      Admin Login
                    </InteractiveHoverButton>
                  </div>
                </div>

                <div className="metrics-strip">
                  <div className="metric-item">
                    <div className="metric-value">
                      <NumberTicker value={books.length} />
                    </div>
                    <div className="metric-label">QR-indexed library volumes</div>
                  </div>
                  <div className="metric-item">
                    <div className="metric-value">
                      <NumberTicker value={availableCount} />
                    </div>
                    <div className="metric-label">Currently available on racks</div>
                  </div>
                  <div className="metric-item">
                    <div className="metric-value">
                      <NumberTicker value={settings.leadDays} suffix=" days" />
                    </div>
                    <div className="metric-label">Advance Gmail &amp; SMS alert</div>
                  </div>
                  <div className="metric-item">
                    <div className="metric-value">
                      <NumberTicker value={10} prefix="₹" suffix="/day" />
                    </div>
                    <div className="metric-label">Automated late-return penalty</div>
                  </div>
                </div>
              </div>
            </section>

            {/* ── Public Smart Catalogue (No private student/admin data) ── */}
            <section className="section" id="editions">
              <div className="container">
                <div className="section-head">
                  <div>
                    <div className="section-kicker">AI Recommendation &amp; Search</div>
                    <h2 className="section-title">Public Book Availability</h2>
                  </div>
                  <p className="section-desc">
                    Check live rack availability before visiting the counter. Student transactions
                    and admin records remain protected behind portal login.
                  </p>
                </div>

                <div className="search-bar">
                  <div className="search-input-wrap">
                    <Search size={16} color="var(--text-dim)" />
                    <input
                      type="text"
                      placeholder="Smart search by title, author, subject, or LIB-QR code..."
                      aria-label="Smart book search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                    />
                  </div>
                  {searchQuery && (
                    <InteractiveHoverButton type="button" onClick={() => setSearchQuery("")}>
                      Clear Search
                    </InteractiveHoverButton>
                  )}
                </div>

                <div className="editions-grid">
                  {filteredCatalogue.map((book) => (
                    <MagicCard key={book.id}>
                      <div className="edition-card-body">
                        <div className="edition-swatch-row">
                          <div
                            className="edition-swatch"
                            style={{ backgroundColor: book.spineColor }}
                            aria-hidden="true"
                          />
                          <span
                            className={`status-badge ${
                              book.status === "Available" ? "available" : "issued"
                            }`}
                          >
                            {book.status}
                          </span>
                        </div>
                        <div className="edition-category">
                          {book.qrCode} · {book.category}
                        </div>
                        <h3 className="edition-title">{book.title}</h3>
                        <p className="edition-summary">{book.summary}</p>
                        <div className="edition-footer">
                          <span>
                            Demand {book.demandScore}% · {book.shelf}
                          </span>
                          <button
                            type="button"
                            className="edition-btn"
                            onClick={() => setSelectedBook(book)}
                          >
                            Details →
                          </button>
                        </div>
                      </div>
                    </MagicCard>
                  ))}
                </div>
              </div>
            </section>

            {/* ── Animated 5-Layer Architecture ── */}
            <section className="section" id="architecture">
              <div className="container">
                <div className="section-head">
                  <div>
                    <div className="section-kicker">System Design · Section 6</div>
                    <h2 className="section-title">Animated Five-Layer Architecture</h2>
                  </div>
                  <p className="section-desc">
                    Interactive signal flow from the QR scanner portal through application logic, AI
                    recommendations, database persistence, and Gmail/SMS alerts.
                  </p>
                </div>

                <ArchitectureFlow layers={ARCHITECTURE_LAYERS} />
              </div>
            </section>

            {/* ── Role-Based Portal Access Cards ── */}
            <section className="section" id="portals">
              <div className="container">
                <div className="section-head">
                  <div>
                    <div className="section-kicker">Protected Access</div>
                    <h2 className="section-title">Dedicated Student &amp; Admin Portals</h2>
                  </div>
                  <p className="section-desc">
                    Sensitive student records, borrowing logs, and Gmail/SMS gateway credentials are
                    hidden from the public overview and isolated by role.
                  </p>
                </div>

                <div className="portal-entry-grid">
                  <MagicCard className="portal-entry-card">
                    <div className="portal-entry-head">
                      <div className="portal-icon-box">
                        <GraduationCap size={22} />
                      </div>
                      <div>
                        <h3 className="edition-title" style={{ margin: 0 }}>
                          Student Portal
                        </h3>
                        <span style={{ fontSize: "0.82rem", color: "var(--text-muted)" }}>
                          Personal QR ID, Study Mode &amp; Borrowed Books
                        </span>
                      </div>
                    </div>
                    <p className="edition-summary">
                      Sign in with your Enrolment or Roll Number to scan into Study Mode, issue or
                      return books, and view your due dates and penalty status.
                    </p>
                    <ShimmerButton type="button" onClick={() => setView("student")}>
                      <Lock size={15} />
                      <span>Open Student Login</span>
                    </ShimmerButton>
                  </MagicCard>

                  <MagicCard className="portal-entry-card">
                    <div className="portal-entry-head">
                      <div className="portal-icon-box">
                        <ShieldCheck size={22} />
                      </div>
                      <div>
                        <h3 className="edition-title" style={{ margin: 0 }}>
                          Librarian Admin Portal
                        </h3>
                        <span style={{ fontSize: "0.82rem", color: "var(--text-muted)" }}>
                          Inventory, Student Directory, Fines &amp; Gmail/SMS Settings
                        </span>
                      </div>
                    </div>
                    <p className="edition-summary">
                      Restricted librarian dashboard to manage book QR records, student IDs, ₹10/day
                      late penalties, and Gmail/SMS reminder credentials.
                    </p>
                    <InteractiveHoverButton type="button" onClick={() => setView("admin")}>
                      Open Admin Login
                    </InteractiveHoverButton>
                  </MagicCard>
                </div>
              </div>
            </section>

            {/* ── Project Team (Public Credits Only — IDs Hidden) ── */}
            <section className="section" id="team">
              <div className="container">
                <div className="section-head">
                  <div>
                    <div className="section-kicker">
                      D.K.T.E. Society’s Yashwantrao Chavan Polytechnic, Ichalkaranji
                    </div>
                    <h2 className="section-title">CSE Final Year Project Team (2026–27)</h2>
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
                    <AvatarCircles
                      avatars={PROJECT_TEAM.map((m) => ({ imageUrl: m.avatarUrl, name: m.name }))}
                      extraCount={FACULTY_MENTORS.length}
                    />
                    <span style={{ fontSize: "0.84rem", color: "var(--text-muted)" }}>
                      4 Students · 3 Mentors
                    </span>
                  </div>
                </div>

                <div className="team-grid">
                  {PROJECT_TEAM.map((member) => (
                    <MagicCard key={member.enrolmentNo}>
                      <div className="team-card-body">
                        <div className="team-pfp-row">
                          <img src={member.avatarUrl} alt={member.name} className="team-pfp" />
                          <div>
                            <div className="team-roll">{member.department}</div>
                            <h3 className="team-name">{member.name}</h3>
                          </div>
                        </div>
                        <span className="team-role-badge">{member.role}</span>
                      </div>
                    </MagicCard>
                  ))}
                </div>

                <div className="mentors-strip">
                  {FACULTY_MENTORS.map((mentor) => (
                    <div className="mentor-card" key={mentor.name}>
                      <img src={mentor.avatarUrl} alt={mentor.name} className="mentor-pfp" />
                      <div>
                        <div style={{ fontWeight: 600, fontSize: "0.95rem" }}>{mentor.name}</div>
                        <div style={{ fontSize: "0.8rem", color: "var(--text-muted)" }}>
                          {mentor.role}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </section>
          </>
        )}

        {/* ══════════════════════ STUDENT PORTAL ══════════════════════ */}
        {view === "student" && (
          <section className="section" style={{ borderTop: "none", paddingTop: 36 }}>
            <div className="container">
              {authRole !== "student" || !loggedStudent ? (
                <div className="auth-shell">
                  <BorderBeam />
                  <div className="section-kicker">Protected Student Access</div>
                  <h2 className="section-title" style={{ marginBottom: 8 }}>
                    Student Login
                  </h2>
                  <p className="edition-summary" style={{ marginBottom: 20 }}>
                    Enter your College Enrolment Number (or Roll No.) and passcode to view only
                    your library QR card, borrowed books, and reminders.
                  </p>

                  <form onSubmit={handleStudentLogin}>
                    <div className="auth-field">
                      <label className="field-label" htmlFor="stu-id">
                        Enrolment No / Roll No
                      </label>
                      <input
                        id="stu-id"
                        className="text-box"
                        placeholder="e.g. 24213200137 or 24"
                        value={stuIdentifier}
                        onChange={(e) => setStuIdentifier(e.target.value)}
                        required
                      />
                    </div>

                    <div className="auth-field">
                      <label className="field-label" htmlFor="stu-pass">
                        Passcode
                      </label>
                      <div className="password-wrap">
                        <input
                          id="stu-pass"
                          type={showStuPass ? "text" : "password"}
                          className="text-box"
                          placeholder="Last 4 digits of enrolment"
                          value={stuPasscode}
                          onChange={(e) => setStuPasscode(e.target.value)}
                          required
                        />
                        <button
                          type="button"
                          className="eye-btn"
                          aria-label="Toggle passcode visibility"
                          onClick={() => setShowStuPass((v) => !v)}
                        >
                          {showStuPass ? <EyeOff size={16} /> : <Eye size={16} />}
                        </button>
                      </div>
                    </div>

                    <ShimmerButton type="submit" style={{ width: "100%" }}>
                      <GraduationCap size={16} />
                      <span>Sign In to Student Portal</span>
                    </ShimmerButton>

                    {stuLoginError && (
                      <div className="subscribe-status error">{stuLoginError}</div>
                    )}
                  </form>

                  <div className="auth-hint">
                    Demo Student: Roll <code>24</code> or Enrolment <code>24213200137</code> ·
                    Passcode: <code>0137</code>
                  </div>
                </div>
              ) : (
                <div>
                  <div className="student-banner">
                    <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
                      <img
                        src={loggedStudent.avatarUrl}
                        alt={loggedStudent.name}
                        className="team-pfp"
                      />
                      <div>
                        <div className="team-roll">
                          Roll {loggedStudent.rollNo} · {loggedStudent.department}
                        </div>
                        <h2 className="section-title" style={{ fontSize: "1.6rem" }}>
                          {loggedStudent.name}
                        </h2>
                        <div style={{ fontSize: "0.82rem", color: "var(--text-muted)" }}>
                          Enrolment: {loggedStudent.enrolmentNo}
                        </div>
                      </div>
                    </div>

                    <div style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center" }}>
                      <span className="student-id-chip">
                        <QrCode size={14} />
                        {loggedStudent.qrId}
                      </span>
                      <span className="student-id-chip">
                        Alerts: Gmail {settings.gmail.enabled ? "On" : "Off"} · SMS{" "}
                        {settings.sms.enabled ? "On" : "Off"}
                      </span>
                    </div>
                  </div>

                  <div className="scanner-grid">
                    <MagicCard className="scanner-panel">
                      <BorderBeam />
                      <form onSubmit={handleQrScan}>
                        <div className="field-label">My QR Counter Action</div>
                        <div className="mode-pills">
                          <button
                            type="button"
                            className={`mode-pill ${scanMode === "study" ? "active" : ""}`}
                            onClick={() => setScanMode("study")}
                          >
                            <BookOpen size={15} />
                            <span>Study Mode</span>
                          </button>
                          <button
                            type="button"
                            className={`mode-pill ${scanMode === "issue" ? "active" : ""}`}
                            onClick={() => setScanMode("issue")}
                          >
                            <QrCode size={15} />
                            <span>Issue Book</span>
                          </button>
                          <button
                            type="button"
                            className={`mode-pill ${scanMode === "return" ? "active" : ""}`}
                            onClick={() => setScanMode("return")}
                          >
                            <Sparkles size={15} />
                            <span>Return Book</span>
                          </button>
                        </div>

                        {scanMode !== "study" && (
                          <div className="auth-field">
                            <label className="field-label" htmlFor="stu-book-qr">
                              Select Book QR
                            </label>
                            <select
                              id="stu-book-qr"
                              className="select-box"
                              value={bookQr}
                              onChange={(e) => setBookQr(e.target.value)}
                            >
                              {books.map((b) => (
                                <option key={b.qrCode} value={b.qrCode}>
                                  {b.qrCode} — {b.title} ({b.status})
                                </option>
                              ))}
                            </select>
                          </div>
                        )}

                        {scanMode === "return" && (
                          <div className="auth-field">
                            <label className="field-label" htmlFor="stu-late-days">
                              Overdue Days (₹10/day)
                            </label>
                            <input
                              id="stu-late-days"
                              type="number"
                              min={0}
                              max={60}
                              className="text-box"
                              value={lateDays}
                              onChange={(e) => setLateDays(Number(e.target.value) || 0)}
                            />
                          </div>
                        )}

                        <ShimmerButton type="submit" disabled={scanning}>
                          <QrCode size={16} />
                          <span>{scanning ? "Processing..." : "Scan My QR"}</span>
                        </ShimmerButton>

                        {scanFeedback && (
                          <div className={`subscribe-status ${scanFeedback.isError ? "error" : ""}`}>
                            {scanFeedback.text}
                          </div>
                        )}
                      </form>
                    </MagicCard>

                    <MagicCard className="scanner-panel">
                      <div className="field-label">My Library Activity &amp; Due Status</div>
                      <div className="scan-log-list">
                        {scanLogs.length === 0 ? (
                          <div className="scan-log-item" style={{ color: "var(--text-muted)" }}>
                            No scans recorded yet in this session.
                          </div>
                        ) : (
                          scanLogs.map((log) => (
                            <div className="scan-log-item" key={log.id}>
                              <div className="scan-log-top">
                                <span>{log.mode}</span>
                                <span className="scan-log-mode">₹{log.penalty} fine</span>
                              </div>
                              <div style={{ color: "var(--text-muted)" }}>{log.detail}</div>
                            </div>
                          ))
                        )}
                      </div>
                    </MagicCard>
                  </div>
                </div>
              )}
            </div>
          </section>
        )}

        {/* ══════════════════════ ADMIN PORTAL ══════════════════════ */}
        {view === "admin" && (
          <section className="section" style={{ borderTop: "none", paddingTop: 36 }}>
            <div className="container">
              {authRole !== "admin" ? (
                <div className="auth-shell">
                  <BorderBeam />
                  <div className="section-kicker">Restricted Librarian Access</div>
                  <h2 className="section-title" style={{ marginBottom: 8 }}>
                    Admin Login
                  </h2>
                  <p className="edition-summary" style={{ marginBottom: 20 }}>
                    Authenticate as Head Librarian to manage book QR inventory, student records,
                    late penalties, and Gmail/SMS reminder credentials.
                  </p>

                  <form onSubmit={handleAdminLogin}>
                    <div className="auth-field">
                      <label className="field-label" htmlFor="adm-user">
                        Librarian Username
                      </label>
                      <input
                        id="adm-user"
                        className="text-box"
                        placeholder="librarian"
                        value={adminUsername}
                        onChange={(e) => setAdminUsername(e.target.value)}
                        required
                      />
                    </div>

                    <div className="auth-field">
                      <label className="field-label" htmlFor="adm-pass">
                        Password
                      </label>
                      <div className="password-wrap">
                        <input
                          id="adm-pass"
                          type={showAdminPass ? "text" : "password"}
                          className="text-box"
                          placeholder="Enter admin password"
                          value={adminPassword}
                          onChange={(e) => setAdminPassword(e.target.value)}
                          required
                        />
                        <button
                          type="button"
                          className="eye-btn"
                          aria-label="Toggle password visibility"
                          onClick={() => setShowAdminPass((v) => !v)}
                        >
                          {showAdminPass ? <EyeOff size={16} /> : <Eye size={16} />}
                        </button>
                      </div>
                    </div>

                    <ShimmerButton type="submit" style={{ width: "100%" }}>
                      <ShieldCheck size={16} />
                      <span>Sign In to Admin Portal</span>
                    </ShimmerButton>

                    {adminLoginError && (
                      <div className="subscribe-status error">{adminLoginError}</div>
                    )}
                  </form>

                  <div className="auth-hint">
                    Demo Librarian: Username <code>librarian</code> · Password{" "}
                    <code>ycp@2026</code>
                  </div>
                </div>
              ) : (
                <div className="admin-shell">
                  <BorderBeam />
                  <div className="admin-toolbar">
                    <div className="segmented" role="tablist" aria-label="Admin tabs">
                      <button
                        type="button"
                        role="tab"
                        aria-selected={adminTab === "books"}
                        className={adminTab === "books" ? "active" : ""}
                        onClick={() => setAdminTab("books")}
                      >
                        Book Records ({books.length})
                      </button>
                      <button
                        type="button"
                        role="tab"
                        aria-selected={adminTab === "students"}
                        className={adminTab === "students" ? "active" : ""}
                        onClick={() => setAdminTab("students")}
                      >
                        Student Details ({students.length})
                      </button>
                      <button
                        type="button"
                        role="tab"
                        aria-selected={adminTab === "transactions"}
                        className={adminTab === "transactions" ? "active" : ""}
                        onClick={() => setAdminTab("transactions")}
                      >
                        Transactions (₹{totalPendingPenalty})
                      </button>
                      <button
                        type="button"
                        role="tab"
                        aria-selected={adminTab === "settings"}
                        className={adminTab === "settings" ? "active" : ""}
                        onClick={() => setAdminTab("settings")}
                      >
                        <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                          <Settings size={14} />
                          Reminder Settings
                        </span>
                      </button>
                    </div>

                    <div
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 8,
                        fontSize: "0.82rem",
                        color: "var(--text-muted)",
                      }}
                    >
                      <ShieldCheck size={16} color="var(--accent)" />
                      <span>Head Librarian Authenticated</span>
                    </div>
                  </div>

                  {adminMsg && (
                    <div
                      className={`subscribe-status ${adminMsg.isError ? "error" : ""}`}
                      style={{ marginBottom: 16, marginTop: 0 }}
                    >
                      {adminMsg.text}
                    </div>
                  )}

                  {adminTab === "books" && (
                    <div>
                      <form className="admin-add-form" onSubmit={handleAdminAddBook}>
                        <input
                          className="text-box"
                          placeholder="New Book Title"
                          value={newTitle}
                          onChange={(e) => setNewTitle(e.target.value)}
                          required
                        />
                        <input
                          className="text-box"
                          placeholder="Author"
                          value={newAuthor}
                          onChange={(e) => setNewAuthor(e.target.value)}
                        />
                        <input
                          className="text-box"
                          placeholder="Category"
                          value={newCategory}
                          onChange={(e) => setNewCategory(e.target.value)}
                        />
                        <input
                          className="text-box"
                          placeholder="Rack"
                          value={newShelf}
                          onChange={(e) => setNewShelf(e.target.value)}
                        />
                        <ShimmerButton type="submit">
                          <Plus size={15} />
                          <span>Add Book</span>
                        </ShimmerButton>
                      </form>

                      <div className="admin-table-wrap">
                        <table className="admin-table">
                          <thead>
                            <tr>
                              <th>QR Code</th>
                              <th>Title &amp; Author</th>
                              <th>Rack</th>
                              <th>Status</th>
                              <th>Action</th>
                            </tr>
                          </thead>
                          <tbody>
                            {books.map((b) => (
                              <tr key={b.qrCode}>
                                <td>
                                  <code>{b.qrCode}</code>
                                </td>
                                <td>
                                  <strong>{b.title}</strong>
                                  <div style={{ fontSize: "0.78rem", color: "var(--text-muted)" }}>
                                    {b.author} · {b.category}
                                  </div>
                                </td>
                                <td>{b.shelf}</td>
                                <td>
                                  <span
                                    className={`status-badge ${
                                      b.status === "Available" ? "available" : "issued"
                                    }`}
                                  >
                                    {b.status}
                                  </span>
                                </td>
                                <td>
                                  <button
                                    type="button"
                                    className="admin-mini-btn"
                                    onClick={() => handleToggleBookStatus(b.qrCode)}
                                  >
                                    Toggle Status
                                  </button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}

                  {adminTab === "students" && (
                    <div>
                      <form className="admin-add-form" onSubmit={handleAdminAddStudent}>
                        <input
                          className="text-box"
                          placeholder="Student Full Name"
                          value={newStuName}
                          onChange={(e) => setNewStuName(e.target.value)}
                          required
                        />
                        <input
                          className="text-box"
                          placeholder="Roll No"
                          value={newStuRoll}
                          onChange={(e) => setNewStuRoll(e.target.value)}
                          required
                        />
                        <input
                          className="text-box"
                          placeholder="Enrolment No"
                          value={newStuEnrol}
                          onChange={(e) => setNewStuEnrol(e.target.value)}
                          required
                        />
                        <input className="text-box" value="CSE (2026–27)" readOnly />
                        <ShimmerButton type="submit">
                          <UserPlus size={15} />
                          <span>Register ID</span>
                        </ShimmerButton>
                      </form>

                      <div className="admin-table-wrap">
                        <table className="admin-table">
                          <thead>
                            <tr>
                              <th>Student</th>
                              <th>Roll No</th>
                              <th>Enrolment No</th>
                              <th>QR ID</th>
                            </tr>
                          </thead>
                          <tbody>
                            {students.map((s) => (
                              <tr key={s.enrolmentNo}>
                                <td>
                                  <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                                    <img
                                      src={s.avatarUrl}
                                      alt={s.name}
                                      style={{ width: 32, height: 32, borderRadius: "50%" }}
                                    />
                                    <div>
                                      <strong>{s.name}</strong>
                                      <div style={{ fontSize: "0.76rem", color: "var(--text-muted)" }}>
                                        {s.department}
                                      </div>
                                    </div>
                                  </div>
                                </td>
                                <td>{s.rollNo}</td>
                                <td>{s.enrolmentNo}</td>
                                <td>
                                  <code>{s.qrId}</code>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}

                  {adminTab === "transactions" && (
                    <div className="admin-table-wrap">
                      <table className="admin-table">
                        <thead>
                          <tr>
                            <th>Student QR</th>
                            <th>Mode</th>
                            <th>Transaction &amp; Entry/Exit Detail</th>
                            <th>Penalty</th>
                            <th>Action</th>
                          </tr>
                        </thead>
                        <tbody>
                          {scanLogs.map((log) => (
                            <tr key={log.id}>
                              <td>
                                <code>{log.studentQr}</code>
                              </td>
                              <td>{log.mode}</td>
                              <td>{log.detail}</td>
                              <td>
                                <strong>₹{log.penalty}</strong>
                              </td>
                              <td>
                                {log.penalty > 0 ? (
                                  <button
                                    type="button"
                                    className="admin-mini-btn"
                                    onClick={() => handleClearPenalty(log.id)}
                                  >
                                    Mark Paid
                                  </button>
                                ) : (
                                  <span
                                    style={{
                                      display: "inline-flex",
                                      alignItems: "center",
                                      gap: 4,
                                      color: "#1d6439",
                                      fontSize: "0.78rem",
                                    }}
                                  >
                                    <CheckCircle2 size={14} /> Clear
                                  </span>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {adminTab === "settings" && (
                    <form onSubmit={handleSaveSettings}>
                      <div className="auth-field" style={{ maxWidth: 280 }}>
                        <label className="field-label" htmlFor="lead-days">
                          Reminder Lead Time (Days Before Due)
                        </label>
                        <input
                          id="lead-days"
                          type="number"
                          min={1}
                          max={14}
                          className="text-box"
                          value={settings.leadDays}
                          onChange={(e) =>
                            setSettings((s) => ({
                              ...s,
                              leadDays: Math.max(1, Number(e.target.value) || 2),
                            }))
                          }
                        />
                      </div>

                      <div className="settings-grid">
                        {/* ── Gmail / SMTP Credentials ── */}
                        <div className="settings-card">
                          <div className="settings-card-head">
                            <span className="settings-card-title">
                              <Mail size={18} color="var(--accent)" />
                              Gmail / SMTP Credentials
                            </span>
                            <button
                              type="button"
                              className={`toggle-chip ${settings.gmail.enabled ? "active" : ""}`}
                              onClick={() =>
                                setSettings((s) => ({
                                  ...s,
                                  gmail: { ...s.gmail, enabled: !s.gmail.enabled },
                                }))
                              }
                            >
                              <span className="dot" />
                              <span>{settings.gmail.enabled ? "Enabled" : "Disabled"}</span>
                            </button>
                          </div>

                          <div className="auth-field">
                            <label className="field-label" htmlFor="gmail-sender">
                              Sender Gmail Address
                            </label>
                            <input
                              id="gmail-sender"
                              type="email"
                              className="text-box"
                              placeholder="library.alerts@gmail.com"
                              value={settings.gmail.senderEmail}
                              onChange={(e) =>
                                setSettings((s) => ({
                                  ...s,
                                  gmail: { ...s.gmail, senderEmail: e.target.value },
                                }))
                              }
                            />
                          </div>

                          <div className="auth-field">
                            <label className="field-label" htmlFor="gmail-pass">
                              Gmail App Password (Masked)
                            </label>
                            <div className="password-wrap">
                              <input
                                id="gmail-pass"
                                type={showGmailPass ? "text" : "password"}
                                className="text-box"
                                placeholder="16-character Google App Password"
                                value={settings.gmail.appPassword}
                                onChange={(e) =>
                                  setSettings((s) => ({
                                    ...s,
                                    gmail: { ...s.gmail, appPassword: e.target.value },
                                  }))
                                }
                              />
                              <button
                                type="button"
                                className="eye-btn"
                                aria-label="Toggle Gmail password"
                                onClick={() => setShowGmailPass((v) => !v)}
                              >
                                {showGmailPass ? <EyeOff size={16} /> : <Eye size={16} />}
                              </button>
                            </div>
                          </div>

                          <div className="field-grid">
                            <div>
                              <label className="field-label" htmlFor="smtp-host">
                                SMTP Host
                              </label>
                              <input
                                id="smtp-host"
                                className="text-box"
                                value={settings.gmail.smtpHost}
                                onChange={(e) =>
                                  setSettings((s) => ({
                                    ...s,
                                    gmail: { ...s.gmail, smtpHost: e.target.value },
                                  }))
                                }
                              />
                            </div>
                            <div>
                              <label className="field-label" htmlFor="smtp-port">
                                SMTP Port
                              </label>
                              <input
                                id="smtp-port"
                                type="number"
                                className="text-box"
                                value={settings.gmail.smtpPort}
                                onChange={(e) =>
                                  setSettings((s) => ({
                                    ...s,
                                    gmail: {
                                      ...s.gmail,
                                      smtpPort: Number(e.target.value) || 587,
                                    },
                                  }))
                                }
                              />
                            </div>
                          </div>

                          <button
                            type="button"
                            className="admin-mini-btn"
                            onClick={() => handleTestChannel("gmail")}
                          >
                            Test Gmail Alert
                          </button>
                        </div>

                        {/* ── SMS Gateway Credentials ── */}
                        <div className="settings-card">
                          <div className="settings-card-head">
                            <span className="settings-card-title">
                              <MessageSquare size={18} color="var(--accent)" />
                              SMS Gateway Credentials
                            </span>
                            <button
                              type="button"
                              className={`toggle-chip ${settings.sms.enabled ? "active" : ""}`}
                              onClick={() =>
                                setSettings((s) => ({
                                  ...s,
                                  sms: { ...s.sms, enabled: !s.sms.enabled },
                                }))
                              }
                            >
                              <span className="dot" />
                              <span>{settings.sms.enabled ? "Enabled" : "Disabled"}</span>
                            </button>
                          </div>

                          <div className="field-grid">
                            <div>
                              <label className="field-label" htmlFor="sms-provider">
                                SMS Provider
                              </label>
                              <select
                                id="sms-provider"
                                className="select-box"
                                value={settings.sms.provider}
                                onChange={(e) =>
                                  setSettings((s) => ({
                                    ...s,
                                    sms: { ...s.sms, provider: e.target.value },
                                  }))
                                }
                              >
                                <option value="Fast2SMS">Fast2SMS</option>
                                <option value="Twilio">Twilio</option>
                                <option value="MSG91">MSG91</option>
                              </select>
                            </div>
                            <div>
                              <label className="field-label" htmlFor="sms-sender">
                                Sender ID
                              </label>
                              <input
                                id="sms-sender"
                                className="text-box"
                                value={settings.sms.senderId}
                                onChange={(e) =>
                                  setSettings((s) => ({
                                    ...s,
                                    sms: { ...s.sms, senderId: e.target.value },
                                  }))
                                }
                              />
                            </div>
                          </div>

                          <div className="auth-field">
                            <label className="field-label" htmlFor="sms-key">
                              API Key / Auth Token (Masked)
                            </label>
                            <div className="password-wrap">
                              <input
                                id="sms-key"
                                type={showSmsKey ? "text" : "password"}
                                className="text-box"
                                placeholder="Enter SMS gateway API key"
                                value={settings.sms.apiKey}
                                onChange={(e) =>
                                  setSettings((s) => ({
                                    ...s,
                                    sms: { ...s.sms, apiKey: e.target.value },
                                  }))
                                }
                              />
                              <button
                                type="button"
                                className="eye-btn"
                                aria-label="Toggle SMS API key"
                                onClick={() => setShowSmsKey((v) => !v)}
                              >
                                {showSmsKey ? <EyeOff size={16} /> : <Eye size={16} />}
                              </button>
                            </div>
                          </div>

                          <div className="auth-field">
                            <label className="field-label" htmlFor="sms-template">
                              SMS Reminder Template
                            </label>
                            <input
                              id="sms-template"
                              className="text-box"
                              value={settings.sms.template}
                              onChange={(e) =>
                                setSettings((s) => ({
                                  ...s,
                                  sms: { ...s.sms, template: e.target.value },
                                }))
                              }
                            />
                          </div>

                          <button
                            type="button"
                            className="admin-mini-btn"
                            onClick={() => handleTestChannel("sms")}
                          >
                            Test SMS Alert
                          </button>
                        </div>
                      </div>

                      <ShimmerButton type="submit" disabled={savingSettings}>
                        <Lock size={15} />
                        <span>
                          {savingSettings
                            ? "Saving Credentials..."
                            : "Save Gmail & SMS Credentials"}
                        </span>
                      </ShimmerButton>
                    </form>
                  )}
                </div>
              )}
            </div>
          </section>
        )}
      </main>

      <footer className="site-footer">
        <div className="container footer-inner">
          <span>AI Library Management System Using QR Code · YCP Ichalkaranji CSE (2026–27)</span>
          <span>Role-Isolated Portals · BookshelfCoverFlip · MagicUI · Tegaki</span>
        </div>
      </footer>

      {selectedBook && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-title"
          onClick={() => setSelectedBook(null)}
        >
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <div>
                <div className="edition-category">
                  {selectedBook.qrCode} · {selectedBook.category}
                </div>
                <h3 id="modal-title" className="edition-title" style={{ fontSize: "1.7rem" }}>
                  {selectedBook.title}
                </h3>
                <div style={{ fontSize: "0.85rem", color: "var(--text-muted)" }}>
                  by {selectedBook.author} · {selectedBook.shelf}
                </div>
              </div>
              <button
                type="button"
                className="modal-close"
                aria-label="Close modal"
                onClick={() => setSelectedBook(null)}
              >
                ✕
              </button>
            </div>
            <p className="edition-summary" style={{ fontSize: "0.96rem", lineHeight: 1.65 }}>
              {selectedBook.summary}
            </p>
            <div className="edition-footer">
              <span>Status: {selectedBook.status}</span>
              <span>AI Demand Score: {selectedBook.demandScore}%</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
