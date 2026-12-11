import { useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import {
  Activity,
  ArrowLeftRight,
  ArrowRight,
  Award,
  Ban,
  Bell,
  BookOpen,
  Camera,
  Calendar,
  Check,
  CheckCircle2,
  Download,
  Eye,
  EyeOff,
  GraduationCap,
  Lock,
  LogOut,
  Mail,
  MessageSquare,
  Plus,
  QrCode,
  Rocket,
  Save,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  User,
  UserCheck,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { TegakiRenderer } from "tegaki/react";
import caveat from "tegaki/fonts/caveat";
import BookshelfCoverFlip from "./components/BookshelfCoverFlip";
import { ShelfPlanter } from "./components/ShelfPlanter";
import { KeptActivityChart, KeptTickMeter } from "./components/KeptDashboardWidgets";
import logoSvg from "./assets/logo.svg";
import {
  ArchitectureFlow,
  AvatarCircles,
  BorderBeam,
  FloatingPolygonsBackground,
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
type ScanMode = "study" | "issue" | "return";
type StudentTab = "counter" | "profile" | "recommendations" | "alerts";
type AdminTab = "issue" | "students" | "create-user" | "books" | "transactions" | "settings";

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

function getViewFromUrl(): PortalView {
  if (typeof window === "undefined") return "overview";
  const path = window.location.pathname.toLowerCase();
  const hash = window.location.hash.toLowerCase();
  const params = new URLSearchParams(window.location.search);
  if (
    path === "/admin" ||
    path.startsWith("/admin/") ||
    hash === "#admin-portal" ||
    params.get("portal") === "admin"
  ) {
    return "admin";
  }
  if (
    path === "/student" ||
    path.startsWith("/student/") ||
    hash === "#student-portal" ||
    params.get("portal") === "student"
  ) {
    return "student";
  }
  return "overview";
}

export function App() {
  const [view, setViewState] = useState<PortalView>(() => getViewFromUrl());
  const [scrollProgress, setScrollProgress] = useState(0);
  const [books, setBooks] = useState<BookEdition[]>(LIBRARY_BOOKS);
  const [students, setStudents] = useState<StudentMember[]>(PROJECT_TEAM);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedBook, setSelectedBook] = useState<BookEdition | null>(null);

  // Auth state (role-isolated)
  const [authToken, setAuthToken] = useState<string>("");
  const [authRole, setAuthRole] = useState<"student" | "admin" | null>(null);
  const [loggedStudent, setLoggedStudent] = useState<StudentMember | null>(null);
  const [studentTab, setStudentTab] = useState<StudentTab>("counter");
  const [profileDraft, setProfileDraft] = useState<StudentMember | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMsg, setProfileMsg] = useState<{ text: string; isError?: boolean } | null>(null);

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

  // QR Scanner Simulator state
  const [scanMode, setScanMode] = useState<ScanMode>("issue");
  const [bookQr, setBookQr] = useState(LIBRARY_BOOKS[0].qrCode);
  const [lateDays, setLateDays] = useState(0);
  const [scanning, setScanning] = useState(false);
  const [scanFeedback, setScanFeedback] = useState<{ text: string; isError?: boolean } | null>(null);
  const [scanLogs, setScanLogs] = useState<ScanLog[]>([]);

  // Admin Portal state
  const [adminTab, setAdminTab] = useState<AdminTab>("issue");
  const [adminStudentQr, setAdminStudentQr] = useState(PROJECT_TEAM[0].qrId);
  const [adminBookQr, setAdminBookQr] = useState(LIBRARY_BOOKS[0].qrCode);
  const [adminScanMode, setAdminScanMode] = useState<ScanMode>("issue");
  const [adminLateDays, setAdminLateDays] = useState(0);
  const [adminScanning, setAdminScanning] = useState(false);
  const [inspectedUser, setInspectedUser] = useState<StudentMember | null>(null);
  const [userFilter, setUserFilter] = useState<"All" | "Active" | "Detained" | "Pending">("All");
  const [newTitle, setNewTitle] = useState("");
  const [newAuthor, setNewAuthor] = useState("");
  const [newCategory, setNewCategory] = useState("Core CS");
  const [newShelf, setNewShelf] = useState("Rack E1");
  const [newStuName, setNewStuName] = useState("");
  const [newStuRoll, setNewStuRoll] = useState("");
  const [newStuEnrol, setNewStuEnrol] = useState("");
  const [newStuDept, setNewStuDept] = useState("Computer Science & Engineering");
  const [newStuYear, setNewStuYear] = useState("Third Year");
  const [newStuSem, setNewStuSem] = useState("Semester 6");
  const [newStuEmail, setNewStuEmail] = useState("");
  const [newStuPhone, setNewStuPhone] = useState("");
  const [newStuRole, setNewStuRole] = useState("Registered Student");
  const [adminMsg, setAdminMsg] = useState<{ text: string; isError?: boolean } | null>(null);
  const [dashboardSearch, setDashboardSearch] = useState("");
  const [alertRequestMsg, setAlertRequestMsg] = useState<{ text: string; isError?: boolean } | null>(
    null
  );
  const [savingAlertReq, setSavingAlertReq] = useState(false);

  const isLoggedInDashboard =
    (view === "student" && authRole === "student" && Boolean(loggedStudent)) ||
    (view === "admin" && authRole === "admin");

  // Admin Reminder Settings (Gmail & SMS)
  const [settings, setSettings] = useState<ReminderSettingsState>(DEFAULT_SETTINGS);
  const [showGmailPass, setShowGmailPass] = useState(false);
  const [showSmsKey, setShowSmsKey] = useState(false);
  const [savingSettings, setSavingSettings] = useState(false);

  const navigate = (nextView: PortalView, sectionId?: string) => {
    setViewState(nextView);
    const targetPath =
      nextView === "admin" ? "/admin" : nextView === "student" ? "/student" : "/";
    if (window.location.pathname !== targetPath) {
      window.history.pushState(null, "", targetPath);
    }
    if (sectionId && nextView === "overview") {
      requestAnimationFrame(() => {
        document.getElementById(sectionId)?.scrollIntoView({ behavior: "smooth" });
      });
    } else {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  useEffect(() => {
    const syncFromUrl = () => setViewState(getViewFromUrl());
    window.addEventListener("popstate", syncFromUrl);
    window.addEventListener("hashchange", syncFromUrl);
    return () => {
      window.removeEventListener("popstate", syncFromUrl);
      window.removeEventListener("hashchange", syncFromUrl);
    };
  }, []);

  // Scroll progress bar (AqvaFusion pattern)
  useEffect(() => {
    let raf = 0;
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const doc = document.documentElement;
        const max = Math.max(1, doc.scrollHeight - window.innerHeight);
        setScrollProgress(Math.min(1, Math.max(0, window.scrollY / max)));
      });
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  // Load public books only on initial load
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

  const filteredCatalogue = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = books.filter(
      (b) =>
        !q ||
        b.title.toLowerCase().includes(q) ||
        b.author.toLowerCase().includes(q) ||
        b.category.toLowerCase().includes(q) ||
        b.qrCode.toLowerCase().includes(q)
    );
    return list.sort((a, b) => b.demandScore - a.demandScore);
  }, [books, searchQuery]);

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
      const merged = { ...matched, ...data.user };
      setLoggedStudent(merged);
      setProfileDraft({ ...merged });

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
      if (
        !matched ||
        (stuPasscode.trim() !== matched.enrolmentNo.slice(-4) && stuPasscode.trim() !== "1234")
      ) {
        setStuLoginError("Invalid student ID or passcode.");
        return;
      }
      setAuthToken("local-student-token");
      setAuthRole("student");
      setLoggedStudent(matched);
      setProfileDraft({ ...matched });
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
    setProfileDraft(null);
    setProfileMsg(null);
    setScanLogs([]);
    setScanFeedback(null);
    setAdminMsg(null);
    setStuPasscode("");
    setAdminPassword("");
  };

  const handlePfpFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 1.5 * 1024 * 1024) {
      setProfileMsg({ text: "Please select a PFP image under 1.5 MB.", isError: true });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setProfileDraft((d) => (d ? { ...d, avatarUrl: reader.result as string } : d));
        setProfileMsg({ text: "PFP preview updated — click Save Profile to apply." });
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    if (!profileDraft) return;
    setSavingProfile(true);
    setProfileMsg(null);
    try {
      const res = await fetch("/api/student/profile", {
        method: "PUT",
        headers: authHeaders(),
        body: JSON.stringify(profileDraft),
      });
      const data = await res.json();
      if (res.ok && data.student) {
        const updated = { ...profileDraft, ...data.student };
        setLoggedStudent(updated);
        setStudents((prev) =>
          prev.map((s) => (s.enrolmentNo === updated.enrolmentNo ? updated : s))
        );
        setProfileMsg({ text: data.message || "Profile & PFP saved successfully." });
      } else {
        setProfileMsg({ text: data?.error || "Unable to save profile.", isError: true });
      }
    } catch {
      setLoggedStudent(profileDraft);
      setStudents((prev) =>
        prev.map((s) => (s.enrolmentNo === profileDraft.enrolmentNo ? profileDraft : s))
      );
      setProfileMsg({ text: "Profile & PFP updated in current session." });
    } finally {
      setSavingProfile(false);
    }
  };

  const handleDownloadDossier = () => {
    if (!profileDraft) return;
    const lines = [
      "AI QR LIBRARY — STUDENT ACADEMIC & LIBRARY DOSSIER",
      "====================================================",
      `Name: ${profileDraft.name}`,
      `PRN / Enrolment No: ${profileDraft.enrolmentNo}`,
      `Roll No: ${profileDraft.rollNo} | QR ID: ${profileDraft.qrId}`,
      `College: ${profileDraft.college || "YCP College of Engineering, Ichalkaranji"}`,
      `Department: ${profileDraft.department}`,
      `Year & Semester: ${profileDraft.year || "Third Year"} · ${profileDraft.semester || "Semester 6"}`,
      `CGPA: ${profileDraft.cgpa || "8.85"} | Batch: ${profileDraft.graduationYear || "2027"}`,
      `Phone: ${profileDraft.phone || ""} | Email: ${profileDraft.email || ""}`,
      `LinkedIn: ${profileDraft.linkedin || ""} | GitHub: ${profileDraft.github || ""}`,
      `Preferred Subjects: ${profileDraft.preferredSubjects || ""}`,
      `Study Mode Preference: ${profileDraft.studyModePref || ""}`,
      `Readiness Score: ${profileDraft.readinessScore ?? 88}% | Streak: ${profileDraft.streakDays ?? 14} days`,
      "====================================================",
    ].join("\n");
    const blob = new Blob([lines], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${profileDraft.name.replace(/\s+/g, "_")}_Library_Dossier.txt`;
    a.click();
    URL.revokeObjectURL(url);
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

  const handleAdminDeskScan = async (e: FormEvent) => {
    e.preventDefault();
    if (!adminStudentQr || !adminBookQr) return;
    setAdminScanning(true);
    setAdminMsg(null);
    const selectedStu = students.find((s) => s.qrId === adminStudentQr);
    try {
      const res = await fetch("/api/scan", {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({
          studentQr: adminStudentQr,
          bookQr: adminBookQr,
          mode: adminScanMode,
          lateDays: adminScanMode === "return" ? adminLateDays : 0,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAdminMsg({ text: data?.error || "Counter transaction failed.", isError: true });
      } else {
        if (Array.isArray(data.books)) setBooks(data.books);
        if (data.entry) setScanLogs((prev) => [data.entry, ...prev]);
        const targetLabel = selectedStu ? `${selectedStu.name} (${selectedStu.rollNo})` : adminStudentQr;
        setAdminMsg({
          text: `${adminScanMode.toUpperCase()} completed for ${targetLabel}: ${data.entry?.detail || adminBookQr}`,
        });
      }
    } catch {
      const book = books.find((b) => b.qrCode === adminBookQr);
      const nextStatus = adminScanMode === "issue" ? "Issued" : "Available";
      const penalty = adminScanMode === "return" ? Math.max(0, adminLateDays) * 10 : 0;
      const entry: ScanLog = {
        id: `adm-${Date.now()}`,
        studentQr: adminStudentQr,
        mode:
          adminScanMode === "study"
            ? "Study Mode"
            : adminScanMode === "issue"
              ? "Issued (Admin)"
              : "Returned (Admin)",
        detail: `${book?.title || adminBookQr} · ${nextStatus}`,
        penalty,
      };
      setBooks((prev) =>
        prev.map((b) =>
          b.qrCode === adminBookQr
            ? {
                ...b,
                status: adminScanMode === "study" ? b.status : nextStatus,
                subtitle: `${adminScanMode === "study" ? b.status : nextStatus} · ${b.shelf}`,
              }
            : b
        )
      );
      setScanLogs((prev) => [entry, ...prev]);
      setAdminMsg({
        text: `${adminScanMode.toUpperCase()} recorded locally for ${selectedStu?.name || adminStudentQr}.`,
      });
    } finally {
      setAdminScanning(false);
    }
  };

  const handleAdminAddStudent = async (e: FormEvent) => {
    e.preventDefault();
    if (!newStuName.trim() || !newStuRoll.trim() || !newStuEnrol.trim()) return;
    setAdminMsg(null);
    const trimmedName = newStuName.trim();
    const parts = trimmedName.split(/\s+/);
    const initials =
      parts.length >= 2
        ? `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
        : trimmedName.slice(0, 2).toUpperCase();
    const newStudent: StudentMember = {
      rollNo: newStuRoll.trim(),
      enrolmentNo: newStuEnrol.trim(),
      name: trimmedName,
      qrId: `STU-QR-${newStuEnrol.trim()}`,
      department: newStuDept.trim() || "Computer Science & Engineering",
      role: newStuRole.trim() || "Registered Student",
      avatarBg: "#192433",
      initials,
      avatarUrl: PROJECT_TEAM[students.length % PROJECT_TEAM.length]?.avatarUrl || PROJECT_TEAM[0].avatarUrl,
      year: newStuYear,
      semester: newStuSem,
      email: newStuEmail.trim() || `${trimmedName.toLowerCase().replace(/[^a-z0-9]+/g, ".")}@ycp.edu.in`,
      phone: newStuPhone.trim() || "+91 98230 00000",
      college: "YCP College of Engineering",
      status: "Active",
    };
    try {
      const res = await fetch("/api/admin/students", {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify(newStudent),
      });
      const data = await res.json();
      if (!res.ok) {
        setAdminMsg({ text: data?.error || "Failed to create user.", isError: true });
        return;
      }
      if (Array.isArray(data.students)) {
        setStudents(data.students);
      } else {
        setStudents((prev) => [...prev, data.student || newStudent]);
      }
      setAdminStudentQr((data.student || newStudent).qrId);
      setAdminMsg({ text: `Created user ${newStudent.name} (${newStudent.qrId}).` });
    } catch {
      setStudents((prev) => [...prev, newStudent]);
      setAdminStudentQr(newStudent.qrId);
      setAdminMsg({ text: `Created user ${newStudent.name} locally.` });
    }
    setNewStuName("");
    setNewStuRoll("");
    setNewStuEnrol("");
    setNewStuEmail("");
    setNewStuPhone("");
  };

  const handleToggleUserStatus = async (enrolmentNo: string) => {
    setAdminMsg(null);
    try {
      const res = await fetch("/api/admin/students/status", {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({ enrolmentNo }),
      });
      const data = await res.json();
      if (res.ok && Array.isArray(data.students)) {
        setStudents(data.students);
        if (inspectedUser?.enrolmentNo === enrolmentNo && data.student) {
          setInspectedUser(data.student);
        }
        setAdminMsg({
          text: `${data.student?.name || enrolmentNo} is now ${data.student?.status || "updated"}.`,
        });
        return;
      }
    } catch {
      // Fallback
    }
    setStudents((prev) =>
      prev.map((s) =>
        s.enrolmentNo === enrolmentNo
          ? { ...s, status: s.status === "Detained" ? "Active" : "Detained" }
          : s
      )
    );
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

  const handleStudentAlertRequest = async (e: FormEvent) => {
    e.preventDefault();
    if (!profileDraft) return;
    setSavingAlertReq(true);
    setAlertRequestMsg(null);
    try {
      const res = await fetch("/api/student/alert-request", {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({
          enrolmentNo: profileDraft.enrolmentNo,
          email: profileDraft.email,
          phone: profileDraft.phone,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAlertRequestMsg({
          text: data?.error || "Unable to submit verification request.",
          isError: true,
        });
      } else {
        const updated: StudentMember = {
          ...profileDraft,
          ...(data.student || {}),
          alertPermission: "Pending",
        };
        setLoggedStudent(updated);
        setProfileDraft(updated);
        setStudents((prev) =>
          prev.map((s) => (s.enrolmentNo === updated.enrolmentNo ? updated : s))
        );
        setAlertRequestMsg({
          text:
            data.message ||
            "Email & SMS saved. Verification submitted to Admin for alert permission.",
        });
      }
    } catch {
      const updated: StudentMember = {
        ...profileDraft,
        alertPermission: "Pending",
      };
      setLoggedStudent(updated);
      setProfileDraft(updated);
      setStudents((prev) =>
        prev.map((s) => (s.enrolmentNo === updated.enrolmentNo ? updated : s))
      );
      setAlertRequestMsg({
        text: "Saved locally & marked Pending Admin Verification.",
      });
    } finally {
      setSavingAlertReq(false);
    }
  };

  const handleAdminAlertPermission = async (
    enrolmentNo: string,
    alertPermission: "Verified" | "Revoked"
  ) => {
    setAdminMsg(null);
    try {
      const res = await fetch("/api/admin/students/alert-permission", {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({ enrolmentNo, alertPermission }),
      });
      const data = await res.json();
      if (res.ok && Array.isArray(data.students)) {
        setStudents(data.students);
        if (loggedStudent?.enrolmentNo === enrolmentNo && data.student) {
          setLoggedStudent(data.student);
          setProfileDraft(data.student);
        }
        setAdminMsg({
          text: `${data.student?.name || enrolmentNo} alert channel permission set to ${alertPermission}.`,
        });
        return;
      }
    } catch {
      // Fallback
    }
    setStudents((prev) =>
      prev.map((s) => (s.enrolmentNo === enrolmentNo ? { ...s, alertPermission } : s))
    );
    if (loggedStudent?.enrolmentNo === enrolmentNo) {
      const updated = { ...loggedStudent, alertPermission };
      setLoggedStudent(updated);
      setProfileDraft(updated);
    }
    setAdminMsg({ text: `Alert permission updated to ${alertPermission}.` });
  };

  return (
    <div className="page">
      {/* ── Ambient Atmospheric Orbs & 3D Polygons ── */}
      <div className="ambient-orbs" aria-hidden="true">
        <div className="orb orb-1" />
        <div className="orb orb-2" />
        <div className="orb orb-3" />
        <FloatingPolygonsBackground />
      </div>
      <div
        className="scroll-progress-bar"
        style={{ transform: `scaleX(${scrollProgress})` }}
        aria-hidden="true"
      />

      {/* ── Frosted Glass Sticky Navbar ── */}
      <header className="site-header">
        <div className="container header-inner">
          <a
            href="/"
            className="brand"
            onClick={(e) => {
              e.preventDefault();
              navigate("overview");
            }}
          >
            <span className="brand-mark">
              <img src={logoSvg} alt="AI Library Logo" className="brand-logo-img" />
            </span>
            <span>
              AI <span className="brand-accent">Library</span>
            </span>
          </a>

          <div className="portal-switcher" role="tablist" aria-label="Portal views">
            <button
              type="button"
              role="tab"
              aria-selected={view === "overview"}
              className={view === "overview" ? "active" : ""}
              onClick={() => navigate("overview")}
            >
              Overview
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={view === "student"}
              className={view === "student" ? "active" : ""}
              onClick={() => navigate("student")}
            >
              <GraduationCap size={14} />
              <span>{authRole === "student" ? "Student Portal" : "Student Login"}</span>
            </button>
            {authRole === "admin" && (
              <button
                type="button"
                role="tab"
                aria-selected={view === "admin"}
                className={view === "admin" ? "active" : ""}
                onClick={() => navigate("admin")}
              >
                <ShieldCheck size={14} />
                <span>Admin Portal</span>
              </button>
            )}
          </div>

          {authRole ? (
            <button type="button" className="admin-mini-btn tap-feedback" onClick={handleLogout}>
              <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                <LogOut size={14} />
                Sign Out
              </span>
            </button>
          ) : (
            <InteractiveHoverButton type="button" onClick={() => navigate("student")}>
              Get Started
            </InteractiveHoverButton>
          )}
        </div>
      </header>

      <main id="top" style={{ flex: 1 }}>
        {/* ══════════════════════ SHELL A: PUBLIC OVERVIEW ══════════════════════ */}
        {view === "overview" && (
          <>
            <section className="hero" id="shelf">
              <div className="container">
                <div className="hero-top">
                  <h1 className="hero-title">
                    Smart <span style={{ color: "#e63946" }}>QR</span> Library,{" "}
                    <span className="text-shimmer-cobalt" style={{ fontStyle: "italic" }}>
                      Reimagined
                    </span>
                    .
                  </h1>

                  <div className="tegaki-callout" aria-label="Scan. Borrow. Discover.">
                    <TegakiRenderer
                      font={caveat}
                      style={{ fontSize: "32px", color: "#e63946" }}
                    >
                      Scan. Borrow. Discover.
                    </TegakiRenderer>
                  </div>

                  <div className="hero-actions">
                    <ShimmerButton type="button" onClick={() => navigate("student")}>
                      <Rocket size={16} />
                      <span>Get Started</span>
                    </ShimmerButton>
                    <InteractiveHoverButton
                      type="button"
                      onClick={() => navigate("overview", "editions")}
                    >
                      Live Catalogue
                    </InteractiveHoverButton>
                  </div>
                </div>

                <div className="shelf-stage">
                  <ShelfPlanter side="left" />
                  <BookshelfCoverFlip
                    key={books.length}
                    books={books}
                    size={680}
                    imageFit="full"
                    spineWidth={books.length > 8 ? 11.5 : 14}
                    monogram="Q"
                    advanced={{
                      autoPlay: true,
                      gap: books.length > 8 ? 2.2 : 3,
                      floorColor: "#192433",
                      floorOpacity: 16,
                      shadowOpacity: 28,
                      rowOffset: -6,
                    }}
                    style={{
                      width: "100%",
                      height: "100%",
                      minWidth: 0,
                      minHeight: 0,
                    }}
                  />
                  <ShelfPlanter side="right" />
                </div>

                <div className="metrics-strip tabular-nums">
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
                    <div className="metric-label">Available on campus racks</div>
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

            {/* ── Public Smart Catalogue ── */}
            <section className="section" id="editions">
              <div className="container">
                <div className="section-head">
                  <div>
                    <div className="section-kicker">AI Catalogue</div>
                    <h2 className="section-title">Live Rack Availability</h2>
                  </div>
                  <p className="section-desc">Search by title, subject, or QR tag.</p>
                </div>

                <div className="search-bar">
                  <div className="search-input-wrap">
                    <Search size={16} color="var(--dusk-300)" />
                    <input
                      type="text"
                      placeholder="Search books, authors, or LIB-QR code..."
                      aria-label="Smart book search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                    />
                  </div>
                  {searchQuery && (
                    <InteractiveHoverButton type="button" onClick={() => setSearchQuery("")}>
                      Clear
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
                        <div className="edition-footer" style={{ marginTop: "auto" }}>
                          <span>
                            {book.shelf} · {book.demandScore}% demand
                          </span>
                          <button
                            type="button"
                            className="edition-btn kinetic-underline"
                            onClick={() => setSelectedBook(book)}
                          >
                            Inspect →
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
                    <div className="section-kicker">System Architecture</div>
                    <h2 className="section-title">Five-Layer Signal Flow</h2>
                  </div>
                  <p className="section-desc">
                    QR Scanner → Logic → AI &amp; Scheduler → Database → Gmail &amp; SMS.
                  </p>
                </div>

                <ArchitectureFlow layers={ARCHITECTURE_LAYERS} />
              </div>
            </section>

            {/* ── Team Credits (Public Safe View) ── */}
            <section className="section" id="team">
              <div className="container">
                <div className="section-head">
                  <div>
                    <div className="section-kicker">
                      Yashwantrao Chavan Polytechnic, Ichalkaranji
                    </div>
                    <h2 className="section-title">CSE Final Year Project Team</h2>
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
                    <AvatarCircles
                      avatars={PROJECT_TEAM.map((m) => ({ imageUrl: m.avatarUrl, name: m.name }))}
                      extraCount={FACULTY_MENTORS.length}
                    />
                    <span style={{ fontSize: "0.84rem", color: "var(--dusk-300)" }}>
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
                        <div style={{ fontSize: "0.8rem", color: "var(--dusk-300)" }}>
                          {mentor.role}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </section>

            {/* ── Bottom Get Started Launch Section ── */}
            <section className="launch-section" id="get-started">
              <div className="container">
                <div className="launch-card">
                  <BorderBeam />
                  <div className="launch-copy">
                    <div className="section-kicker">Launch Campus Library</div>
                    <h2 className="launch-title">
                      Ready to explore with instant{" "}
                      <span className="text-shimmer-cobalt" style={{ fontStyle: "italic" }}>
                        QR Access
                      </span>
                      ?
                    </h2>
                    <p className="launch-desc">
                      Sign in with your student ID to enter Study Mode, borrow books, and receive
                      automated reminders.
                    </p>
                  </div>

                  <div className="launch-actions">
                    <ShimmerButton type="button" onClick={() => navigate("student")}>
                      <span>Get Started</span>
                      <ArrowRight size={16} />
                    </ShimmerButton>
                    <InteractiveHoverButton
                      type="button"
                      onClick={() => navigate("overview", "shelf")}
                    >
                      Back to Shelf
                    </InteractiveHoverButton>
                  </div>
                </div>
              </div>
            </section>
          </>
        )}

        {/* ══════════════════════ SHELL B / D: STUDENT PORTAL ══════════════════════ */}
        {view === "student" && (
          <>
            {authRole !== "student" || !loggedStudent ? (
              <section className="brilliant-auth-stage">
                <div className="brilliant-bg-wordmark" aria-hidden="true">
                  reading
                </div>
                <div className="brilliant-auth-card">
                  <div className="brilliant-brand-badge">
                    <img src={logoSvg} alt="AI Library" />
                  </div>
                  <h2 className="brilliant-auth-title">Sign in</h2>
                  <p className="brilliant-auth-sub">Student QR Library Portal</p>

                  <form onSubmit={handleStudentLogin}>
                    <div className="brilliant-input-group">
                      <input
                        id="stu-id"
                        aria-label="Enrolment No or Roll No"
                        className="brilliant-input"
                        placeholder="Enrolment or Roll No (e.g. 24)"
                        value={stuIdentifier}
                        onChange={(e) => setStuIdentifier(e.target.value)}
                        required
                      />
                      <div className="password-wrap">
                        <input
                          id="stu-pass"
                          aria-label="Passcode"
                          type={showStuPass ? "text" : "password"}
                          className="brilliant-input"
                          placeholder="Passcode (last 4 digits)"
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

                    <button type="submit" className="brilliant-submit-btn">
                      <span>Sign in</span>
                    </button>

                    {stuLoginError && (
                      <div className="subscribe-status error">{stuLoginError}</div>
                    )}
                  </form>

                  <div className="brilliant-links-row">
                    <button
                      type="button"
                      className="brilliant-link-btn"
                      onClick={() => navigate("overview")}
                    >
                      Back to shelf
                    </button>
                    <span>
                      Demo ID?{" "}
                      <button
                        type="button"
                        className="brilliant-link-btn"
                        onClick={() => {
                          setStuIdentifier("24");
                          setStuPasscode("0137");
                        }}
                      >
                        Fill Roll 24
                      </button>
                    </span>
                  </div>

                  <div className="brilliant-footer-note">
                    YCP Smart QR Library · CSE (2026–27) Student Card &amp; Alert Access
                  </div>
                </div>
              </section>
            ) : (
              <div className="kept-dashboard-backdrop">
                <div className="kept-shell">
                  <aside className="admin-sidebar" aria-label="Student sidebar">
                    <div className="kept-brand-row">
                      <div className="kept-brand-left">
                        <span className="kept-brand-mark">
                          <QrCode size={15} />
                        </span>
                        <span className="kept-brand-name">AI Library</span>
                      </div>
                      <span className="kept-sidebar-badge">Student</span>
                    </div>

                    <div className="kept-sidebar-search">
                      <Search size={14} />
                      <input
                        type="search"
                        placeholder="Search catalog..."
                        value={dashboardSearch}
                        onChange={(e) => {
                          setDashboardSearch(e.target.value);
                          if (e.target.value.trim() && studentTab !== "recommendations") {
                            setStudentTab("recommendations");
                          }
                        }}
                      />
                    </div>

                    <button
                      type="button"
                      className="kept-primary-black-btn"
                      onClick={() => setStudentTab("counter")}
                    >
                      <Plus size={15} />
                      <span>Scan Book QR</span>
                    </button>

                    <button
                      type="button"
                      className={`admin-nav-btn ${studentTab === "counter" ? "active" : ""}`}
                      onClick={() => setStudentTab("counter")}
                    >
                      <span className="kept-nav-left">
                        <QrCode size={16} />
                        <span>Overview &amp; QR</span>
                      </span>
                      <span className="kept-nav-pill">{scanLogs.length}</span>
                    </button>

                    <button
                      type="button"
                      className={`admin-nav-btn ${studentTab === "recommendations" ? "active" : ""}`}
                      onClick={() => setStudentTab("recommendations")}
                    >
                      <span className="kept-nav-left">
                        <Sparkles size={16} />
                        <span>AI Book Picks</span>
                      </span>
                      <span className="kept-nav-pill blue">AI</span>
                    </button>

                    <div className="kept-sidebar-divider" />

                    <button
                      type="button"
                      className={`admin-nav-btn ${studentTab === "profile" ? "active" : ""}`}
                      onClick={() => setStudentTab("profile")}
                    >
                      <span className="kept-nav-left">
                        <User size={16} />
                        <span>My Profile &amp; PFP</span>
                      </span>
                    </button>

                    <button
                      type="button"
                      className={`admin-nav-btn ${studentTab === "alerts" ? "active" : ""}`}
                      onClick={() => setStudentTab("alerts")}
                    >
                      <span className="kept-nav-left">
                        <Bell size={16} />
                        <span>Due-Date Alerts</span>
                      </span>
                      <span className="kept-nav-pill">{settings.leadDays}d</span>
                    </button>

                    <div style={{ marginTop: "auto", paddingTop: 14 }}>
                      <div className="sidebar-student-card" style={{ marginBottom: 0, background: "#ffffff", border: "1px solid #eceef2" }}>
                        <img
                          src={(profileDraft || loggedStudent).avatarUrl}
                          alt={loggedStudent.name}
                          className="sidebar-pfp"
                        />
                        <div style={{ minWidth: 0 }}>
                          <div
                            style={{
                              fontWeight: 600,
                              fontSize: "0.82rem",
                              color: "#111315",
                              whiteSpace: "nowrap",
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                            }}
                          >
                            {(profileDraft || loggedStudent).name}
                          </div>
                          <div className="font-mono" style={{ fontSize: "0.68rem", color: "#6b7280" }}>
                            Roll {loggedStudent.rollNo} · {loggedStudent.enrolmentNo}
                          </div>
                        </div>
                      </div>
                    </div>
                  </aside>

                  <div className="kept-main">
                    <div className="kept-header-bar">
                      <div className="kept-breadcrumb">
                        <span>AI Library</span>
                        <span>&gt;</span>
                        <strong>
                          {studentTab === "counter" && "Overview"}
                          {studentTab === "profile" && "Student Profile & PFP"}
                          {studentTab === "recommendations" && "AI Book Discovery"}
                          {studentTab === "alerts" && "Gmail & SMS Alerts"}
                        </strong>
                      </div>
                      <div className="kept-header-right">
                        <span className="kept-date-pill">
                          <QrCode size={13} />
                          {loggedStudent.qrId}
                        </span>
                      </div>
                    </div>

                    <div className="kept-content">
                      <div className="kept-welcome-row">
                        <div>
                          <h1 className="kept-welcome-title">
                            Welcome back, {(profileDraft || loggedStudent).name.split(" ")[0]}
                          </h1>
                          <p className="kept-welcome-sub">
                            {(profileDraft || loggedStudent).semester || "Semester 6"} · Due alerts dispatched{" "}
                            {settings.leadDays} days before deadline via Gmail &amp; SMS.
                          </p>
                        </div>
                        <div className="kept-welcome-actions">
                          <span className="kept-date-pill">
                            <Calendar size={14} />
                            Academic 2026–27
                          </span>
                          <button
                            type="button"
                            className="kept-primary-black-btn inline"
                            onClick={() => setStudentTab("recommendations")}
                          >
                            <Sparkles size={14} />
                            <span>Browse {availableCount} Available</span>
                          </button>
                        </div>
                      </div>

                      <div className="kept-kpi-grid-3 tabular-nums">
                        <div className="kept-card">
                          <div className="kept-kpi-top">
                            <span className="kept-kpi-label">Books Available</span>
                            <span className="kept-icon-badge blue">
                              <BookOpen size={15} />
                            </span>
                          </div>
                          <div className="kept-kpi-value">
                            {availableCount}
                            <span className="kept-num-muted">/{books.length}</span>
                          </div>
                          <div className="kept-trend-row">
                            <span className="kept-trend-pill green">
                              +{Math.round((availableCount / Math.max(1, books.length)) * 100)}%
                            </span>
                            <span>ready for QR issue</span>
                          </div>
                        </div>

                        <div className="kept-card">
                          <div className="kept-kpi-top">
                            <span className="kept-kpi-label">Reading Streak</span>
                            <span className="kept-icon-badge green">
                              <Sparkles size={15} />
                            </span>
                          </div>
                          <div className="kept-kpi-value">
                            {profileDraft?.streakDays ?? 14}
                            <span className="kept-num-muted"> days</span>
                          </div>
                          <div className="kept-trend-row">
                            <span className="kept-trend-pill green">
                              +{profileDraft?.points ?? 420} pts
                            </span>
                            <span>Study Mode verified</span>
                          </div>
                        </div>

                        <div className="kept-card">
                          <div className="kept-kpi-top">
                            <span className="kept-kpi-label">Library Score &amp; Fines</span>
                            <span className="kept-icon-badge amber">
                              <Bell size={15} />
                            </span>
                          </div>
                          <div className="kept-kpi-value">
                            ₹{scanLogs.reduce((s, l) => s + l.penalty, 0)}
                            <span className="kept-num-muted">.00</span>
                          </div>
                          <div className="kept-trend-row">
                            <span className="kept-trend-pill blue">
                              {profileDraft?.readinessScore ?? 88}% ready
                            </span>
                            <span>₹10/day late fee rule</span>
                          </div>
                        </div>
                      </div>

                      {studentTab === "counter" && (
                        <>
                          <div className="kept-bento-row">
                            <KeptActivityChart
                              title="Reading & Issue Activity"
                              subtitle="Books issued vs Study Mode check-ins"
                              headlineValue={`${books.length - availableCount + scanLogs.length}`}
                              headlineSuffix=" sessions"
                              primaryLegend="Study Mode"
                              secondaryLegend="Book Issues"
                              activeCountPrimary={18 + scanLogs.length}
                              activeCountSecondary={books.length - availableCount + 4}
                            />
                            <KeptTickMeter
                              title="Academic Term Goal"
                              subtitle={`Sem 6 · Alerts ${settings.leadDays}d prior`}
                              percentLabel={`${profileDraft?.readinessScore ?? 88}%`}
                              percentValue={profileDraft?.readinessScore ?? 88}
                              leftNote={`${scanLogs.length} scans this session`}
                              rightNote="0 overdue blocks"
                              calloutAvatar={(profileDraft || loggedStudent).avatarUrl}
                              calloutTitle="2-Day Auto Reminder Active"
                              calloutBody={`Notifications go to ${loggedStudent.email} & ${loggedStudent.phone} automatically.`}
                            />
                          </div>

                          <div className="scanner-grid">
                      <MagicCard className="scanner-panel">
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
                            <div
                              className={`subscribe-status ${scanFeedback.isError ? "error" : ""}`}
                            >
                              {scanFeedback.text}
                            </div>
                          )}
                        </form>
                      </MagicCard>

                      <MagicCard className="scanner-panel">
                        <div className="field-label">My Library Activity &amp; Due Status</div>
                        <div className="scan-log-list">
                          {scanLogs.length === 0 ? (
                            <div className="scan-log-item" style={{ color: "var(--dusk-300)" }}>
                              No scans recorded yet in this session.
                            </div>
                          ) : (
                            scanLogs.map((log) => (
                              <div className="scan-log-item" key={log.id}>
                                <div className="scan-log-top">
                                  <span>{log.mode}</span>
                                  <span className="scan-log-mode">₹{log.penalty} fine</span>
                                </div>
                                <div style={{ color: "var(--dusk-300)" }}>{log.detail}</div>
                              </div>
                            ))
                          )}
                        </div>
                      </MagicCard>
                    </div>
                        </>
                  )}

                  {studentTab === "profile" && profileDraft && (
                    <form onSubmit={handleSaveProfile}>
                      {/* 1. Profile Picture (PFP) & Identity Hero Banner */}
                      <div className="pfp-hero-card">
                        <div className="pfp-identity-left">
                          <div className="pfp-avatar-wrap">
                            <img
                              src={profileDraft.avatarUrl}
                              alt={profileDraft.name}
                              className="pfp-avatar-84"
                            />
                            <span className="pfp-verified-badge" title="Verified Student ID">
                              <Check size={14} strokeWidth={3} />
                            </span>
                          </div>

                          <div>
                            <h2 className="section-title" style={{ fontSize: "1.65rem" }}>
                              {profileDraft.name}
                            </h2>
                            <div
                              className="font-mono"
                              style={{ fontSize: "0.8rem", color: "var(--dusk-300)", marginTop: 2 }}
                            >
                              PRN: {profileDraft.enrolmentNo} · {profileDraft.email}
                            </div>
                            <div style={{ fontSize: "0.84rem", color: "var(--dusk-400)", marginTop: 2 }}>
                              {profileDraft.college || "YCP College of Engineering, Ichalkaranji"} ·{" "}
                              {profileDraft.studyModePref || "Morning Quiet Zone"}
                            </div>

                            <div className="pfp-upload-row">
                              <label className="pfp-upload-label">
                                <Camera size={13} />
                                <span>Upload PFP</span>
                                <input
                                  type="file"
                                  accept="image/*"
                                  style={{ display: "none" }}
                                  onChange={handlePfpFileChange}
                                />
                              </label>
                              {PROJECT_TEAM.map((preset) => (
                                <button
                                  key={preset.enrolmentNo}
                                  type="button"
                                  className="pfp-preset-btn"
                                  title={`Use ${preset.initials} avatar`}
                                  onClick={() =>
                                    setProfileDraft((d) =>
                                      d ? { ...d, avatarUrl: preset.avatarUrl } : d
                                    )
                                  }
                                >
                                  <img
                                    src={preset.avatarUrl}
                                    alt={preset.initials}
                                    style={{ width: "100%", height: "100%", display: "block" }}
                                  />
                                </button>
                              ))}
                            </div>
                          </div>
                        </div>

                        <div className="pfp-hero-stats tabular-nums">
                          <div className="pfp-stat-pill">
                            <div className="field-label" style={{ marginBottom: 2 }}>
                              Library Score
                            </div>
                            <strong style={{ fontSize: "1.25rem", color: "#3b82f6" }}>
                              {profileDraft.readinessScore ?? 88}%
                            </strong>
                          </div>
                          <div className="pfp-stat-pill">
                            <div className="field-label" style={{ marginBottom: 2 }}>
                              Account Status
                            </div>
                            <strong style={{ fontSize: "1.05rem", color: "#2d6a4f" }}>
                              {profileDraft.status || "Active"}
                            </strong>
                          </div>
                          <div className="pfp-stat-pill">
                            <div className="field-label" style={{ marginBottom: 2 }}>
                              Reading Streak
                            </div>
                            <strong style={{ fontSize: "1.05rem", color: "var(--dusk-700)" }}>
                              {profileDraft.streakDays ?? 14} days · {profileDraft.points ?? 420} pts
                            </strong>
                          </div>
                        </div>
                      </div>

                      {profileMsg && (
                        <div
                          className={`subscribe-status ${profileMsg.isError ? "error" : ""}`}
                          style={{ marginBottom: 16, marginTop: 0 }}
                        >
                          {profileMsg.text}
                        </div>
                      )}

                      <div className="profile-sections-grid">
                        {/* 2. Academic Standing & University Records */}
                        <div className="profile-card">
                          <h3 className="profile-card-title">
                            <GraduationCap size={18} color="#3b82f6" />
                            Academic Standing &amp; University Records
                          </h3>

                          <div className="field-grid">
                            <div>
                              <label className="field-label" htmlFor="prof-name">
                                Full Legal Name
                              </label>
                              <input
                                id="prof-name"
                                className="text-box"
                                value={profileDraft.name}
                                onChange={(e) =>
                                  setProfileDraft((d) => (d ? { ...d, name: e.target.value } : d))
                                }
                              />
                            </div>
                            <div>
                              <label className="field-label" htmlFor="prof-age">
                                Age (Years)
                              </label>
                              <input
                                id="prof-age"
                                type="number"
                                min={16}
                                max={40}
                                className="text-box"
                                value={profileDraft.age ?? 20}
                                onChange={(e) =>
                                  setProfileDraft((d) =>
                                    d ? { ...d, age: Number(e.target.value) || 20 } : d
                                  )
                                }
                              />
                            </div>
                          </div>

                          <div className="field-grid">
                            <div>
                              <label className="field-label" htmlFor="prof-prn">
                                University PRN / Enrolment
                              </label>
                              <input
                                id="prof-prn"
                                className="text-box"
                                value={profileDraft.enrolmentNo}
                                readOnly
                              />
                            </div>
                            <div>
                              <label className="field-label" htmlFor="prof-cgpa">
                                Cumulative CGPA
                              </label>
                              <input
                                id="prof-cgpa"
                                className="text-box"
                                value={profileDraft.cgpa ?? "8.85"}
                                onChange={(e) =>
                                  setProfileDraft((d) => (d ? { ...d, cgpa: e.target.value } : d))
                                }
                              />
                            </div>
                          </div>

                          <div className="field-grid">
                            <div>
                              <label className="field-label" htmlFor="prof-year">
                                Academic Year
                              </label>
                              <select
                                id="prof-year"
                                className="select-box"
                                value={profileDraft.year ?? "Third Year"}
                                onChange={(e) =>
                                  setProfileDraft((d) => (d ? { ...d, year: e.target.value } : d))
                                }
                              >
                                <option value="First Year">First Year</option>
                                <option value="Second Year">Second Year</option>
                                <option value="Third Year">Third Year</option>
                                <option value="Final Year">Final Year</option>
                              </select>
                            </div>
                            <div>
                              <label className="field-label" htmlFor="prof-sem">
                                Current Semester
                              </label>
                              <select
                                id="prof-sem"
                                className="select-box"
                                value={profileDraft.semester ?? "Semester 6"}
                                onChange={(e) =>
                                  setProfileDraft((d) =>
                                    d ? { ...d, semester: e.target.value } : d
                                  )
                                }
                              >
                                {[
                                  "Semester 1",
                                  "Semester 2",
                                  "Semester 3",
                                  "Semester 4",
                                  "Semester 5",
                                  "Semester 6",
                                  "Semester 7",
                                  "Semester 8",
                                ].map((sem) => (
                                  <option key={sem} value={sem}>
                                    {sem}
                                  </option>
                                ))}
                              </select>
                            </div>
                          </div>

                          <div className="field-grid" style={{ marginBottom: 0 }}>
                            <div>
                              <label className="field-label" htmlFor="prof-dept">
                                Department / Discipline
                              </label>
                              <select
                                id="prof-dept"
                                className="select-box"
                                value={profileDraft.department}
                                onChange={(e) =>
                                  setProfileDraft((d) =>
                                    d ? { ...d, department: e.target.value } : d
                                  )
                                }
                              >
                                <option value="Computer Science & Engineering">
                                  Computer Science &amp; Engineering
                                </option>
                                <option value="Information Technology">Information Technology</option>
                                <option value="Electronics & Telecommunication">
                                  Electronics &amp; Telecommunication
                                </option>
                                <option value="Artificial Intelligence & Data Science">
                                  Artificial Intelligence &amp; Data Science
                                </option>
                                <option value="Mechanical Engineering">Mechanical Engineering</option>
                              </select>
                            </div>
                            <div>
                              <label className="field-label" htmlFor="prof-batch">
                                Graduation Batch
                              </label>
                              <input
                                id="prof-batch"
                                className="text-box"
                                value={profileDraft.graduationYear ?? "2027"}
                                onChange={(e) =>
                                  setProfileDraft((d) =>
                                    d ? { ...d, graduationYear: e.target.value } : d
                                  )
                                }
                              />
                            </div>
                          </div>
                        </div>

                        {/* 3. Contact Channels, Study Preferences & College */}
                        <div className="profile-card">
                          <h3 className="profile-card-title">
                            <Mail size={18} color="#3b82f6" />
                            Contact Channels &amp; Library Preferences
                          </h3>

                          <div className="auth-field">
                            <label className="field-label" htmlFor="prof-college">
                              College / Institution Name
                            </label>
                            <input
                              id="prof-college"
                              className="text-box"
                              value={
                                profileDraft.college ?? "YCP College of Engineering, Ichalkaranji"
                              }
                              onChange={(e) =>
                                setProfileDraft((d) => (d ? { ...d, college: e.target.value } : d))
                              }
                            />
                          </div>

                          <div className="field-grid">
                            <div>
                              <label className="field-label" htmlFor="prof-phone">
                                Primary Contact Number
                              </label>
                              <input
                                id="prof-phone"
                                className="text-box"
                                value={profileDraft.phone ?? ""}
                                onChange={(e) =>
                                  setProfileDraft((d) => (d ? { ...d, phone: e.target.value } : d))
                                }
                              />
                            </div>
                            <div>
                              <label className="field-label" htmlFor="prof-email">
                                Official University Email
                              </label>
                              <input
                                id="prof-email"
                                type="email"
                                className="text-box"
                                value={profileDraft.email ?? ""}
                                onChange={(e) =>
                                  setProfileDraft((d) => (d ? { ...d, email: e.target.value } : d))
                                }
                              />
                            </div>
                          </div>

                          <div className="field-grid">
                            <div>
                              <label className="field-label" htmlFor="prof-linkedin">
                                LinkedIn Profile URL
                              </label>
                              <input
                                id="prof-linkedin"
                                className="text-box"
                                value={profileDraft.linkedin ?? ""}
                                onChange={(e) =>
                                  setProfileDraft((d) =>
                                    d ? { ...d, linkedin: e.target.value } : d
                                  )
                                }
                              />
                            </div>
                            <div>
                              <label className="field-label" htmlFor="prof-github">
                                GitHub / Portfolio URL
                              </label>
                              <input
                                id="prof-github"
                                className="text-box"
                                value={profileDraft.github ?? ""}
                                onChange={(e) =>
                                  setProfileDraft((d) => (d ? { ...d, github: e.target.value } : d))
                                }
                              />
                            </div>
                          </div>

                          <div className="field-grid" style={{ marginBottom: 0 }}>
                            <div>
                              <label className="field-label" htmlFor="prof-subjects">
                                Preferred Technical Subjects
                              </label>
                              <input
                                id="prof-subjects"
                                className="text-box"
                                value={profileDraft.preferredSubjects ?? ""}
                                onChange={(e) =>
                                  setProfileDraft((d) =>
                                    d ? { ...d, preferredSubjects: e.target.value } : d
                                  )
                                }
                              />
                            </div>
                            <div>
                              <label className="field-label" htmlFor="prof-study-pref">
                                Study Mode Preference
                              </label>
                              <select
                                id="prof-study-pref"
                                className="select-box"
                                value={profileDraft.studyModePref ?? "Morning Quiet Zone"}
                                onChange={(e) =>
                                  setProfileDraft((d) =>
                                    d ? { ...d, studyModePref: e.target.value } : d
                                  )
                                }
                              >
                                <option value="Morning Quiet Zone">Morning Quiet Zone</option>
                                <option value="Afternoon Group Study">Afternoon Group Study</option>
                                <option value="Evening Research">Evening Research</option>
                              </select>
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* 4. Verified Competency Badges & Save/Download Actions */}
                      <div className="profile-card" style={{ marginBottom: 18 }}>
                        <h3 className="profile-card-title">
                          <Award size={18} color="#2d6a4f" />
                          Verified Library Badges &amp; Dossier
                        </h3>
                        <div className="badge-chip-row" style={{ marginBottom: 18 }}>
                          {(
                            profileDraft.badges || [
                              { title: "Consistent Reader", level: "Mastery Level" },
                              { title: "Zero-Fine Streak", level: "Gold Level" },
                              { title: "QR Counter Pro", level: "Verified" },
                            ]
                          ).map((badge) => (
                            <span className="badge-chip" key={badge.title}>
                              <CheckCircle2 size={15} color="#10b981" />
                              <span>{badge.title}</span>
                              <span className="badge-chip-level">{badge.level}</span>
                            </span>
                          ))}
                        </div>

                        <div style={{ display: "flex", flexWrap: "wrap", gap: 12 }}>
                          <ShimmerButton type="submit" disabled={savingProfile}>
                            <Save size={15} />
                            <span>
                              {savingProfile ? "Saving Profile..." : "Save Profile & PFP"}
                            </span>
                          </ShimmerButton>
                          <InteractiveHoverButton type="button" onClick={handleDownloadDossier}>
                            <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                              <Download size={14} /> Download Dossier
                            </span>
                          </InteractiveHoverButton>
                        </div>
                      </div>
                    </form>
                  )}

                  {studentTab === "recommendations" && (
                    <div className="book-pick-grid">
                      {books
                        .filter((b) => {
                          const q = dashboardSearch.trim().toLowerCase();
                          if (!q) return true;
                          return (
                            b.title.toLowerCase().includes(q) ||
                            b.qrCode.toLowerCase().includes(q) ||
                            b.category.toLowerCase().includes(q) ||
                            b.author.toLowerCase().includes(q)
                          );
                        })
                        .slice()
                        .sort((a, b) => b.demandScore - a.demandScore)
                        .slice(0, 8)
                        .map((book) => (
                          <div key={book.id} className="book-pick-card">
                            <div
                              className="book-pick-cover"
                              style={{ backgroundColor: book.coverColor || book.spineColor }}
                            >
                              <img src={book.cover.src} alt={book.cover.alt || book.title} />
                              <div className="book-pick-cover-scrim" />
                              <span className="book-pick-qr-tag">{book.qrCode}</span>
                            </div>

                            <div className="book-pick-body">
                              <div className="book-pick-top">
                                <span className="book-pick-cat">{book.category}</span>
                                <span
                                  className={`status-badge ${
                                    book.status === "Available" ? "available" : "issued"
                                  }`}
                                >
                                  {book.status}
                                </span>
                              </div>
                              <h3 className="book-pick-title">{book.title}</h3>
                              <div className="book-pick-author">by {book.author}</div>
                              <p className="book-pick-summary">{book.summary}</p>
                              <div className="book-pick-match-row tabular-nums">
                                <span>AI Match {book.demandScore}%</span>
                                <div className="book-pick-bar">
                                  <span style={{ width: `${book.demandScore}%` }} />
                                </div>
                              </div>
                              <div className="book-pick-foot">
                                <span>Shelf: {book.shelf}</span>
                                <button
                                  type="button"
                                  className="kept-primary-black-btn inline"
                                  style={{ height: 30, fontSize: "0.76rem", padding: "0 12px" }}
                                  onClick={() => {
                                    setBookQr(book.qrCode);
                                    setScanMode("issue");
                                    setStudentTab("counter");
                                  }}
                                >
                                  Issue via QR
                                </button>
                              </div>
                            </div>
                          </div>
                        ))}
                    </div>
                  )}

                  {studentTab === "alerts" && profileDraft && (
                    <form onSubmit={handleStudentAlertRequest}>
                      <div
                        className="kept-card"
                        style={{
                          marginBottom: 16,
                          display: "flex",
                          flexWrap: "wrap",
                          alignItems: "center",
                          justifyContent: "space-between",
                          gap: 12,
                        }}
                      >
                        <div>
                          <div style={{ fontWeight: 700, color: "#111315", fontSize: "0.96rem" }}>
                            Admin Alert Permission Status
                          </div>
                          <div style={{ fontSize: "0.82rem", color: "#6b7280", marginTop: 2 }}>
                            {profileDraft.alertPermission === "Pending"
                              ? "Your updated Gmail & SMS contact details are awaiting Admin verification before alerts dispatch."
                              : profileDraft.alertPermission === "Revoked"
                                ? "Alerts are paused by Admin. Update and request re-verification below."
                                : `Admin verified! Automatic ${settings.leadDays}-day due reminders are enabled.`}
                          </div>
                        </div>
                        <span
                          className={`alert-verify-pill ${
                            profileDraft.alertPermission === "Pending"
                              ? "pending"
                              : profileDraft.alertPermission === "Revoked"
                                ? "revoked"
                                : "verified"
                          }`}
                        >
                          <ShieldCheck size={14} />
                          {profileDraft.alertPermission || "Verified"}
                        </span>
                      </div>

                      <div className="settings-grid">
                        <div className="settings-card">
                          <div className="settings-card-head">
                            <span className="settings-card-title">
                              <Mail size={18} color="#0070f3" />
                              Gmail Due Reminders
                            </span>
                            <span
                              className={`status-badge ${
                                settings.gmail.enabled &&
                                profileDraft.alertPermission !== "Revoked" &&
                                profileDraft.alertPermission !== "Pending"
                                  ? "available"
                                  : "issued"
                              }`}
                            >
                              {profileDraft.alertPermission === "Pending"
                                ? "Pending Verify"
                                : profileDraft.alertPermission === "Revoked"
                                  ? "Permission Revoked"
                                  : settings.gmail.enabled
                                    ? "Permitted & Active"
                                    : "Paused by Admin"}
                            </span>
                          </div>
                          <div className="auth-field" style={{ marginTop: 10 }}>
                            <label className="field-label" htmlFor="stu-alert-email">
                              Student Notification Gmail / Email
                            </label>
                            <input
                              id="stu-alert-email"
                              type="email"
                              className="text-box"
                              placeholder="your.name@gmail.com"
                              value={profileDraft.email ?? ""}
                              onChange={(e) =>
                                setProfileDraft((d) => (d ? { ...d, email: e.target.value } : d))
                              }
                              required
                            />
                          </div>
                          <p className="edition-summary">
                            Automatic Gmail alerts are dispatched{" "}
                            <strong>{settings.leadDays} days</strong> before any issued book&apos;s
                            return deadline once verified by Admin.
                          </p>
                        </div>

                        <div className="settings-card">
                          <div className="settings-card-head">
                            <span className="settings-card-title">
                              <MessageSquare size={18} color="#10b981" />
                              SMS Due Reminders
                            </span>
                            <span
                              className={`status-badge ${
                                settings.sms.enabled &&
                                profileDraft.alertPermission !== "Revoked" &&
                                profileDraft.alertPermission !== "Pending"
                                  ? "available"
                                  : "issued"
                              }`}
                            >
                              {profileDraft.alertPermission === "Pending"
                                ? "Pending Verify"
                                : profileDraft.alertPermission === "Revoked"
                                  ? "Permission Revoked"
                                  : settings.sms.enabled
                                    ? "Permitted & Active"
                                    : "Paused by Admin"}
                            </span>
                          </div>
                          <div className="auth-field" style={{ marginTop: 10 }}>
                            <label className="field-label" htmlFor="stu-alert-phone">
                              Student SMS Mobile Number
                            </label>
                            <input
                              id="stu-alert-phone"
                              type="tel"
                              className="text-box"
                              placeholder="+91 98230 00137"
                              value={profileDraft.phone ?? ""}
                              onChange={(e) =>
                                setProfileDraft((d) => (d ? { ...d, phone: e.target.value } : d))
                              }
                              required
                            />
                          </div>
                          <p className="edition-summary">
                            SMS reminders warn you before the ₹10/day late-return penalty accrues.
                          </p>
                        </div>
                      </div>

                      {alertRequestMsg && (
                        <div
                          className={`subscribe-status ${alertRequestMsg.isError ? "error" : ""}`}
                          style={{ marginBottom: 14, marginTop: 0 }}
                        >
                          {alertRequestMsg.text}
                        </div>
                      )}

                      <button
                        type="submit"
                        className="kept-primary-black-btn inline"
                        disabled={savingAlertReq}
                      >
                        <Save size={14} />
                        <span>
                          {savingAlertReq
                            ? "Submitting..."
                            : "Save Email / SMS & Request Admin Verification"}
                        </span>
                      </button>
                    </form>
                  )}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </>
        )}

        {/* ══════════════════════ SHELL B / C: ADMIN PORTAL ══════════════════════ */}
        {view === "admin" && (
          <>
            {authRole !== "admin" ? (
              <section className="brilliant-auth-stage">
                <div className="brilliant-bg-wordmark" aria-hidden="true">
                  library
                </div>
                <div className="brilliant-auth-card">
                  <div className="brilliant-brand-badge">
                    <img src={logoSvg} alt="AI Library Admin" />
                  </div>
                  <h2 className="brilliant-auth-title">Admin sign in</h2>
                  <p className="brilliant-auth-sub">Head Librarian Console Access</p>

                  <form onSubmit={handleAdminLogin}>
                    <div className="brilliant-input-group">
                      <input
                        id="adm-user"
                        aria-label="Librarian Username"
                        className="brilliant-input"
                        placeholder="Librarian username"
                        value={adminUsername}
                        onChange={(e) => setAdminUsername(e.target.value)}
                        required
                      />
                      <div className="password-wrap">
                        <input
                          id="adm-pass"
                          aria-label="Password"
                          type={showAdminPass ? "text" : "password"}
                          className="brilliant-input"
                          placeholder="Password"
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

                    <button type="submit" className="brilliant-submit-btn">
                      <span>Sign in</span>
                    </button>

                    {adminLoginError && (
                      <div className="subscribe-status error">{adminLoginError}</div>
                    )}
                  </form>

                  <div className="brilliant-links-row">
                    <button
                      type="button"
                      className="brilliant-link-btn"
                      onClick={() => navigate("overview")}
                    >
                      Back to shelf
                    </button>
                    <span>
                      Student?{" "}
                      <button
                        type="button"
                        className="brilliant-link-btn"
                        onClick={() => navigate("student")}
                      >
                        Student sign in
                      </button>
                    </span>
                  </div>

                  <div className="brilliant-footer-note">
                    Restricted Librarian Console · Book Issue, User Management &amp; Alerts
                  </div>
                </div>
              </section>
            ) : (
              <div className="kept-dashboard-backdrop">
                <div className="kept-shell">
                  <aside className="admin-sidebar" aria-label="Admin sidebar">
                    <div className="kept-brand-row">
                      <div className="kept-brand-left">
                        <span className="kept-brand-mark">
                          <ShieldCheck size={15} />
                        </span>
                        <span className="kept-brand-name">AI Library</span>
                      </div>
                      <span className="kept-sidebar-badge">Admin</span>
                    </div>

                    <div className="kept-sidebar-search">
                      <Search size={14} />
                      <input
                        type="search"
                        placeholder="Search books or users..."
                        value={dashboardSearch}
                        onChange={(e) => setDashboardSearch(e.target.value)}
                      />
                    </div>

                    <button
                      type="button"
                      className="kept-primary-black-btn"
                      onClick={() => setAdminTab("issue")}
                    >
                      <Plus size={15} />
                      <span>New Book Issue</span>
                    </button>

                    <div className="admin-sidebar-label" style={{ paddingTop: 4 }}>
                      Circulation Desk
                    </div>
                    <button
                      type="button"
                      className={`admin-nav-btn ${adminTab === "issue" ? "active" : ""}`}
                      onClick={() => setAdminTab("issue")}
                    >
                      <span className="kept-nav-left">
                        <ArrowLeftRight size={16} />
                        <span>Overview &amp; Issue Desk</span>
                      </span>
                    </button>

                    <button
                      type="button"
                      className={`admin-nav-btn ${adminTab === "books" ? "active" : ""}`}
                      onClick={() => setAdminTab("books")}
                    >
                      <span className="kept-nav-left">
                        <BookOpen size={16} />
                        <span>Book Records</span>
                      </span>
                      <span className="kept-nav-pill">{books.length}</span>
                    </button>

                    <button
                      type="button"
                      className={`admin-nav-btn ${adminTab === "transactions" ? "active" : ""}`}
                      onClick={() => setAdminTab("transactions")}
                    >
                      <span className="kept-nav-left">
                        <Activity size={16} />
                        <span>Transactions &amp; Fines</span>
                      </span>
                      <span className="kept-nav-pill blue">
                        {scanLogs.filter((l) => l.penalty > 0).length || "Live"}
                      </span>
                    </button>

                    <div className="kept-sidebar-divider" />
                    <div className="admin-sidebar-label">Students &amp; Users</div>

                    <button
                      type="button"
                      className={`admin-nav-btn ${adminTab === "students" ? "active" : ""}`}
                      onClick={() => setAdminTab("students")}
                    >
                      <span className="kept-nav-left">
                        <Users size={16} />
                        <span>Students Directory</span>
                      </span>
                      <span className="kept-nav-pill">{students.length}</span>
                    </button>

                    <button
                      type="button"
                      className={`admin-nav-btn ${adminTab === "create-user" ? "active" : ""}`}
                      onClick={() => setAdminTab("create-user")}
                    >
                      <span className="kept-nav-left">
                        <UserPlus size={16} />
                        <span>Add Student / User</span>
                      </span>
                      <span className="kept-nav-pill blue">New</span>
                    </button>

                    <div className="kept-sidebar-divider" />
                    <div className="admin-sidebar-label">Alerts &amp; Config</div>

                    <button
                      type="button"
                      className={`admin-nav-btn ${adminTab === "settings" ? "active" : ""}`}
                      onClick={() => setAdminTab("settings")}
                    >
                      <span className="kept-nav-left">
                        <Settings size={16} />
                        <span>Reminder Settings</span>
                      </span>
                      <span className="kept-nav-pill">
                        {students.filter((s) => s.alertPermission === "Pending").length > 0
                          ? `${students.filter((s) => s.alertPermission === "Pending").length} req`
                          : `${settings.leadDays}d`}
                      </span>
                    </button>
                  </aside>

                  <div className="kept-main">
                    <div className="kept-header-bar">
                      <div className="kept-breadcrumb">
                        <span>YCP Library</span>
                        <span>&gt;</span>
                        <strong>
                          {adminTab === "issue" && "Overview & Issue Desk"}
                          {adminTab === "students" && "Students Directory"}
                          {adminTab === "create-user" && "Add New Student / User"}
                          {adminTab === "books" && "Book QR Inventory"}
                          {adminTab === "transactions" && "Transactions & Fines"}
                          {adminTab === "settings" && "Gmail & SMS Settings"}
                        </strong>
                      </div>
                      <div className="kept-header-right">
                        <span className="kept-date-pill">
                          <ShieldCheck size={13} />
                          Head Librarian
                        </span>
                      </div>
                    </div>

                    <div className="kept-content">
                      <div className="kept-welcome-row">
                        <div>
                          <h1 className="kept-welcome-title">Welcome back, Head Librarian</h1>
                          <p className="kept-welcome-sub">
                            {books.length - availableCount} books currently issued ·{" "}
                            {settings.leadDays}-day automated Gmail &amp; SMS alerts active.
                          </p>
                        </div>
                        <div className="kept-welcome-actions">
                          <span className="kept-date-pill">
                            <Calendar size={14} />
                            Academic 2026–27
                          </span>
                          <button
                            type="button"
                            className="kept-primary-black-btn inline"
                            onClick={() => setAdminTab("create-user")}
                          >
                            <UserPlus size={14} />
                            <span>Add Student / User</span>
                          </button>
                        </div>
                      </div>

                      <div className="kept-kpi-grid-3 tabular-nums">
                        <div className="kept-card">
                          <div className="kept-kpi-top">
                            <span className="kept-kpi-label">Catalog Available</span>
                            <span className="kept-icon-badge blue">
                              <BookOpen size={15} />
                            </span>
                          </div>
                          <div className="kept-kpi-value">
                            {availableCount}
                            <span className="kept-num-muted">/{books.length} vols</span>
                          </div>
                          <div className="kept-trend-row">
                            <span className="kept-trend-pill green">
                              {Math.round((availableCount / Math.max(1, books.length)) * 100)}% in racks
                            </span>
                            <span>{books.length - availableCount} issued out</span>
                          </div>
                        </div>

                        <div className="kept-card">
                          <div className="kept-kpi-top">
                            <span className="kept-kpi-label">Registered Users</span>
                            <span className="kept-icon-badge green">
                              <Users size={15} />
                            </span>
                          </div>
                          <div className="kept-kpi-value">
                            {students.filter((s) => s.status !== "Detained").length}
                            <span className="kept-num-muted"> active</span>
                          </div>
                          <div className="kept-trend-row">
                            <span className="kept-trend-pill green">
                              {students.length} total QR IDs
                            </span>
                            <span>instant portal access</span>
                          </div>
                        </div>

                        <div className="kept-card">
                          <div className="kept-kpi-top">
                            <span className="kept-kpi-label">Pending Late Fines</span>
                            <span className="kept-icon-badge amber">
                              <Activity size={15} />
                            </span>
                          </div>
                          <div className="kept-kpi-value">
                            ₹{totalPendingPenalty}
                            <span className="kept-num-muted">.00</span>
                          </div>
                          <div className="kept-trend-row">
                            <span className="kept-trend-pill amber">₹10/day rate</span>
                            <span>{scanLogs.length} counter logs</span>
                          </div>
                        </div>
                      </div>

                      {adminTab === "issue" && (
                        <div className="kept-bento-row">
                          <KeptActivityChart
                            title="Circulation Flow"
                            subtitle="QR book issues vs in-library Study Mode"
                            headlineValue={`${scanLogs.length + books.length - availableCount}`}
                            headlineSuffix=" events"
                            primaryLegend="Book Issues"
                            secondaryLegend="Study Mode"
                            activeCountPrimary={books.length - availableCount + 12}
                            activeCountSecondary={scanLogs.length + 19}
                          />
                          <KeptTickMeter
                            title="Catalog Shelf Health"
                            subtitle={`${availableCount} of ${books.length} volumes ready on shelf`}
                            percentLabel={`${Math.round((availableCount / Math.max(1, books.length)) * 100)}%`}
                            percentValue={Math.round((availableCount / Math.max(1, books.length)) * 100)}
                            leftNote={`${students.length} active QR members`}
                            rightNote={`₹${totalPendingPenalty} fines due`}
                            calloutAvatar={PROJECT_TEAM[0]?.avatarUrl}
                            calloutTitle={`${settings.leadDays}-Day Alert Queue Active`}
                            calloutBody={`Gmail (${settings.gmail.enabled ? "On" : "Off"}) & SMS (${settings.sms.enabled ? "On" : "Off"}) dispatch automatic return reminders.`}
                          />
                        </div>
                      )}

                  {adminMsg && (
                    <div
                      className={`subscribe-status ${adminMsg.isError ? "error" : ""}`}
                      style={{ marginBottom: 16, marginTop: 0 }}
                    >
                      {adminMsg.text}
                    </div>
                  )}

                  {adminTab === "issue" && (
                    <div className="admin-desk-grid">
                      <div className="admin-create-user-card" style={{ marginBottom: 0 }}>
                        <div className="field-label" style={{ marginBottom: 6 }}>
                          Librarian Desk · Execute Counter Action
                        </div>
                        <p className="feature-desc" style={{ marginBottom: 16 }}>
                          Select any registered user and book QR to record an instant Study Mode
                          session, Issue a copy, or Return a copy with automatic overdue penalty
                          calculation (₹10/day).
                        </p>

                        <form onSubmit={handleAdminDeskScan}>
                          <div className="auth-field">
                            <label className="field-label" htmlFor="admin-desk-user">
                              Select Student / User
                            </label>
                            <select
                              id="admin-desk-user"
                              className="text-box"
                              value={adminStudentQr}
                              onChange={(e) => setAdminStudentQr(e.target.value)}
                            >
                              {students.map((s) => (
                                <option key={s.enrolmentNo} value={s.qrId}>
                                  {s.name} ({s.rollNo}) · {s.qrId} [{s.status || "Active"}]
                                </option>
                              ))}
                            </select>
                          </div>

                          <div className="auth-field">
                            <span className="field-label" style={{ display: "block", marginBottom: 6 }}>
                              Transaction Action
                            </span>
                            <div className="mode-pills">
                              <button
                                type="button"
                                className={`mode-pill ${adminScanMode === "issue" ? "active" : ""}`}
                                onClick={() => setAdminScanMode("issue")}
                              >
                                <QrCode size={14} />
                                <span>Issue Book</span>
                              </button>
                              <button
                                type="button"
                                className={`mode-pill ${adminScanMode === "study" ? "active" : ""}`}
                                onClick={() => setAdminScanMode("study")}
                              >
                                <BookOpen size={14} />
                                <span>Study Mode</span>
                              </button>
                              <button
                                type="button"
                                className={`mode-pill ${adminScanMode === "return" ? "active" : ""}`}
                                onClick={() => setAdminScanMode("return")}
                              >
                                <ArrowLeftRight size={14} />
                                <span>Return Book</span>
                              </button>
                            </div>
                          </div>

                          <div className="auth-field">
                            <label className="field-label" htmlFor="admin-desk-book">
                              Select Book QR
                            </label>
                            <select
                              id="admin-desk-book"
                              className="text-box"
                              value={adminBookQr}
                              onChange={(e) => setAdminBookQr(e.target.value)}
                            >
                              {books.map((b) => (
                                <option key={b.qrCode} value={b.qrCode}>
                                  {b.qrCode} — {b.title} ({b.status})
                                </option>
                              ))}
                            </select>
                          </div>

                          {adminScanMode === "return" && (
                            <div className="auth-field">
                              <label className="field-label" htmlFor="admin-late-days">
                                Overdue Days (₹10/Day Penalty)
                              </label>
                              <input
                                id="admin-late-days"
                                type="number"
                                min={0}
                                max={90}
                                className="text-box"
                                value={adminLateDays}
                                onChange={(e) =>
                                  setAdminLateDays(Math.max(0, Number(e.target.value) || 0))
                                }
                              />
                            </div>
                          )}

                          <ShimmerButton type="submit" disabled={adminScanning}>
                            <QrCode size={15} />
                            <span>
                              {adminScanning
                                ? "Processing..."
                                : adminScanMode === "issue"
                                  ? "Issue Book to User"
                                  : adminScanMode === "study"
                                    ? "Log Study Mode"
                                    : "Process Book Return"}
                            </span>
                          </ShimmerButton>
                        </form>
                      </div>

                      <div className="admin-create-user-card" style={{ marginBottom: 0 }}>
                        <div className="field-label" style={{ marginBottom: 10 }}>
                          Recent Desk Activity &amp; Issued Inventory
                        </div>
                        <div className="log-list" style={{ marginBottom: 18 }}>
                          {scanLogs.slice(0, 4).map((l) => (
                            <div key={l.id} className="log-item">
                              <div className="log-item-head">
                                <span className="log-mode">
                                  {l.mode} · {l.studentQr}
                                </span>
                                {l.penalty > 0 ? (
                                  <span className="log-penalty">₹{l.penalty} Penalty</span>
                                ) : (
                                  <span style={{ fontSize: "0.75rem", color: "#065f46" }}>Clear</span>
                                )}
                              </div>
                              <div className="log-detail">{l.detail}</div>
                            </div>
                          ))}
                          {scanLogs.length === 0 && (
                            <div className="log-item" style={{ color: "var(--dusk-500)" }}>
                              No counter scans logged in this session yet.
                            </div>
                          )}
                        </div>

                        <div className="field-label" style={{ marginBottom: 8 }}>
                          Currently Issued Books ({books.filter((b) => b.status === "Issued").length})
                        </div>
                        <div className="log-list">
                          {books
                            .filter((b) => b.status === "Issued")
                            .slice(0, 4)
                            .map((b) => (
                              <div
                                key={b.qrCode}
                                className="log-item"
                                style={{
                                  display: "flex",
                                  alignItems: "center",
                                  justifyContent: "space-between",
                                  gap: 8,
                                }}
                              >
                                <div>
                                  <strong style={{ fontSize: "0.84rem" }}>{b.title}</strong>
                                  <div style={{ fontSize: "0.74rem", color: "var(--dusk-400)" }}>
                                    <code className="font-mono">{b.qrCode}</code> · {b.shelf}
                                  </div>
                                </div>
                                <button
                                  type="button"
                                  className="admin-mini-btn tap-feedback"
                                  onClick={() => {
                                    setAdminBookQr(b.qrCode);
                                    setAdminScanMode("return");
                                  }}
                                >
                                  Prepare Return
                                </button>
                              </div>
                            ))}
                        </div>
                      </div>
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
                            {books
                              .filter((b) => {
                                const q = dashboardSearch.trim().toLowerCase();
                                if (!q) return true;
                                return (
                                  b.title.toLowerCase().includes(q) ||
                                  b.qrCode.toLowerCase().includes(q) ||
                                  b.author.toLowerCase().includes(q)
                                );
                              })
                              .map((b) => (
                              <tr key={b.qrCode}>
                                <td>
                                  <code className="font-mono">{b.qrCode}</code>
                                </td>
                                <td>
                                  <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                                    <img
                                      src={b.cover.src}
                                      alt={b.title}
                                      style={{
                                        width: 34,
                                        height: 46,
                                        borderRadius: 6,
                                        objectFit: "cover",
                                        flexShrink: 0,
                                        border: "1px solid #e5e8ee",
                                      }}
                                    />
                                    <div>
                                      <strong>{b.title}</strong>
                                      <div style={{ fontSize: "0.78rem", color: "var(--dusk-300)" }}>
                                        {b.author} · {b.category}
                                      </div>
                                    </div>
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
                                    className="admin-mini-btn tap-feedback"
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

                  {adminTab === "create-user" && (
                    <form
                      className="admin-create-user-card"
                      style={{ marginBottom: 0 }}
                      onSubmit={handleAdminAddStudent}
                    >
                      <div
                        style={{
                          display: "flex",
                          flexWrap: "wrap",
                          alignItems: "center",
                          justifyContent: "space-between",
                          gap: 12,
                          paddingBottom: 14,
                          borderBottom: "1px solid #eceef2",
                        }}
                      >
                        <div>
                          <h3 className="kept-card-title" style={{ fontSize: "1.06rem" }}>
                            Register New Student / User Account
                          </h3>
                          <p className="kept-card-sub">
                            Creates an active student account, assigns a personal QR card (`STU-QR-...`), and uses the last 4 digits of PRN as default passcode.
                          </p>
                        </div>
                        <button
                          type="button"
                          className="admin-mini-btn tap-feedback"
                          onClick={() => setAdminTab("students")}
                        >
                          <Users size={13} /> View Students Directory
                        </button>
                      </div>

                      <div className="admin-create-user-grid" style={{ marginTop: 18 }}>
                        <div>
                          <label className="field-label" htmlFor="new-stu-name">
                            Full Name *
                          </label>
                          <input
                            id="new-stu-name"
                            className="text-box"
                            placeholder="e.g. Aarav Kulkarni"
                            value={newStuName}
                            onChange={(e) => setNewStuName(e.target.value)}
                            required
                          />
                        </div>
                        <div>
                          <label className="field-label" htmlFor="new-stu-roll">
                            Roll Number *
                          </label>
                          <input
                            id="new-stu-roll"
                            className="text-box"
                            placeholder="e.g. 25"
                            value={newStuRoll}
                            onChange={(e) => setNewStuRoll(e.target.value)}
                            required
                          />
                        </div>
                        <div>
                          <label className="field-label" htmlFor="new-stu-enrol">
                            Enrolment / PRN *
                          </label>
                          <input
                            id="new-stu-enrol"
                            className="text-box"
                            placeholder="e.g. 24213200199"
                            value={newStuEnrol}
                            onChange={(e) => setNewStuEnrol(e.target.value)}
                            required
                          />
                        </div>
                        <div>
                          <label className="field-label" htmlFor="new-stu-dept">
                            Department
                          </label>
                          <select
                            id="new-stu-dept"
                            className="text-box"
                            value={newStuDept}
                            onChange={(e) => setNewStuDept(e.target.value)}
                          >
                            <option value="Computer Science & Engineering">
                              Computer Science &amp; Engineering
                            </option>
                            <option value="Information Technology">Information Technology</option>
                            <option value="Artificial Intelligence & Data Science">
                              Artificial Intelligence &amp; Data Science
                            </option>
                            <option value="Electronics & Telecommunication">
                              Electronics &amp; Telecommunication
                            </option>
                          </select>
                        </div>
                        <div>
                          <label className="field-label" htmlFor="new-stu-year">
                            Academic Year
                          </label>
                          <select
                            id="new-stu-year"
                            className="text-box"
                            value={newStuYear}
                            onChange={(e) => setNewStuYear(e.target.value)}
                          >
                            <option value="First Year">First Year</option>
                            <option value="Second Year">Second Year</option>
                            <option value="Third Year">Third Year</option>
                            <option value="Final Year">Final Year</option>
                          </select>
                        </div>
                        <div>
                          <label className="field-label" htmlFor="new-stu-sem">
                            Current Semester
                          </label>
                          <select
                            id="new-stu-sem"
                            className="text-box"
                            value={newStuSem}
                            onChange={(e) => setNewStuSem(e.target.value)}
                          >
                            <option value="Semester 2">Semester 2</option>
                            <option value="Semester 4">Semester 4</option>
                            <option value="Semester 6">Semester 6</option>
                            <option value="Semester 8">Semester 8</option>
                          </select>
                        </div>
                        <div>
                          <label className="field-label" htmlFor="new-stu-email">
                            Notification Email
                          </label>
                          <input
                            id="new-stu-email"
                            className="text-box"
                            type="email"
                            placeholder="student@ycp.edu.in"
                            value={newStuEmail}
                            onChange={(e) => setNewStuEmail(e.target.value)}
                          />
                        </div>
                        <div>
                          <label className="field-label" htmlFor="new-stu-phone">
                            SMS Mobile Number
                          </label>
                          <input
                            id="new-stu-phone"
                            className="text-box"
                            placeholder="+91 98230 00000"
                            value={newStuPhone}
                            onChange={(e) => setNewStuPhone(e.target.value)}
                          />
                        </div>
                        <div>
                          <label className="field-label" htmlFor="new-stu-role">
                            Member Role
                          </label>
                          <select
                            id="new-stu-role"
                            className="text-box"
                            value={newStuRole}
                            onChange={(e) => setNewStuRole(e.target.value)}
                          >
                            <option value="Registered Student">Registered Student</option>
                            <option value="Library Scholar">Library Scholar</option>
                            <option value="Teaching Assistant">Teaching Assistant</option>
                          </select>
                        </div>
                      </div>

                      <div
                        style={{
                          display: "flex",
                          flexWrap: "wrap",
                          alignItems: "center",
                          justifyContent: "space-between",
                          gap: 12,
                          marginTop: 20,
                          paddingTop: 14,
                          borderTop: "1px solid #eceef2",
                        }}
                      >
                        <div style={{ fontSize: "0.79rem", color: "#6b7280" }}>
                          Assigned QR ID preview:{" "}
                          <code className="font-mono" style={{ color: "#111315", fontWeight: 600 }}>
                            STU-QR-{newStuEnrol.trim() || "XXXXXXXXXXX"}
                          </code>
                        </div>
                        <button type="submit" className="kept-primary-black-btn inline">
                          <UserPlus size={14} />
                          <span>Create Student / User</span>
                        </button>
                      </div>
                    </form>
                  )}

                  {adminTab === "students" && (
                    <div>
                      <div
                        className="kept-card"
                        style={{
                          marginBottom: 16,
                          padding: "14px 18px",
                          display: "flex",
                          flexWrap: "wrap",
                          alignItems: "center",
                          justifyContent: "space-between",
                          gap: 12,
                        }}
                      >
                        <div className="mode-pills" style={{ marginBottom: 0 }}>
                          {(["All", "Active", "Detained", "Pending"] as const).map((flt) => (
                            <button
                              key={flt}
                              type="button"
                              className={`mode-pill ${userFilter === flt ? "active" : ""}`}
                              onClick={() => setUserFilter(flt)}
                            >
                              <span>
                                {flt === "Pending" ? "Pending Alert Verify" : `${flt} Students`}
                              </span>
                            </button>
                          ))}
                        </div>

                        <button
                          type="button"
                          className="kept-primary-black-btn inline"
                          onClick={() => setAdminTab("create-user")}
                        >
                          <UserPlus size={14} />
                          <span>Add Student / User</span>
                        </button>
                      </div>

                      <div className="admin-table-wrap">
                        <table className="admin-table">
                          <thead>
                            <tr>
                              <th>Student / PFP</th>
                              <th>Roll &amp; PRN</th>
                              <th>Academic &amp; Contact</th>
                              <th>QR ID</th>
                              <th>Standing</th>
                              <th>Alert Perm</th>
                              <th>Actions</th>
                            </tr>
                          </thead>
                          <tbody>
                            {students
                              .filter((s) => {
                                if (userFilter === "Active" && s.status === "Detained") return false;
                                if (userFilter === "Detained" && s.status !== "Detained") return false;
                                if (userFilter === "Pending" && s.alertPermission !== "Pending")
                                  return false;
                                const q = dashboardSearch.trim().toLowerCase();
                                if (!q) return true;
                                return (
                                  s.name.toLowerCase().includes(q) ||
                                  s.enrolmentNo.toLowerCase().includes(q) ||
                                  s.rollNo.toLowerCase().includes(q)
                                );
                              })
                              .map((s) => {
                                const perm = s.alertPermission || "Verified";
                                return (
                                  <tr key={s.enrolmentNo}>
                                    <td>
                                      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                                        <img
                                          src={s.avatarUrl}
                                          alt={s.name}
                                          style={{
                                            width: 36,
                                            height: 36,
                                            borderRadius: "50%",
                                            objectFit: "cover",
                                            border: "2px solid rgba(55, 114, 255, 0.25)",
                                          }}
                                        />
                                        <div>
                                          <strong>{s.name}</strong>
                                          <div style={{ fontSize: "0.75rem", color: "#6b7280" }}>
                                            {s.role}
                                          </div>
                                        </div>
                                      </div>
                                    </td>
                                    <td>
                                      <div>Roll {s.rollNo}</div>
                                      <div style={{ fontSize: "0.75rem", color: "#6b7280" }}>
                                        {s.enrolmentNo}
                                      </div>
                                    </td>
                                    <td>
                                      <div style={{ fontSize: "0.8rem" }}>
                                        {s.department} · {s.semester || "Sem 6"}
                                      </div>
                                      <div style={{ fontSize: "0.74rem", color: "#6b7280" }}>
                                        {s.email || "—"} {s.phone ? `· ${s.phone}` : ""}
                                      </div>
                                    </td>
                                    <td>
                                      <code className="font-mono">{s.qrId}</code>
                                    </td>
                                    <td>
                                      <span
                                        className={`status-pill ${
                                          s.status === "Detained" ? "issued" : "available"
                                        }`}
                                      >
                                        {s.status || "Active"}
                                      </span>
                                    </td>
                                    <td>
                                      <span
                                        className={`alert-verify-pill ${
                                          perm === "Pending"
                                            ? "pending"
                                            : perm === "Revoked"
                                              ? "revoked"
                                              : "verified"
                                        }`}
                                      >
                                        {perm}
                                      </span>
                                    </td>
                                    <td>
                                      <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                                        <button
                                          type="button"
                                          className="admin-mini-btn tap-feedback"
                                          onClick={() => setInspectedUser(s)}
                                        >
                                          <Eye size={13} /> View
                                        </button>
                                        <button
                                          type="button"
                                          className="admin-mini-btn tap-feedback"
                                          onClick={() => {
                                            setAdminStudentQr(s.qrId);
                                            setAdminScanMode("issue");
                                            setAdminTab("issue");
                                          }}
                                        >
                                          <ArrowLeftRight size={13} /> Issue
                                        </button>
                                        <button
                                          type="button"
                                          className="admin-mini-btn tap-feedback"
                                          onClick={() => handleToggleUserStatus(s.enrolmentNo)}
                                        >
                                          {s.status === "Detained" ? (
                                            <>
                                              <UserCheck size={13} /> Activate
                                            </>
                                          ) : (
                                            <>
                                              <Ban size={13} /> Detain
                                            </>
                                          )}
                                        </button>
                                      </div>
                                    </td>
                                  </tr>
                                );
                              })}
                          </tbody>
                        </table>
                      </div>

                      {inspectedUser && (
                        <div
                          className="admin-modal-backdrop"
                          onClick={() => setInspectedUser(null)}
                          role="dialog"
                          aria-modal="true"
                        >
                          <div
                            className="admin-modal-card"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <div
                              style={{
                                display: "flex",
                                justifyContent: "space-between",
                                alignItems: "flex-start",
                                gap: 12,
                                marginBottom: 16,
                              }}
                            >
                              <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
                                <img
                                  src={inspectedUser.avatarUrl}
                                  alt={inspectedUser.name}
                                  style={{
                                    width: 64,
                                    height: 64,
                                    borderRadius: "50%",
                                    objectFit: "cover",
                                    border: "3px solid var(--brand-blue)",
                                  }}
                                />
                                <div>
                                  <h3 style={{ margin: 0, fontSize: "1.25rem", color: "var(--dusk-900)" }}>
                                    {inspectedUser.name}
                                  </h3>
                                  <div style={{ fontSize: "0.84rem", color: "var(--dusk-500)" }}>
                                    {inspectedUser.role} · Roll {inspectedUser.rollNo} ·{" "}
                                    <code className="font-mono">{inspectedUser.qrId}</code>
                                  </div>
                                </div>
                              </div>
                              <button
                                type="button"
                                className="admin-mini-btn"
                                onClick={() => setInspectedUser(null)}
                                aria-label="Close user details"
                              >
                                <X size={15} /> Close
                              </button>
                            </div>

                            <div className="admin-create-user-grid" style={{ gridTemplateColumns: "1fr 1fr" }}>
                              <div className="admin-kpi-card" style={{ padding: 12 }}>
                                <div className="field-label">Enrolment / PRN</div>
                                <strong>{inspectedUser.enrolmentNo}</strong>
                              </div>
                              <div className="admin-kpi-card" style={{ padding: 12 }}>
                                <div className="field-label">Department</div>
                                <strong>{inspectedUser.department}</strong>
                              </div>
                              <div className="admin-kpi-card" style={{ padding: 12 }}>
                                <div className="field-label">Academic Year &amp; Sem</div>
                                <strong>
                                  {inspectedUser.year || "Third Year"} · {inspectedUser.semester || "Semester 6"}
                                </strong>
                              </div>
                              <div className="admin-kpi-card" style={{ padding: 12 }}>
                                <div className="field-label">Email &amp; Phone</div>
                                <strong>{inspectedUser.email || "Not set"}</strong>
                                <div style={{ fontSize: "0.78rem", color: "var(--dusk-400)" }}>
                                  {inspectedUser.phone || "No phone"}
                                </div>
                              </div>
                              <div className="admin-kpi-card" style={{ padding: 12 }}>
                                <div className="field-label">Alert Permission</div>
                                <strong>{inspectedUser.alertPermission || "Verified"}</strong>
                              </div>
                              <div className="admin-kpi-card" style={{ padding: 12 }}>
                                <div className="field-label">Account Standing</div>
                                <strong>{inspectedUser.status || "Active"}</strong>
                              </div>
                            </div>

                            <div
                              style={{
                                display: "flex",
                                flexWrap: "wrap",
                                justifyContent: "flex-end",
                                gap: 10,
                                marginTop: 18,
                              }}
                            >
                              {inspectedUser.alertPermission !== "Verified" && (
                                <button
                                  type="button"
                                  className="admin-mini-btn tap-feedback"
                                  onClick={() => {
                                    handleAdminAlertPermission(inspectedUser.enrolmentNo, "Verified");
                                    setInspectedUser({ ...inspectedUser, alertPermission: "Verified" });
                                  }}
                                >
                                  <UserCheck size={13} /> Verify Alert Channels
                                </button>
                              )}
                              <button
                                type="button"
                                className="admin-mini-btn tap-feedback"
                                onClick={() => handleToggleUserStatus(inspectedUser.enrolmentNo)}
                              >
                                {inspectedUser.status === "Detained" ? "Activate User" : "Detain User"}
                              </button>
                              <button
                                type="button"
                                className="kept-primary-black-btn inline"
                                onClick={() => {
                                  setAdminStudentQr(inspectedUser.qrId);
                                  setAdminScanMode("issue");
                                  setInspectedUser(null);
                                  setAdminTab("issue");
                                }}
                              >
                                <ArrowLeftRight size={14} />
                                <span>Issue / Manage Books for User</span>
                              </button>
                            </div>
                          </div>
                        </div>
                      )}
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
                                <code className="font-mono">{log.studentQr}</code>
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
                                    className="admin-mini-btn tap-feedback"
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
                                      color: "#065f46",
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
                        <div className="settings-card">
                          <div className="settings-card-head">
                            <span className="settings-card-title">
                              <Mail size={18} color="var(--brand-blue)" />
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
                            className="admin-mini-btn tap-feedback"
                            onClick={() => handleTestChannel("gmail")}
                          >
                            Test Gmail Alert
                          </button>
                        </div>

                        <div className="settings-card">
                          <div className="settings-card-head">
                            <span className="settings-card-title">
                              <MessageSquare size={18} color="var(--brand-blue)" />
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
                            className="admin-mini-btn tap-feedback"
                            onClick={() => handleTestChannel("sms")}
                          >
                            Test SMS Alert
                          </button>
                        </div>
                      </div>

                      <button
                        type="submit"
                        className="kept-primary-black-btn inline"
                        disabled={savingSettings}
                      >
                        <Lock size={15} />
                        <span>
                          {savingSettings
                            ? "Saving Credentials..."
                            : "Save Gmail & SMS Credentials"}
                        </span>
                      </button>

                      <div className="kept-card" style={{ marginTop: 22 }}>
                        <div className="kept-card-head">
                          <div>
                            <h3 className="kept-card-title">
                              User Email &amp; SMS Verification &amp; Alert Permissions
                            </h3>
                            <p className="kept-card-sub">
                              Verify student notification emails and phone numbers before permitting
                              automated 2-day due alerts.
                            </p>
                          </div>
                          <span className="alert-verify-pill pending">
                            {students.filter((s) => s.alertPermission === "Pending").length} Pending
                          </span>
                        </div>

                        <div className="admin-table-wrap">
                          <table className="admin-table">
                            <thead>
                              <tr>
                                <th>Student</th>
                                <th>Notification Gmail / Email</th>
                                <th>SMS Phone</th>
                                <th>Alert Permission</th>
                                <th>Admin Action</th>
                              </tr>
                            </thead>
                            <tbody>
                              {students.map((s) => {
                                const perm = s.alertPermission || "Verified";
                                return (
                                  <tr key={s.enrolmentNo}>
                                    <td>
                                      <strong>{s.name}</strong>
                                      <div style={{ fontSize: "0.74rem", color: "#6b7280" }}>
                                        Roll {s.rollNo} · {s.enrolmentNo}
                                      </div>
                                    </td>
                                    <td>
                                      <code className="font-mono" style={{ fontSize: "0.8rem" }}>
                                        {s.email || "—"}
                                      </code>
                                    </td>
                                    <td>
                                      <code className="font-mono" style={{ fontSize: "0.8rem" }}>
                                        {s.phone || "—"}
                                      </code>
                                    </td>
                                    <td>
                                      <span
                                        className={`alert-verify-pill ${
                                          perm === "Pending"
                                            ? "pending"
                                            : perm === "Revoked"
                                              ? "revoked"
                                              : "verified"
                                        }`}
                                      >
                                        {perm}
                                      </span>
                                    </td>
                                    <td>
                                      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                                        {perm !== "Verified" && (
                                          <button
                                            type="button"
                                            className="admin-mini-btn tap-feedback"
                                            onClick={() =>
                                              handleAdminAlertPermission(s.enrolmentNo, "Verified")
                                            }
                                          >
                                            <UserCheck size={13} /> Verify &amp; Permit
                                          </button>
                                        )}
                                        {perm !== "Revoked" && (
                                          <button
                                            type="button"
                                            className="admin-mini-btn tap-feedback"
                                            onClick={() =>
                                              handleAdminAlertPermission(s.enrolmentNo, "Revoked")
                                            }
                                          >
                                            <Ban size={13} /> Revoke
                                          </button>
                                        )}
                                      </div>
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    </form>
                  )}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </main>

      {/* ── Footer (Compact slim dark bar when logged in; Full brand footer on landing/login) ── */}
      {isLoggedInDashboard ? (
        <footer className="site-footer site-footer-compact">
          <div className="footer-compact-inner">
            <span>© 2026–27 AI Library · Yashwantrao Chavan Polytechnic, Ichalkaranji</span>
            <span>Dept. of Computer Science · Smart QR Session Active</span>
          </div>
        </footer>
      ) : (
        <footer className="site-footer">
          <div className="footer-laser-beam" aria-hidden="true" />
          <div className="footer-glow-orb" aria-hidden="true" />
          <div className="container">
          <div className="footer-grid">
            <div>
              <div className="footer-brand">
                <span className="footer-brand-mark">
                  <img src={logoSvg} alt="AI Library Logo" className="brand-logo-img" />
                </span>
                <span>
                  AI <span style={{ color: "#52b788" }}>Library</span>
                </span>
              </div>
              <p className="footer-tagline">
                Automated QR library operations, AI book recommendations, and multi-channel due
                reminders.
              </p>
            </div>

            <div>
              <div className="footer-col-title">Platform</div>
              <ul className="footer-list">
                <li>
                  <button type="button" onClick={() => navigate("overview", "shelf")}>
                    Interactive Bookshelf
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => navigate("overview", "editions")}>
                    Live Availability
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => navigate("overview", "architecture")}>
                    5-Layer Architecture
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => navigate("student")}>
                    Student Portal
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => navigate("student")}>
                    Get Started
                  </button>
                </li>
              </ul>
            </div>

            <div>
              <div className="footer-col-title">Core Modules</div>
              <ul className="footer-list">
                <li>
                  <span>QR Study Mode Tracking</span>
                </li>
                <li>
                  <span>Instant Issue &amp; Return</span>
                </li>
                <li>
                  <span>₹10/Day Late Penalty Engine</span>
                </li>
                <li>
                  <span>Gmail &amp; SMS 2-Day Alerts</span>
                </li>
                <li>
                  <span>AI Demand Forecasting</span>
                </li>
              </ul>
            </div>

            <div>
              <div className="footer-col-title">Institution</div>
              <ul className="footer-list">
                <li>
                  <span>D.K.T.E. Society’s YCP</span>
                </li>
                <li>
                  <span>Ichalkaranji, Maharashtra</span>
                </li>
                <li>
                  <span>Dept. of Computer Science</span>
                </li>
                <li>
                  <span>Academic Year 2026–27</span>
                </li>
              </ul>
            </div>
          </div>

          <div className="footer-bottom">
            <span>© 2026–27 AI Library · Yashwantrao Chavan Polytechnic, Ichalkaranji</span>
          </div>
        </div>
        </footer>
      )}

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
                <div style={{ fontSize: "0.85rem", color: "var(--dusk-300)" }}>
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
