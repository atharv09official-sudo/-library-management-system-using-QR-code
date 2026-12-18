import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import type { FormEvent } from "react";
import {
  Activity,
  AlertTriangle,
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
  Clock,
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
  Radio,
  RefreshCw,
  Rocket,
  Save,
  ScanFace,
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
import { ShelfPlanter } from "./components/ShelfPlanter";
import { HangingLamps } from "./components/HangingLamps";
import { KeptActivityChart, KeptTickMeter } from "./components/KeptDashboardWidgets";
import { BookQrModal, FaceLockModal, QrScannerModal } from "./components/QrAndFaceModals";
import type { LiquidGLLens } from "./lib/liquidGL";
import logoSvg from "./assets/logo.svg";
import {
  ArchitectureFlow,
  BorderBeam,
  FloatingPolygonsBackground,
  InteractiveHoverButton,
  MagicCard,
  NumberTicker,
  ShimmerButton,
} from "./components/MagicUI";
import type { ArchitectureLayer } from "./components/MagicUI";
import { LIBRARY_BOOKS, PROJECT_TEAM } from "./data/books";
import type {
  AdminAlertRecord,
  AllotmentRecord,
  BookEdition,
  DeviceLogRecord,
  PenaltyRecord,
  StudentMember,
  TransactionRecord,
} from "./data/books";
import {
  AVATAR_PRESETS,
  BOOK_COVER_PICTURE_PRESETS,
  BOOK_LOGO_CATALOG,
} from "./data/assetCatalog";
import "./App.css";

const TegakiRenderer = lazy(() => import("./components/HeroCallout"));
const BookshelfCoverFlip = lazy(() => import("./components/BookshelfCoverFlip"));
const AdminIntakePopupModal = lazy(() =>
  import("./components/RfidModals").then((module) => ({ default: module.AdminIntakePopupModal }))
);
const StudentAllotmentConsentModal = lazy(() =>
  import("./components/RfidModals").then((module) => ({ default: module.StudentAllotmentConsentModal }))
);
const AvatarPickerModal = lazy(() =>
  import("./components/RfidModals").then((module) => ({ default: module.AvatarPickerModal }))
);
const CourseIconPickerModal = lazy(() =>
  import("./components/RfidModals").then((module) => ({ default: module.CourseIconPickerModal }))
);

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || "").replace(/\/+$/, "");

function apiUrl(path: string) {
  return `${API_BASE_URL}${path.startsWith("/") ? path : `/${path}`}`;
}

function apiFetch(path: string, init?: RequestInit) {
  return fetch(apiUrl(path), init);
}

type PortalView = "overview" | "student" | "admin";
type StudentTab =
  | "allotments"
  | "issued"
  | "penalties"
  | "history"
  | "recommendations"
  | "profile"
  | "alerts";
type AdminTab =
  | "dashboard"
  | "allotments"
  | "books"
  | "students"
  | "ledger"
  | "system";

interface ReminderSettingsState {
  loanDays: number;
  penaltyRate: number;
  issueLimit: number;
  consentTimeoutHours: number;
  leadDays: number;
  deviceApiKey: string;
  allowSelfSecure?: boolean;
  maintenanceMode?: boolean;
  adminFaceEnabled?: boolean;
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
  loanDays: 7,
  penaltyRate: 10,
  issueLimit: 3,
  consentTimeoutHours: 24,
  leadDays: 2,
  deviceApiKey: "QR-WEB",
  allowSelfSecure: true,
  maintenanceMode: false,
  adminFaceEnabled: false,
  gmail: {
    enabled: true,
    senderEmail: "ycp.library.alerts@gmail.com",
    appPassword: "",
    smtpHost: "smtp.gmail.com",
    smtpPort: 587,
  },
  sms: {
    enabled: false,
    provider: "DLT Hook Ready (SMS / WhatsApp Out of Scope)",
    apiKey: "",
    senderId: "YCP-DLT-HOOK",
    countryCode: "+91",
    template: "SMS out of scope (DLT registration required) — WhatsApp/SMS hook stub preserved.",
  },
};

const ARCHITECTURE_LAYERS: ArchitectureLayer[] = [
  {
    num: "01",
    title: "Camera QR Scanner",
    tech: "jsQR + QR Labels",
    desc: "Librarian scans book QR labels via camera or quick selector and dispatches POST /api/qr/scan for intake, handover, or return.",
    signal: "QR → POST /api/qr/scan {mode: intake|handover|return}",
  },
  {
    num: "02",
    title: "Face Lock & Allotment",
    tech: "Biometric + Flask",
    desc: "Students and Admin unlock with webcam Face Lock; Admin filters dept/class/div, checks fines, and allots books.",
    signal: "FACE + QR → Available -> Allotted (24h consent window)",
  },
  {
    num: "03",
    title: "Student Consent & Scheduler",
    tech: "Consent + SMTP Cron",
    desc: "Student selects pickup slot & accepts ₹10/day terms; expires unconfirmed allotments after 24h & sends 2d reminders.",
    signal: "CONSENT → Consented -> QR Handover -> Issued",
  },
  {
    num: "04",
    title: "SQLite Relational DB",
    tech: "SQLite / MySQL Ready",
    desc: "Persists students, face descriptors, books (qr_code), allotments, transactions, penalties, settings, and QR scan logs.",
    signal: "DB → COMMIT allotments, penalties & qr_logs",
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

function withBookDefaults(list: BookEdition[]): BookEdition[] {
  return list.map((b) => {
    const preset = LIBRARY_BOOKS.find((p) => p.qrCode === b.qrCode || p.id === b.id);
    const total = b.totalCopies ?? preset?.totalCopies ?? 6;
    const avail = b.availableCopies ?? preset?.availableCopies ?? (b.status === "Available" ? total : Math.max(0, total - 1));
    return {
      ...b,
      totalCopies: total,
      availableCopies: avail,
      iconUrl: b.iconUrl || preset?.iconUrl,
      cover: b.cover?.src ? b.cover : preset?.cover || LIBRARY_BOOKS[0].cover,
    };
  });
}

export function App() {
  const [view, setViewState] = useState<PortalView>(() => getViewFromUrl());
  const scrollProgressRef = useRef<HTMLDivElement>(null);
  const [books, setBooks] = useState<BookEdition[]>(LIBRARY_BOOKS);
  const [students, setStudents] = useState<StudentMember[]>(PROJECT_TEAM);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedBook, setSelectedBook] = useState<BookEdition | null>(null);

  // Auth state (role-isolated)
  const [authToken, setAuthToken] = useState<string>("");
  const [authRole, setAuthRole] = useState<"student" | "admin" | null>(null);
  const [loggedStudent, setLoggedStudent] = useState<StudentMember | null>(null);
  const [studentTab, setStudentTab] = useState<StudentTab>("allotments");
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

  // Allotment, Transaction, Penalty & QR Scan Log state
  const [allotments, setAllotments] = useState<AllotmentRecord[]>([]);
  const [transactions, setTransactions] = useState<TransactionRecord[]>([]);
  const [penalties, setPenalties] = useState<PenaltyRecord[]>([]);
  const [deviceLogs, setDeviceLogs] = useState<DeviceLogRecord[]>([]);
  const [adminAlerts, setAdminAlerts] = useState<AdminAlertRecord[]>([]);
  const [overdueAllotments, setOverdueAllotments] = useState<AllotmentRecord[]>([]);
  const [allotFilter, setAllotFilter] = useState<
    "All" | "Allotted" | "Consented" | "Issued" | "Returned" | "Declined" | "Expired"
  >("All");
  const [activeConsentPopup, setActiveConsentPopup] = useState<AllotmentRecord | null>(null);
  const [intakePopupScan, setIntakePopupScan] = useState<{
    uid: string;
    known: boolean;
    book: BookEdition | null;
    message?: string;
  } | null>(null);

  // QR Code Scanner & Face Lock Controls
  const [qrScanCode, setQrScanCode] = useState(LIBRARY_BOOKS[0].qrCode || LIBRARY_BOOKS[0].rfidUid || "");
  const [qrScanStudentUid, setQrScanStudentUid] = useState(
    PROJECT_TEAM[3].rfidUid || PROJECT_TEAM[3].qrId
  );
  const [qrScanMode, setQrScanMode] = useState<"intake" | "handover" | "return">("intake");
  const [qrOverdueDays, setQrOverdueDays] = useState(0);
  const [qrScanBusy, setQrScanBusy] = useState(false);
  const [showQrScannerModal, setShowQrScannerModal] = useState(false);
  const [qrLabelBook, setQrLabelBook] = useState<BookEdition | null>(null);
  const [faceModalMode, setFaceModalMode] = useState<
    "enroll-student" | "enroll-admin" | "verify-student" | "verify-admin" | null
  >(null);
  const [leftLampOn, setLeftLampOn] = useState(true);
  const [rightLampOn, setRightLampOn] = useState(true);

  // Admin Portal state
  const [adminTab, setAdminTab] = useState<AdminTab>("dashboard");
  const [ledgerView, setLedgerView] = useState<"penalties" | "transactions">("penalties");
  const [systemView, setSystemView] = useState<"policy" | "hardware" | "alerts">("policy");
  const [showAddBookForm, setShowAddBookForm] = useState(false);
  const [showAddStudentForm, setShowAddStudentForm] = useState(false);
  const [showAddFineForm, setShowAddFineForm] = useState(false);
  const [editingBook, setEditingBook] = useState<BookEdition | null>(null);
  const [editingStudent, setEditingStudent] = useState<StudentMember | null>(null);
  const [pinResetTarget, setPinResetTarget] = useState<StudentMember | null>(null);
  const [newPinValue, setNewPinValue] = useState("");
  const [fineStudentEnrol, setFineStudentEnrol] = useState("");
  const [fineReason, setFineReason] = useState("Damaged / Late Library Fee");
  const [fineAmount, setFineAmount] = useState<number>(20);
  const [inspectedUser, setInspectedUser] = useState<StudentMember | null>(null);
  const [showStudentCardModal, setShowStudentCardModal] = useState(false);
  const [userFilter, setUserFilter] = useState<"All" | "Active" | "Detained" | "Pending">("All");
  const [stuDeptFilter, setStuDeptFilter] = useState("All");
  const [stuClassFilter, setStuClassFilter] = useState("All");
  const [stuDivFilter, setStuDivFilter] = useState("All");
  const [newRfidUid, setNewRfidUid] = useState("");
  const [newTitle, setNewTitle] = useState("");
  const [newAuthor, setNewAuthor] = useState("");
  const [newCategory, setNewCategory] = useState("Core CS");
  const [newShelf, setNewShelf] = useState("Rack E1");
  const [newTotalCopies, setNewTotalCopies] = useState<number>(6);
  const [newBookIconUrl, setNewBookIconUrl] = useState<string>(BOOK_LOGO_CATALOG[0].url);
  const [newBookCoverSrc, setNewBookCoverSrc] = useState<string>(
    BOOK_COVER_PICTURE_PRESETS[0].url
  );
  const [avatarPickerTarget, setAvatarPickerTarget] = useState<
    "student-profile" | "admin-create-stu" | null
  >(null);
  const [showCourseIconPicker, setShowCourseIconPicker] = useState(false);
  const [securingBookUid, setSecuringBookUid] = useState<string | null>(null);
  const [newStuName, setNewStuName] = useState("");
  const [newStuRoll, setNewStuRoll] = useState("");
  const [newStuEnrol, setNewStuEnrol] = useState("");
  const [newStuRfid, setNewStuRfid] = useState("");
  const [newStuDept, setNewStuDept] = useState("Computer Science & Engineering");
  const [newStuClass, setNewStuClass] = useState("TY");
  const [newStuDiv, setNewStuDiv] = useState("A");
  const [newStuYear, setNewStuYear] = useState("Third Year");
  const [newStuSem, setNewStuSem] = useState("Semester 6");
  const [newStuEmail, setNewStuEmail] = useState("");
  const [newStuPhone, setNewStuPhone] = useState("");
  const [newStuRole, setNewStuRole] = useState("Registered Student");
  const [newStuAvatarUrl, setNewStuAvatarUrl] = useState<string>(AVATAR_PRESETS[0].url);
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
        const progress = Math.min(1, Math.max(0, window.scrollY / max));
        scrollProgressRef.current?.style.setProperty("transform", `scaleX(${progress})`);
      });
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  // Load public books only on initial load
  useEffect(() => {
    let active = true;
    apiFetch("/api/books")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data) return;
        if (Array.isArray(data.books) && data.books.length) {
          setBooks(withBookDefaults(data.books));
        }
      })
      .catch(() => {
        // Fallback to bundled public books
      });
    return () => {
      active = false;
    };
  }, []);

  // naughtyduk/liquidGL WebGPU/WebGL real-time refractive glassmorphism on overview
  useEffect(() => {
    if (view !== "overview") return;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const compactViewport = window.matchMedia("(max-width: 760px)").matches;
    const lowCoreDevice = navigator.hardwareConcurrency > 0 && navigator.hardwareConcurrency <= 4;
    const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection
      ?.saveData;
    if (reducedMotion || compactViewport || lowCoreDevice || saveData) return;

    let cancelled = false;
    const activeLenses: LiquidGLLens[] = [];

    const timer = window.setTimeout(() => {
      if (cancelled) return;
      void import("./lib/liquidGL")
        .then(({ default: liquidGL }) => {
        if (cancelled) return;
        try {
        const panes = liquidGL({
          target: ".liquid-gl-pane",
          snapshot: "#top",
          resolution: 1.5,
          zIndex: 4,
          refraction: 0.015,
          aberration: 0.25,
          bevelDepth: 0.08,
          bevelWidth: 0.14,
          frost: 1.8,
          shadow: true,
          specular: true,
          reveal: "none",
          interaction: "fluid",
          interactionStrength: 0.35,
          interactionRadius: 0.32,
          interactionViscosity: 0.65,
          tint: "rgba(255, 253, 248, 0.26)",
        });
        if (Array.isArray(panes)) activeLenses.push(...panes);
        else if (panes) activeLenses.push(panes);

        liquidGL.registerDynamic?.(".shelf-stage");
        liquidGL.syncWith?.({ gsap: false });
        } catch {
          // Keep the CSS glass fallback if GPU initialization fails.
        }
        })
        .catch(() => {
          // Keep the CSS glass fallback if the optional renderer fails to load.
        });
    }, 240);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      for (const lens of activeLenses) {
        try {
          lens?.destroy?.();
        } catch {
          // Ignore teardown race
        }
      }
    };
  }, [view]);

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

  const stateCounts = useMemo(
    () => ({
      available: books.filter((b) => b.status === "Available").length,
      allotted: books.filter((b) => b.status === "Allotted").length,
      consented: books.filter((b) => b.status === "Consented").length,
      issued: books.filter((b) => b.status === "Issued").length,
      declined: allotments.filter((a) => a.state === "Declined").length,
      expired: allotments.filter((a) => a.state === "Expired").length,
    }),
    [books, allotments]
  );

  const totalPendingPenalty = useMemo(
    () =>
      penalties
        .filter((p) => p.status === "Unpaid")
        .reduce((sum, p) => sum + (p.amount || 0), 0),
    [penalties]
  );

  const authHeaders = () => ({
    "Content-Type": "application/json",
    ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
  });

  const applyAdminState = (st: Record<string, unknown>) => {
    if (Array.isArray(st.books)) setBooks(withBookDefaults(st.books as BookEdition[]));
    if (Array.isArray(st.students)) {
      setStudents(
        (st.students as StudentMember[]).map((s, i) => ({
          ...PROJECT_TEAM[i % PROJECT_TEAM.length],
          ...s,
          avatarUrl: s.avatarUrl || PROJECT_TEAM[i % PROJECT_TEAM.length].avatarUrl,
        }))
      );
    }
    if (Array.isArray(st.allotments)) setAllotments(st.allotments as AllotmentRecord[]);
    if (Array.isArray(st.transactions)) setTransactions(st.transactions as TransactionRecord[]);
    if (Array.isArray(st.penalties)) setPenalties(st.penalties as PenaltyRecord[]);
    if (Array.isArray(st.deviceLogs)) setDeviceLogs(st.deviceLogs as DeviceLogRecord[]);
    if (Array.isArray(st.adminAlerts)) setAdminAlerts(st.adminAlerts as AdminAlertRecord[]);
    if (Array.isArray(st.overdueAllotments))
      setOverdueAllotments(st.overdueAllotments as AllotmentRecord[]);
    if (st.settings) setSettings(st.settings as ReminderSettingsState);
  };

  const applyStudentDashboard = (dash: Record<string, unknown>) => {
    if (Array.isArray(dash.books)) setBooks(withBookDefaults(dash.books as BookEdition[]));
    if (Array.isArray(dash.allotments)) {
      const list = dash.allotments as AllotmentRecord[];
      setAllotments(list);
      const pendingAllot = list.find((a) => a.state === "Allotted") || null;
      if (pendingAllot) {
        setActiveConsentPopup((prev) => prev || pendingAllot);
      }
    }
    if (Array.isArray(dash.transactions)) setTransactions(dash.transactions as TransactionRecord[]);
    if (Array.isArray(dash.penalties)) setPenalties(dash.penalties as PenaltyRecord[]);
    if (dash.student && typeof dash.student === "object") {
      const incoming = dash.student as StudentMember;
      setLoggedStudent((prev) =>
        prev ? { ...prev, ...incoming, avatarUrl: incoming.avatarUrl || prev.avatarUrl } : incoming
      );
      setProfileDraft((prev) =>
        prev ? { ...prev, ...incoming, avatarUrl: incoming.avatarUrl || prev.avatarUrl } : incoming
      );
    }
  };

  const refreshAdminState = async (tokenOverride?: string) => {
    const tok = tokenOverride || authToken;
    if (!tok || tok.startsWith("local-")) return;
    try {
      const res = await apiFetch("/api/admin/state", {
        headers: { Authorization: `Bearer ${tok}` },
      });
      if (res.ok) {
        const st = await res.json();
        applyAdminState(st);
      }
    } catch {
      // Ignore network hiccup
    }
  };

  const refreshStudentDashboard = async (tokenOverride?: string) => {
    const tok = tokenOverride || authToken;
    if (!tok || tok.startsWith("local-")) return;
    try {
      const res = await apiFetch("/api/student/dashboard", {
        headers: { Authorization: `Bearer ${tok}` },
      });
      if (res.ok) {
        const dash = await res.json();
        applyStudentDashboard(dash);
      }
    } catch {
      // Ignore network hiccup
    }
  };

  // Real-time SSE listener for QR scans & allotment state changes
  useEffect(() => {
    if (!authToken || authToken.startsWith("local-") || typeof EventSource === "undefined") return;
    const es = new EventSource(apiUrl("/api/events"));
    const onQrScanEvent = (ev: MessageEvent) => {
      try {
        const payload = JSON.parse(ev.data);
        if (authRole === "admin" && payload.mode === "intake") {
          setIntakePopupScan({
            uid: payload.qrCode || payload.uid,
            known: Boolean(payload.known),
            book: payload.book || null,
            message: payload.message,
          });
          void refreshAdminState();
        }
      } catch {
        // Ignore parse failure
      }
    };
    const onAllotmentUpdated = () => {
      if (authRole === "admin") void refreshAdminState();
      if (authRole === "student") void refreshStudentDashboard();
    };
    es.addEventListener("qr_scan", onQrScanEvent);
    es.addEventListener("allotment_updated", onAllotmentUpdated);
    return () => {
      es.removeEventListener("qr_scan", onQrScanEvent);
      es.removeEventListener("allotment_updated", onAllotmentUpdated);
      es.close();
    };
  }, [authToken, authRole]);

  const handleStudentLogin = async (e: FormEvent) => {
    e.preventDefault();
    setStuLoginError(null);
    try {
      const res = await apiFetch("/api/auth/login", {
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
      const merged = {
        ...matched,
        ...data.user,
        avatarUrl: data.user?.avatarUrl || matched?.avatarUrl || AVATAR_PRESETS[0].url,
      };
      setLoggedStudent(merged);
      setProfileDraft({ ...merged });
      await refreshStudentDashboard(data.token);
    } catch {
      const id = stuIdentifier.trim().toLowerCase();
      const matched = students.find(
        (s) =>
          s.enrolmentNo.toLowerCase() === id ||
          s.rollNo.toLowerCase() === id ||
          (s.rfidUid || s.qrId).toLowerCase() === id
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
      const res = await apiFetch("/api/auth/login", {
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
      await refreshAdminState(data.token);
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
      apiFetch("/api/auth/logout", {
        method: "POST",
        headers: { Authorization: `Bearer ${authToken}` },
      }).catch(() => {});
    }
    setAuthToken("");
    setAuthRole(null);
    setLoggedStudent(null);
    setProfileDraft(null);
    setProfileMsg(null);
    setAllotments([]);
    setTransactions([]);
    setPenalties([]);
    setDeviceLogs([]);
    setAdminAlerts([]);
    setActiveConsentPopup(null);
    setIntakePopupScan(null);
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
      const res = await apiFetch("/api/student/profile", {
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
      "AI RFID LIBRARY — STUDENT ACADEMIC & LIBRARY DOSSIER",
      "====================================================",
      `Name: ${profileDraft.name}`,
      `PRN / Enrolment No: ${profileDraft.enrolmentNo}`,
      `Roll No: ${profileDraft.rollNo} | RFID Card: ${profileDraft.rfidUid || profileDraft.qrId}`,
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

  const handleQrScan = async (override?: {
    qrCode?: string;
    mode?: "intake" | "handover" | "return";
    studentUid?: string;
    studentEnrolmentNo?: string;
    overdueDays?: number;
  }) => {
    const qrCode = (override?.qrCode ?? qrScanCode).trim().toUpperCase();
    const mode = override?.mode ?? qrScanMode;
    const studentUid = (override?.studentUid ?? qrScanStudentUid).trim().toUpperCase();
    const overdueDays = override?.overdueDays ?? qrOverdueDays;
    if (!qrCode) return;
    setQrScanBusy(true);
    setAdminMsg(null);
    try {
      const res = await apiFetch("/api/qr/scan", {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({
          qrCode,
          mode,
          ...(mode === "handover"
            ? {
                studentUid,
                studentEnrolmentNo: override?.studentEnrolmentNo,
              }
            : {}),
          ...(mode === "return" && overdueDays > 0 ? { overdue_days: overdueDays } : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAdminMsg({ text: data?.error || "QR scan rejected.", isError: true });
      } else {
        setAdminMsg({ text: data.message || `QR ${mode} processed (${qrCode}).` });
        if (mode === "intake") {
          setIntakePopupScan({
            uid: data.qrCode || data.uid || qrCode,
            known: Boolean(data.known),
            book: data.book || null,
            message: data.message,
          });
        }
        await refreshAdminState();
      }
    } catch {
      setAdminMsg({ text: "Could not reach QR scanner API (/api/qr/scan).", isError: true });
    } finally {
      setQrScanBusy(false);
    }
  };

  const handleFaceLockCapture = async (payload: {
    descriptor: number[];
    previewDataUrl: string;
  }): Promise<{ ok: boolean; message?: string }> => {
    if (!faceModalMode) return { ok: false, message: "Invalid Face Lock mode." };
    try {
      if (faceModalMode === "enroll-student") {
        const res = await apiFetch("/api/student/face-lock", {
          method: "POST",
          headers: authHeaders(),
          body: JSON.stringify({ enabled: true, descriptor: payload.descriptor }),
        });
        const data = await res.json();
        if (!res.ok) return { ok: false, message: data?.error || "Unable to enroll Face Lock." };
        if (data.student) {
          setLoggedStudent(data.student);
          setProfileDraft(data.student);
        }
        setProfileMsg({ text: data.message || "Face Lock enabled for your account." });
        return { ok: true, message: data.message };
      }

      if (faceModalMode === "enroll-admin") {
        const res = await apiFetch("/api/admin/face-lock", {
          method: "POST",
          headers: authHeaders(),
          body: JSON.stringify({ enabled: true, descriptor: payload.descriptor }),
        });
        const data = await res.json();
        if (!res.ok) return { ok: false, message: data?.error || "Unable to enroll Admin Face Lock." };
        if (data.settings) setSettings(data.settings);
        setAdminMsg({ text: data.message || "Admin Face Lock enrolled." });
        return { ok: true, message: data.message };
      }

      if (faceModalMode === "verify-student") {
        const res = await apiFetch("/api/auth/face-login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            role: "student",
            identifier: stuIdentifier.trim(),
            descriptor: payload.descriptor,
          }),
        });
        const data = await res.json();
        if (!res.ok || !data.token) {
          return { ok: false, message: data?.error || "Face not recognized." };
        }
        setAuthToken(data.token);
        setAuthRole("student");
        setLoggedStudent(data.user);
        setProfileDraft(data.user);
        setStuLoginError(null);
        setStudentTab("allotments");
        await refreshStudentDashboard(data.token);
        return { ok: true, message: `Welcome back, ${data.user.name}!` };
      }

      const res = await apiFetch("/api/auth/face-login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          role: "admin",
          descriptor: payload.descriptor,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.token) {
        return { ok: false, message: data?.error || "Admin face not recognized." };
      }
      setAuthToken(data.token);
      setAuthRole("admin");
      setAdminLoginError(null);
      await refreshAdminState(data.token);
      return { ok: true, message: "Admin Face Lock unlocked." };
    } catch {
      return { ok: false, message: "Backend server unreachable for Face Lock." };
    }
  };

  const handleDisableStudentFaceLock = async (enrolmentNo?: string) => {
    try {
      const res = await apiFetch("/api/student/face-lock", {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({ enabled: false, enrolmentNo }),
      });
      const data = await res.json();
      if (res.ok) {
        if (enrolmentNo) {
          if (Array.isArray(data.students)) setStudents(data.students);
          setAdminMsg({ text: data.message || "Student Face Lock reset." });
        } else if (data.student) {
          setLoggedStudent(data.student);
          setProfileDraft(data.student);
          setProfileMsg({ text: data.message || "Face Lock disabled." });
        }
      }
    } catch {
      if (enrolmentNo) setAdminMsg({ text: "Failed to reset student Face Lock.", isError: true });
      else setProfileMsg({ text: "Failed to disable Face Lock.", isError: true });
    }
  };

  const handleDisableAdminFaceLock = async () => {
    try {
      const res = await apiFetch("/api/admin/face-lock", {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({ enabled: false }),
      });
      const data = await res.json();
      if (res.ok && data.settings) {
        setSettings(data.settings);
        setAdminMsg({ text: data.message || "Admin Face Lock disabled." });
      }
    } catch {
      setAdminMsg({ text: "Failed to disable Admin Face Lock.", isError: true });
    }
  };

  const handleAdminAllocate = async (bookUid: string, studentEnrolmentNo: string): Promise<boolean> => {
    setAdminMsg(null);
    try {
      const res = await apiFetch("/api/admin/allocate", {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({ bookRfidUid: bookUid, studentEnrolmentNo }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAdminMsg({ text: data?.error || "Allocation failed.", isError: true });
        return false;
      }
      setAdminMsg({ text: data.message || "Book allotted to student!" });
      await refreshAdminState();
      return true;
    } catch {
      setAdminMsg({ text: "Backend unreachable while allocating book.", isError: true });
      return false;
    }
  };

  const handleQuickRegisterTagBook = async (payload: {
    rfidUid: string;
    title: string;
    author: string;
    category: string;
    shelf: string;
    totalCopies: number;
    iconUrl: string;
    coverSrc: string;
  }): Promise<BookEdition | null> => {
    try {
      const res = await apiFetch("/api/admin/books", {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (res.ok && data.book) {
        if (Array.isArray(data.books)) setBooks(withBookDefaults(data.books));
        setAdminMsg({ text: `Registered tag ${payload.rfidUid} as ${data.book.title}.` });
        return data.book as BookEdition;
      }
      setAdminMsg({ text: data?.error || "Tag registration failed.", isError: true });
    } catch {
      setAdminMsg({ text: "Unable to register tag right now.", isError: true });
    }
    return null;
  };

  const handleStudentRespondAllotment = async (
    allotmentId: string,
    payload: { decision: "consent" | "decline"; pickupSlot?: string; consentAccepted?: boolean }
  ): Promise<boolean> => {
    try {
      const res = await apiFetch(`/api/student/allotments/${allotmentId}/respond`, {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setProfileMsg({ text: data?.error || "Unable to submit response.", isError: true });
        return false;
      }
      setProfileMsg({ text: data.message || "Response saved." });
      await refreshStudentDashboard();
      return true;
    } catch {
      setProfileMsg({ text: "Unable to submit allotment response.", isError: true });
      return false;
    }
  };

  const handleStudentSecureBook = async (book: BookEdition) => {
    const uid = (book.rfidUid || book.qrCode).toUpperCase();
    setSecuringBookUid(uid);
    setProfileMsg(null);
    try {
      const res = await apiFetch("/api/student/books/secure", {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({ rfidUid: uid }),
      });
      const data = await res.json();
      if (!res.ok) {
        setProfileMsg({ text: data?.error || "Unable to secure book copy.", isError: true });
      } else {
        if (Array.isArray(data.books)) {
          setBooks(withBookDefaults(data.books));
          if (selectedBook) {
            const updated = data.books.find((x: BookEdition) => (x.rfidUid || x.qrCode).toUpperCase() === uid);
            if (updated) setSelectedBook(withBookDefaults([updated])[0]);
          }
        }
        setProfileMsg({ text: data.message || `Secured copy of ${book.title}.` });
        await refreshStudentDashboard();
        if (data.allotment) {
          setActiveConsentPopup(data.allotment);
        }
      }
    } catch {
      setProfileMsg({ text: "Backend unreachable while securing book.", isError: true });
    } finally {
      setSecuringBookUid(null);
    }
  };

  const handleUpdateBookStock = async (rfidUid: string, delta: number) => {
    setAdminMsg(null);
    try {
      const res = await apiFetch("/api/admin/books/stock", {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({ rfidUid, delta }),
      });
      const data = await res.json();
      if (res.ok && Array.isArray(data.books)) {
        setBooks(withBookDefaults(data.books));
        setAdminMsg({ text: data.message || `Updated stock for ${rfidUid}.` });
      } else {
        setAdminMsg({ text: data?.error || "Failed to update copy stock.", isError: true });
      }
    } catch {
      setAdminMsg({ text: "Backend unreachable while adjusting stock.", isError: true });
    }
  };

  const handlePayPenalty = async (id: string) => {
    setAdminMsg(null);
    try {
      const res = await apiFetch("/api/admin/penalties/pay", {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({ id }),
      });
      const data = await res.json();
      if (res.ok && Array.isArray(data.penalties)) {
        setPenalties(data.penalties);
        setAdminMsg({ text: "Penalty marked Paid in SQLite." });
        return;
      }
    } catch {
      // Fallback
    }
    setPenalties((prev) => prev.map((p) => (p.id === id ? { ...p, status: "Paid" } : p)));
  };

  const handleWaivePenalty = async (id: string) => {
    setAdminMsg(null);
    try {
      const res = await apiFetch("/api/admin/penalties/waive", {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({ id }),
      });
      const data = await res.json();
      if (res.ok && Array.isArray(data.penalties)) {
        setPenalties(data.penalties);
        setAdminMsg({ text: data.message || "Penalty waived." });
        return;
      }
    } catch {
      // Fallback
    }
    setPenalties((prev) => prev.map((p) => (p.id === id ? { ...p, status: "Waived" } : p)));
  };

  const handleCreateManualFine = async (e: FormEvent) => {
    e.preventDefault();
    const target = fineStudentEnrol || students[0]?.enrolmentNo;
    if (!target) return;
    setAdminMsg(null);
    try {
      const res = await apiFetch("/api/admin/penalties/create", {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({
          enrolmentNo: target,
          bookTitle: fineReason.trim() || "Manual Fine",
          amount: Math.max(1, Number(fineAmount) || 10),
        }),
      });
      const data = await res.json();
      if (res.ok && Array.isArray(data.penalties)) {
        setPenalties(data.penalties);
        setAdminMsg({ text: data.message || "Fine issued." });
        setShowAddFineForm(false);
        return;
      }
      setAdminMsg({ text: data?.error || "Unable to issue fine.", isError: true });
    } catch {
      setAdminMsg({ text: "Backend unreachable while issuing fine.", isError: true });
    }
  };

  const handleAllotmentAction = async (
    id: string,
    action: "force_issue" | "extend" | "cancel"
  ) => {
    setAdminMsg(null);
    try {
      const res = await apiFetch("/api/admin/allotments/action", {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({ id, action, days: settings.loanDays }),
      });
      const data = await res.json();
      setAdminMsg({ text: data?.message || data?.error || "Updated.", isError: !res.ok });
      await refreshAdminState();
    } catch {
      setAdminMsg({ text: "Failed to update allotment.", isError: true });
    }
  };

  const handleSaveBookEdit = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingBook) return;
    setAdminMsg(null);
    try {
      const res = await apiFetch(`/api/admin/books/${encodeURIComponent(editingBook.id)}`, {
        method: "PUT",
        headers: authHeaders(),
        body: JSON.stringify({
          qrCode: editingBook.qrCode || editingBook.rfidUid,
          title: editingBook.title,
          author: editingBook.author,
          category: editingBook.category,
          shelf: editingBook.shelf,
          status: editingBook.status,
        }),
      });
      const data = await res.json();
      if (res.ok && Array.isArray(data.books)) {
        setBooks(withBookDefaults(data.books));
        setAdminMsg({ text: data.message || "Book updated." });
        setEditingBook(null);
      } else {
        setAdminMsg({ text: data?.error || "Update failed.", isError: true });
      }
    } catch {
      setBooks((prev) =>
        prev.map((b) => (b.id === editingBook.id ? editingBook : b))
      );
      setEditingBook(null);
    }
  };

  const handleDeleteBook = async (book: BookEdition) => {
    setAdminMsg(null);
    try {
      const res = await apiFetch(`/api/admin/books/${encodeURIComponent(book.id)}`, {
        method: "DELETE",
        headers: authHeaders(),
      });
      const data = await res.json();
      if (res.ok && Array.isArray(data.books)) {
        setBooks(withBookDefaults(data.books));
        setAdminMsg({ text: data.message || "Book removed." });
      } else {
        setAdminMsg({ text: data?.error || "Cannot remove book.", isError: true });
      }
    } catch {
      setAdminMsg({ text: "Backend unreachable while deleting book.", isError: true });
    }
  };

  const handleSaveStudentEdit = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingStudent) return;
    setAdminMsg(null);
    try {
      const res = await apiFetch(
        `/api/admin/students/${encodeURIComponent(editingStudent.enrolmentNo)}`,
        {
          method: "PUT",
          headers: authHeaders(),
          body: JSON.stringify(editingStudent),
        }
      );
      const data = await res.json();
      if (res.ok && Array.isArray(data.students)) {
        setStudents(data.students);
        setAdminMsg({ text: data.message || "Student updated." });
        setEditingStudent(null);
      } else {
        setAdminMsg({ text: data?.error || "Failed to update student.", isError: true });
      }
    } catch {
      setStudents((prev) =>
        prev.map((s) => (s.enrolmentNo === editingStudent.enrolmentNo ? editingStudent : s))
      );
      setEditingStudent(null);
    }
  };

  const handleResetStudentPin = async (e: FormEvent) => {
    e.preventDefault();
    if (!pinResetTarget) return;
    setAdminMsg(null);
    try {
      const res = await apiFetch("/api/admin/students/reset-passcode", {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({
          enrolmentNo: pinResetTarget.enrolmentNo,
          passcode: newPinValue.trim(),
        }),
      });
      const data = await res.json();
      setAdminMsg({ text: data?.message || data?.error || "Passcode updated.", isError: !res.ok });
      if (res.ok) {
        setPinResetTarget(null);
        setNewPinValue("");
      }
    } catch {
      setAdminMsg({ text: "Failed to reset passcode.", isError: true });
    }
  };

  const handleDeleteStudent = async (stu: StudentMember) => {
    setAdminMsg(null);
    try {
      const res = await apiFetch(`/api/admin/students/${encodeURIComponent(stu.enrolmentNo)}`, {
        method: "DELETE",
        headers: authHeaders(),
      });
      const data = await res.json();
      if (res.ok && Array.isArray(data.students)) {
        setStudents(data.students);
        setAdminMsg({ text: data.message || "Student removed." });
      } else {
        setAdminMsg({ text: data?.error || "Cannot remove student.", isError: true });
      }
    } catch {
      setAdminMsg({ text: "Backend unreachable while deleting student.", isError: true });
    }
  };

  const handleClearDeviceLogs = async () => {
    setAdminMsg(null);
    try {
      const res = await apiFetch("/api/admin/device-logs/clear", {
        method: "POST",
        headers: authHeaders(),
      });
      const data = await res.json();
      if (res.ok) {
        setDeviceLogs([]);
        setAdminMsg({ text: data.message || "Device logs cleared." });
      }
    } catch {
      setDeviceLogs([]);
      setAdminMsg({ text: "Device logs cleared locally." });
    }
  };

  const handleQuickPolicyToggle = async (
    key: "allowSelfSecure" | "maintenanceMode",
    nextVal: boolean
  ) => {
    const nextSettings = { ...settings, [key]: nextVal };
    setSettings(nextSettings);
    setAdminMsg(null);
    try {
      const res = await apiFetch("/api/admin/settings", {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify(nextSettings),
      });
      const data = await res.json();
      if (res.ok && data.settings) setSettings(data.settings);
      setAdminMsg({
        text:
          key === "maintenanceMode"
            ? `Maintenance mode ${nextVal ? "enabled" : "disabled"}.`
            : `Student self-securing ${nextVal ? "enabled" : "paused"}.`,
        isError: !res.ok,
      });
    } catch {
      setAdminMsg({ text: "Policy toggled locally." });
    }
  };

  const handleRunScheduler = async () => {
    setAdminMsg(null);
    try {
      const res = await apiFetch("/api/admin/scheduler/run", {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({ forceSend: true }),
      });
      const data = await res.json();
      setAdminMsg({ text: data.message || "Scheduler sweep finished.", isError: !res.ok });
      await refreshAdminState();
    } catch {
      setAdminMsg({ text: "Scheduler sweep trigger failed.", isError: true });
    }
  };

  const handleClearAdminAlerts = async () => {
    try {
      await apiFetch("/api/admin/alerts/clear", { method: "POST", headers: authHeaders() });
    } catch {
      // Ignore
    }
    setAdminAlerts((prev) => prev.map((a) => ({ ...a, is_read: 1 })));
  };

  const handleNewBookCoverUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") setNewBookCoverSrc(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleNewStuPfpUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") setNewStuAvatarUrl(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleAdminAddBook = async (e: FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    setAdminMsg(null);
    const chosenCover = newBookCoverSrc.trim() || BOOK_COVER_PICTURE_PRESETS[0].url;
    try {
      const res = await apiFetch("/api/admin/books", {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({
          rfidUid: newRfidUid.trim().toUpperCase(),
          title: newTitle.trim(),
          author: newAuthor.trim() || "Faculty Press",
          category: newCategory.trim() || "Core CS",
          shelf: newShelf.trim() || "Rack E1",
          totalCopies: Math.max(1, Number(newTotalCopies) || 6),
          iconUrl: newBookIconUrl,
          coverSrc: chosenCover,
        }),
      });
      const data = await res.json();
      if (res.ok && Array.isArray(data.books)) {
        setBooks(withBookDefaults(data.books));
        setAdminMsg({ text: `Registered RFID tag ${data.book.rfidUid || data.book.qrCode} (${data.book.title}).` });
      } else {
        setAdminMsg({ text: data?.error || "Unable to add book.", isError: true });
      }
    } catch {
      const nextNum = 101 + books.length;
      const rfidUid = newRfidUid.trim().toUpperCase() || `E280-${nextNum}Z`;
      setBooks((prev) => [
        ...prev,
        {
          id: `book-${Date.now()}`,
          qrCode: rfidUid,
          rfidUid,
          title: newTitle.trim(),
          author: newAuthor.trim() || "Faculty Press",
          subtitle: `Available · ${newShelf}`,
          label: rfidUid,
          category: newCategory.trim() || "Core CS",
          shelf: newShelf.trim() || "Rack E1",
          status: "Available",
          totalCopies: Math.max(1, Number(newTotalCopies) || 6),
          availableCopies: Math.max(1, Number(newTotalCopies) || 6),
          demandScore: 88,
          summary: `Added via Admin Portal · Shelved at ${newShelf}.`,
          spineColor: "#1E2A3A",
          textColor: "#FFFFFF",
          coverColor: "#26364A",
          iconUrl: newBookIconUrl,
          cover: { src: chosenCover, alt: newTitle.trim() },
        },
      ]);
      setAdminMsg({ text: `Added ${rfidUid} locally.` });
    }
    setNewRfidUid("");
    setNewTitle("");
    setNewAuthor("");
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
    const stuRfid = newStuRfid.trim().toUpperCase() || `RFID-STU-${newStuEnrol.trim().slice(-4)}`;
    const newStudent: StudentMember = {
      rollNo: newStuRoll.trim(),
      enrolmentNo: newStuEnrol.trim(),
      name: trimmedName,
      qrId: stuRfid,
      rfidUid: stuRfid,
      department: newStuDept.trim() || "Computer Science & Engineering",
      className: newStuClass,
      division: newStuDiv,
      role: newStuRole.trim() || "Registered Student",
      avatarBg: "#192433",
      initials,
      avatarUrl: newStuAvatarUrl || AVATAR_PRESETS[students.length % AVATAR_PRESETS.length].url,
      year: newStuYear,
      semester: newStuSem,
      email: newStuEmail.trim() || `${trimmedName.toLowerCase().replace(/[^a-z0-9]+/g, ".")}@ycp.edu.in`,
      phone: newStuPhone.trim() || "+91 98230 00000",
      college: "YCP College of Engineering",
      status: "Active",
    };
    try {
      const res = await apiFetch("/api/admin/students", {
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
      setAdminMsg({ text: `Created student ${newStudent.name} (${stuRfid}).` });
    } catch {
      setStudents((prev) => [...prev, newStudent]);
      setAdminMsg({ text: `Created student ${newStudent.name} locally.` });
    }
    setNewStuName("");
    setNewStuRoll("");
    setNewStuEnrol("");
    setNewStuRfid("");
    setNewStuEmail("");
    setNewStuPhone("");
  };

  const handleToggleUserStatus = async (enrolmentNo: string) => {
    setAdminMsg(null);
    try {
      const res = await apiFetch("/api/admin/students/status", {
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

  const handleSaveSettings = async (e: FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    setAdminMsg(null);
    try {
      const res = await apiFetch("/api/admin/settings", {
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
      const res = await apiFetch("/api/admin/settings/test", {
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
      const res = await apiFetch("/api/student/alert-request", {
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
      const res = await apiFetch("/api/admin/students/alert-permission", {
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
        <FloatingPolygonsBackground enabled={view === "overview"} />
      </div>
      <div
        ref={scrollProgressRef}
        className="scroll-progress-bar"
        style={{ transform: "scaleX(0)" }}
        aria-hidden="true"
      />

      {/* ── Frosted Liquid Glass Sticky Navbar ── */}
      <header className="site-header" data-liquid-ignore="true">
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
              <img src={logoSvg} alt="Smart Library Logo" className="brand-logo-img" />
            </span>
            <span>
              <span style={{ color: "#ea580c" }}>Smart</span>{" "}
              <span style={{ color: "#2563eb" }}>Library</span>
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
        {view === "overview" && (
          <HangingLamps
            leftOn={leftLampOn}
            rightOn={rightLampOn}
            onToggleLeft={() => setLeftLampOn((v) => !v)}
            onToggleRight={() => setRightLampOn((v) => !v)}
          />
        )}
      </header>

      <main id="top" style={{ flex: 1 }}>
        {/* ══════════════════════ SHELL A: PUBLIC OVERVIEW ══════════════════════ */}
        {view === "overview" && (
          <>
            <section
              className={`hero hero-library-wall ${leftLampOn ? "lamp-left-lit" : ""} ${
                rightLampOn ? "lamp-right-lit" : ""
              }`}
              id="shelf"
            >
              <div className="library-back-wall" aria-hidden="true">
                <div className="wall-moulding-grid">
                  <span className="wall-panel wall-panel-books">
                    <span className="wall-recessed-shelf" style={{ top: "28%" }} />
                    <span className="wall-recessed-shelf" style={{ top: "56%" }} />
                  </span>
                  <span className="wall-panel wall-panel-arch" />
                  <span className="wall-panel wall-panel-books">
                    <span className="wall-recessed-shelf" style={{ top: "28%" }} />
                    <span className="wall-recessed-shelf" style={{ top: "56%" }} />
                  </span>
                </div>
                <div className="wall-light-wash wall-light-wash-left" />
                <div className="wall-light-wash wall-light-wash-right" />
                <div className="wall-wainscot" />
                <div className="library-floor-surface" />
              </div>
              <div className="container" style={{ position: "relative", zIndex: 2 }}>
                <div className="hero-top">
                  <h1 className="hero-title">
                    <span style={{ color: "#ea580c" }}>Smart</span>{" "}
                    <span style={{ color: "#2563eb", fontStyle: "italic" }}>
                      Library
                    </span>
                    .
                  </h1>

                  <div className="tegaki-callout" aria-label="Scan. Borrow. Discover.">
                    <Suspense fallback={<span>Scan. Borrow. Discover.</span>}>
                      <TegakiRenderer />
                    </Suspense>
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
                  <div className="hero-bookshelf-ledge" aria-hidden="true">
                    <div className="bookshelf-top-plane" />
                    <div className="bookshelf-front-edge" />
                    <span className="bookshelf-bracket bookshelf-bracket-left" />
                    <span className="bookshelf-bracket bookshelf-bracket-right" />
                  </div>
                  <ShelfPlanter side="left" />
                  <Suspense fallback={<div className="shelf-loading" aria-hidden="true" />}>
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
                  </Suspense>
                  <ShelfPlanter side="right" />
                </div>

                <div className="metrics-strip tabular-nums">
                  <div className="metric-item">
                    <div className="metric-value">
                      <NumberTicker value={books.length} />
                    </div>
                    <div className="metric-label">QR-tagged library volumes</div>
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
                    <div className="section-kicker">Library Catalogue</div>
                    <h2 className="section-title">Live Rack Availability</h2>
                  </div>
                  <p className="section-desc">Search by title, subject, or QR code.</p>
                </div>

                <div className="search-bar" style={{ padding: 8, borderRadius: 16 }}>
                  <div className="search-input-wrap">
                    <Search size={16} color="var(--dusk-300)" />
                    <input
                      type="text"
                      placeholder="Search books, authors, or QR code..."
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
                        <div
                          className="edition-picture-frame"
                          style={{ backgroundColor: book.coverColor || book.spineColor }}
                        >
                          <img
                            src={book.cover.src}
                            alt={book.cover.alt || book.title}
                            className="edition-cover-img"
                          />
                          <div className="edition-picture-scrim" />
                          {book.iconUrl && (
                            <span className="edition-logo-badge" title={book.category}>
                              <img src={book.iconUrl} alt="" />
                            </span>
                          )}
                          <span
                            className={`status-badge ${
                              book.status === "Available" ? "available" : "issued"
                            }`}
                            style={{ position: "absolute", top: 8, right: 8, zIndex: 2 }}
                          >
                            {book.status}
                          </span>
                        </div>
                        <div className="edition-category">
                          {book.rfidUid || book.qrCode} · {book.category} ·{" "}
                          <strong>
                            {book.availableCopies ?? 6}/{book.totalCopies ?? 6} copies
                          </strong>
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
                    QR Scan → Face Lock &amp; Policy → SQLite → SMTP &amp; SMS Reminders.
                  </p>
                </div>

                <ArchitectureFlow layers={ARCHITECTURE_LAYERS} />
              </div>
            </section>

            {/* ── Standard Library Zones, Rules & Services ── */}
            <section className="section" id="services">
              <div className="container">
                <div className="section-head">
                  <div>
                    <div className="section-kicker">Campus Library Guide</div>
                    <h2 className="section-title">Reading Zones, Hours &amp; Services</h2>
                  </div>
                  <span style={{ fontSize: "0.86rem", color: "var(--dusk-300)", fontWeight: 600 }}>
                    Mon – Sat · 8:00 AM – 8:00 PM
                  </span>
                </div>

                <div className="team-grid">
                  <MagicCard>
                    <div className="team-card-body">
                      <div className="team-pfp-row">
                        <span className="kept-icon-badge blue">
                          <BookOpen size={16} />
                        </span>
                        <div>
                          <div className="team-roll">Quiet Study Wing</div>
                          <h3 className="team-name">Reading Hall</h3>
                        </div>
                      </div>
                      <p style={{ margin: "10px 0 12px", fontSize: "0.82rem", color: "var(--dusk-300)" }}>
                        Silent individual reading desks, power sockets, and campus Wi-Fi across reading bays.
                      </p>
                      <span className="team-role-badge">Ground &amp; First Floor</span>
                    </div>
                  </MagicCard>

                  <MagicCard>
                    <div className="team-card-body">
                      <div className="team-pfp-row">
                        <span className="kept-icon-badge green">
                          <QrCode size={16} />
                        </span>
                        <div>
                          <div className="team-roll">Counter Service</div>
                          <h3 className="team-name">QR Issue &amp; Return</h3>
                        </div>
                      </div>
                      <p style={{ margin: "10px 0 12px", fontSize: "0.82rem", color: "var(--dusk-300)" }}>
                        Scan book QR labels for fast allotment, counter handover, and automated return logs.
                      </p>
                      <span className="team-role-badge">Circulation Desk</span>
                    </div>
                  </MagicCard>

                  <MagicCard>
                    <div className="team-card-body">
                      <div className="team-pfp-row">
                        <span className="kept-icon-badge amber">
                          <Clock size={16} />
                        </span>
                        <div>
                          <div className="team-roll">Borrowing Policy</div>
                          <h3 className="team-name">Loans &amp; Renewals</h3>
                        </div>
                      </div>
                      <p style={{ margin: "10px 0 12px", fontSize: "0.82rem", color: "var(--dusk-300)" }}>
                        Borrow up to {settings.issueLimit} books for {settings.loanDays} days with{" "}
                        {settings.leadDays}-day advance due-date reminders.
                      </p>
                      <span className="team-role-badge">₹{settings.penaltyRate}/day overdue</span>
                    </div>
                  </MagicCard>

                  <MagicCard>
                    <div className="team-card-body">
                      <div className="team-pfp-row">
                        <span className="kept-icon-badge blue">
                          <GraduationCap size={16} />
                        </span>
                        <div>
                          <div className="team-roll">Academic Archive</div>
                          <h3 className="team-name">Reference &amp; Journals</h3>
                        </div>
                      </div>
                      <p style={{ margin: "10px 0 12px", fontSize: "0.82rem", color: "var(--dusk-300)" }}>
                        Curated textbooks, university question banks, IEEE periodicals, and lab manuals by rack.
                      </p>
                      <span className="team-role-badge">Racks A1 – E4</span>
                    </div>
                  </MagicCard>
                </div>

                <div className="mentors-strip">
                  <div className="mentor-card">
                    <span className="kept-icon-badge blue">
                      <QrCode size={16} />
                    </span>
                    <div>
                      <div style={{ fontWeight: 600, fontSize: "0.95rem" }}>Central Circulation Desk</div>
                      <div style={{ fontSize: "0.8rem", color: "var(--dusk-300)" }}>
                        Book QR checkout, returns &amp; clearance
                      </div>
                    </div>
                  </div>
                  <div className="mentor-card">
                    <span className="kept-icon-badge green">
                      <ScanFace size={16} />
                    </span>
                    <div>
                      <div style={{ fontWeight: 600, fontSize: "0.95rem" }}>Face Lock Portal Access</div>
                      <div style={{ fontSize: "0.8rem", color: "var(--dusk-300)" }}>
                        Quick biometric sign-in &amp; student ID card
                      </div>
                    </div>
                  </div>
                  <div className="mentor-card">
                    <span className="kept-icon-badge amber">
                      <Bell size={16} />
                    </span>
                    <div>
                      <div style={{ fontWeight: 600, fontSize: "0.95rem" }}>Due-Date Notifications</div>
                      <div style={{ fontSize: "0.8rem", color: "var(--dusk-300)" }}>
                        Automated email &amp; SMS return alerts
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* ── Bottom Get Started Launch Section ── */}
            <section className="launch-section" id="get-started">
              <div className="container">
                <div className="launch-card liquid-gl-pane">
                  <BorderBeam />
                  <div className="launch-copy">
                    <div className="section-kicker">Launch Campus Library</div>
                    <h2 className="launch-title">
                      Ready to explore with instant{" "}
                      <span style={{ color: "#ea580c", fontStyle: "italic" }}>Smart</span>{" "}
                      <span style={{ color: "#2563eb", fontStyle: "italic" }}>Access</span>
                      ?
                    </h2>
                    <p className="launch-desc">
                      Sign in with Face Lock or your Enrolment ID to consent to allotments, pick
                      your counter pickup slot, and track due dates.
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
                    <img src={logoSvg} alt="YCP Library" />
                  </div>
                  <h2 className="brilliant-auth-title">Sign in</h2>
                  <p className="brilliant-auth-sub">Student QR &amp; Face Lock Library Portal</p>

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

                    <button
                      type="button"
                      className="brilliant-face-btn"
                      onClick={() => setFaceModalMode("verify-student")}
                    >
                      <ScanFace size={16} />
                      <span>Sign in with Face Lock</span>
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
                    Smart Library · CSE (2026–27) Student Card &amp; Alert Access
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
                          <Radio size={15} />
                        </span>
                        <span className="kept-brand-name">YCP Library</span>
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
                      onClick={() => {
                        const pending = allotments.find((a) => a.state === "Allotted");
                        if (pending) setActiveConsentPopup(pending);
                        else setStudentTab("allotments");
                      }}
                    >
                      <Bell size={15} />
                      <span>
                        {allotments.some((a) => a.state === "Allotted")
                          ? "Respond to Allotment"
                          : "My Allotments"}
                      </span>
                    </button>

                    <button
                      type="button"
                      className={`admin-nav-btn ${studentTab === "allotments" ? "active" : ""}`}
                      onClick={() => setStudentTab("allotments")}
                    >
                      <span className="kept-nav-left">
                        <Radio size={16} />
                        <span>My Allotments</span>
                      </span>
                      <span className="kept-nav-pill blue">
                        {allotments.filter((a) => a.state === "Allotted").length}
                      </span>
                    </button>

                    <button
                      type="button"
                      className={`admin-nav-btn ${studentTab === "issued" ? "active" : ""}`}
                      onClick={() => setStudentTab("issued")}
                    >
                      <span className="kept-nav-left">
                        <BookOpen size={16} />
                        <span>Issued &amp; Due Dates</span>
                      </span>
                      <span className="kept-nav-pill">
                        {
                          allotments.filter(
                            (a) => a.state === "Issued" || a.state === "Consented"
                          ).length
                        }
                      </span>
                    </button>

                    <button
                      type="button"
                      className={`admin-nav-btn ${studentTab === "penalties" ? "active" : ""}`}
                      onClick={() => setStudentTab("penalties")}
                    >
                      <span className="kept-nav-left">
                        <AlertTriangle size={16} />
                        <span>Penalties</span>
                      </span>
                      <span className="kept-nav-pill">
                        ₹
                        {penalties
                          .filter((p) => p.status === "Unpaid")
                          .reduce((s, p) => s + p.amount, 0)}
                      </span>
                    </button>

                    <button
                      type="button"
                      className={`admin-nav-btn ${studentTab === "history" ? "active" : ""}`}
                      onClick={() => setStudentTab("history")}
                    >
                      <span className="kept-nav-left">
                        <Clock size={16} />
                        <span>History</span>
                      </span>
                      <span className="kept-nav-pill">{transactions.length}</span>
                    </button>

                    <button
                      type="button"
                      className={`admin-nav-btn ${studentTab === "recommendations" ? "active" : ""}`}
                      onClick={() => setStudentTab("recommendations")}
                    >
                      <span className="kept-nav-left">
                        <Sparkles size={16} />
                        <span>Book Picks</span>
                      </span>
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
                        <Mail size={16} />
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
                        <span>YCP Library</span>
                        <span>&gt;</span>
                        <strong>
                          {studentTab === "allotments" && "My Allotments"}
                          {studentTab === "issued" && "Issued Books & Due Dates"}
                          {studentTab === "penalties" && "Penalties"}
                          {studentTab === "history" && "History"}
                          {studentTab === "profile" && "Student Profile & PFP"}
                          {studentTab === "recommendations" && "Book Discovery"}
                          {studentTab === "alerts" && "Gmail Alerts & Consent"}
                        </strong>
                      </div>
                      <div className="kept-header-right">
                        <span className="kept-date-pill">
                          <GraduationCap size={13} />
                          PRN {loggedStudent.enrolmentNo}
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
                            {(profileDraft || loggedStudent).className || "TY"}-
                            {(profileDraft || loggedStudent).division || "B"} ·{" "}
                            {(profileDraft || loggedStudent).semester || "Semester 6"} · Loan policy:{" "}
                            {settings.loanDays} days (₹{settings.penaltyRate}/day overdue)
                          </p>
                        </div>
                        <div className="kept-welcome-actions">
                          <span className="kept-date-pill">
                            <Calendar size={14} />
                            Academic 2026–27
                          </span>
                          <button
                            type="button"
                            className="brutal-btn mint"
                            onClick={() => setShowStudentCardModal(true)}
                          >
                            <Eye size={14} />
                            <span>Student Card</span>
                          </button>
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
                            <span className="kept-kpi-label">Pending Allotments</span>
                            <span className="kept-icon-badge blue">
                              <Radio size={15} />
                            </span>
                          </div>
                          <div className="kept-kpi-value">
                            {allotments.filter((a) => a.state === "Allotted").length}
                            <span className="kept-num-muted"> awaiting consent</span>
                          </div>
                          <div className="kept-trend-row">
                            <span className="kept-trend-pill blue">
                              {allotments.filter((a) => a.state === "Consented").length} consented
                            </span>
                            <span>{settings.consentTimeoutHours}h expiry window</span>
                          </div>
                        </div>

                        <div className="kept-card">
                          <div className="kept-kpi-top">
                            <span className="kept-kpi-label">Issued Books</span>
                            <span className="kept-icon-badge green">
                              <BookOpen size={15} />
                            </span>
                          </div>
                          <div className="kept-kpi-value">
                            {allotments.filter((a) => a.state === "Issued").length}
                            <span className="kept-num-muted">/{settings.issueLimit} limit</span>
                          </div>
                          <div className="kept-trend-row">
                            <span className="kept-trend-pill green">
                              {settings.loanDays}-day loan
                            </span>
                            <span>RFID counter verified</span>
                          </div>
                        </div>

                        <div className="kept-card">
                          <div className="kept-kpi-top">
                            <span className="kept-kpi-label">My Unpaid Penalties</span>
                            <span className="kept-icon-badge amber">
                              <AlertTriangle size={15} />
                            </span>
                          </div>
                          <div className="kept-kpi-value">
                            ₹
                            {penalties
                              .filter((p) => p.status === "Unpaid")
                              .reduce((s, p) => s + p.amount, 0)}
                            <span className="kept-num-muted">.00</span>
                          </div>
                          <div className="kept-trend-row">
                            <span className="kept-trend-pill amber">₹{settings.penaltyRate}/day</span>
                            <span>after due date</span>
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

                      {studentTab === "allotments" && (
                        <div>
                          {allotments.some((a) => a.state === "Allotted") && (
                            <div
                              className="kept-card"
                              style={{
                                marginBottom: 18,
                                background: "#fffbeb",
                                borderColor: "#fde68a",
                                display: "flex",
                                flexWrap: "wrap",
                                alignItems: "center",
                                justifyContent: "space-between",
                                gap: 12,
                              }}
                            >
                              <div>
                                <strong style={{ color: "#92400e", fontSize: "0.96rem" }}>
                                  Action Required: You have a pending book allotment!
                                </strong>
                                <div style={{ fontSize: "0.82rem", color: "#78350f" }}>
                                  Respond Yes / No within {settings.consentTimeoutHours} hours to pick
                                  your collection slot or release the book.
                                </div>
                              </div>
                              <button
                                type="button"
                                className="kept-primary-black-btn inline"
                                onClick={() =>
                                  setActiveConsentPopup(
                                    allotments.find((a) => a.state === "Allotted") || null
                                  )
                                }
                              >
                                Open Allotment Prompt
                              </button>
                            </div>
                          )}

                          <div className="kept-bento-row">
                            <KeptActivityChart
                              title="My Borrowing & Consent Activity"
                              subtitle="RFID allotments consented vs counter returns"
                              headlineValue={`${allotments.length}`}
                              headlineSuffix=" allotments"
                              primaryLegend="Consented / Issued"
                              secondaryLegend="Returned"
                              activeCountPrimary={
                                allotments.filter(
                                  (a) => a.state === "Issued" || a.state === "Consented"
                                ).length + 6
                              }
                              activeCountSecondary={
                                allotments.filter((a) => a.state === "Returned").length + 3
                              }
                            />
                            <KeptTickMeter
                              title="Issue Eligibility Health"
                              subtitle={`Issue limit ${settings.issueLimit} books · ${settings.leadDays}d email reminder`}
                              percentLabel={`${Math.max(
                                0,
                                Math.round(
                                  ((settings.issueLimit -
                                    allotments.filter(
                                      (a) =>
                                        a.state === "Allotted" ||
                                        a.state === "Consented" ||
                                        a.state === "Issued"
                                    ).length) /
                                    Math.max(1, settings.issueLimit)) *
                                    100
                                )
                              )}%`}
                              percentValue={Math.max(
                                0,
                                Math.round(
                                  ((settings.issueLimit -
                                    allotments.filter(
                                      (a) =>
                                        a.state === "Allotted" ||
                                        a.state === "Consented" ||
                                        a.state === "Issued"
                                    ).length) /
                                    Math.max(1, settings.issueLimit)) *
                                    100
                                )
                              )}
                              leftNote={`${
                                allotments.filter(
                                  (a) =>
                                    a.state === "Allotted" ||
                                    a.state === "Consented" ||
                                    a.state === "Issued"
                                ).length
                              } of ${settings.issueLimit} slots used`}
                              rightNote={`SMTP: ${settings.gmail.enabled ? "On" : "Off"}`}
                              calloutAvatar={(profileDraft || loggedStudent).avatarUrl}
                              calloutTitle="2-Day Auto Reminder & Pickup Confirmation"
                              calloutBody={`Confirmations dispatch automatically via SMTP to ${loggedStudent.email}.`}
                            />
                          </div>

                          <div className="admin-table-wrap">
                            <table className="admin-table">
                              <thead>
                                <tr>
                                  <th>Book &amp; RFID UID</th>
                                  <th>State</th>
                                  <th>Pickup Slot / Consent</th>
                                  <th>Expires / Due</th>
                                  <th>Action</th>
                                </tr>
                              </thead>
                              <tbody>
                                {allotments.length === 0 ? (
                                  <tr>
                                    <td colSpan={5} style={{ color: "#6b7280", textAlign: "center" }}>
                                      No allotments assigned yet. Ask Librarian at the QR counter.
                                    </td>
                                  </tr>
                                ) : (
                                  allotments.map((alt) => (
                                    <tr key={alt.id}>
                                      <td>
                                        <strong>{alt.book_title}</strong>
                                        <div style={{ fontSize: "0.75rem", color: "#6b7280" }}>
                                          <code className="font-mono">{alt.book_rfid_uid}</code>
                                        </div>
                                      </td>
                                      <td>
                                        <span className={`status-badge ${alt.state.toLowerCase()}`}>
                                          {alt.state}
                                        </span>
                                      </td>
                                      <td>
                                        <div>{alt.pickup_slot || "—"}</div>
                                        {alt.consent_at && (
                                          <div style={{ fontSize: "0.72rem", color: "#059669" }}>
                                            Consented {alt.consent_at.slice(0, 16).replace("T", " ")}
                                          </div>
                                        )}
                                      </td>
                                      <td>
                                        {alt.state === "Issued" && alt.due_at
                                          ? `Due ${alt.due_at.slice(0, 10)}`
                                          : alt.state === "Allotted"
                                            ? `Expires ${alt.expires_at.slice(0, 16).replace("T", " ")}`
                                            : "—"}
                                      </td>
                                      <td>
                                        {alt.state === "Allotted" ? (
                                          <button
                                            type="button"
                                            className="kept-primary-black-btn inline"
                                            style={{ height: 30, fontSize: "0.76rem", padding: "0 10px" }}
                                            onClick={() => setActiveConsentPopup(alt)}
                                          >
                                            Yes / No Prompt
                                          </button>
                                        ) : alt.state === "Consented" ? (
                                          <span style={{ fontSize: "0.76rem", color: "#1d4ed8" }}>
                                            Tap RFID at Counter
                                          </span>
                                        ) : (
                                          <span style={{ fontSize: "0.76rem", color: "#6b7280" }}>
                                            —
                                          </span>
                                        )}
                                      </td>
                                    </tr>
                                  ))
                                )}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      )}

                      {studentTab === "issued" && (
                        <div className="admin-table-wrap">
                          <table className="admin-table">
                            <thead>
                              <tr>
                                <th>Book Title &amp; Tag</th>
                                <th>Status</th>
                                <th>Pickup Slot</th>
                                <th>Issued On</th>
                                <th>Due Date</th>
                                <th>Penalty Rate</th>
                              </tr>
                            </thead>
                            <tbody>
                              {allotments
                                .filter((a) => a.state === "Issued" || a.state === "Consented")
                                .map((a) => (
                                  <tr key={a.id}>
                                    <td>
                                      <strong>{a.book_title}</strong>
                                      <div style={{ fontSize: "0.74rem", color: "#6b7280" }}>
                                        <code className="font-mono">{a.book_rfid_uid}</code>
                                      </div>
                                    </td>
                                    <td>
                                      <span className={`status-badge ${a.state.toLowerCase()}`}>
                                        {a.state}
                                      </span>
                                    </td>
                                    <td>{a.pickup_slot || "—"}</td>
                                    <td>{a.issued_at ? a.issued_at.slice(0, 10) : "Awaiting handover"}</td>
                                    <td>
                                      <strong>{a.due_at ? a.due_at.slice(0, 10) : `${a.loan_days}d after handover`}</strong>
                                    </td>
                                    <td>₹{a.penalty_rate}/day</td>
                                  </tr>
                                ))}
                              {allotments.filter((a) => a.state === "Issued" || a.state === "Consented")
                                .length === 0 && (
                                <tr>
                                  <td colSpan={6} style={{ textAlign: "center", color: "#6b7280" }}>
                                    No active issued or consented books right now.
                                  </td>
                                </tr>
                              )}
                            </tbody>
                          </table>
                        </div>
                      )}

                      {studentTab === "penalties" && (
                        <div className="admin-table-wrap">
                          <table className="admin-table">
                            <thead>
                              <tr>
                                <th>Book &amp; RFID Tag</th>
                                <th>Days Overdue</th>
                                <th>Amount</th>
                                <th>Status</th>
                                <th>Recorded</th>
                              </tr>
                            </thead>
                            <tbody>
                              {penalties.length === 0 ? (
                                <tr>
                                  <td colSpan={5} style={{ textAlign: "center", color: "#059669" }}>
                                    Zero penalties on record. Keep returning books on time!
                                  </td>
                                </tr>
                              ) : (
                                penalties.map((p) => (
                                  <tr key={p.id}>
                                    <td>
                                      <strong>{p.book_title}</strong>
                                      <div style={{ fontSize: "0.74rem", color: "#6b7280" }}>
                                        <code className="font-mono">{p.book_rfid_uid}</code>
                                      </div>
                                    </td>
                                    <td>{p.days_overdue} days</td>
                                    <td>
                                      <strong>₹{p.amount}</strong>
                                    </td>
                                    <td>
                                      <span
                                        className={`status-badge ${
                                          p.status === "Paid" ? "available" : "issued"
                                        }`}
                                      >
                                        {p.status}
                                      </span>
                                    </td>
                                    <td>{p.created_at.slice(0, 16).replace("T", " ")}</td>
                                  </tr>
                                ))
                              )}
                            </tbody>
                          </table>
                        </div>
                      )}

                      {studentTab === "history" && (
                        <div className="admin-table-wrap">
                          <table className="admin-table">
                            <thead>
                              <tr>
                                <th>Action</th>
                                <th>Book Tag</th>
                                <th>Detail</th>
                                <th>Penalty</th>
                                <th>Timestamp</th>
                              </tr>
                            </thead>
                            <tbody>
                              {transactions.length === 0 ? (
                                <tr>
                                  <td colSpan={5} style={{ textAlign: "center", color: "#6b7280" }}>
                                    No library transactions logged yet.
                                  </td>
                                </tr>
                              ) : (
                                transactions.map((t) => (
                                  <tr key={t.id}>
                                    <td>
                                      <code className="font-mono">{t.mode}</code>
                                    </td>
                                    <td>
                                      <strong>{t.book_title}</strong>
                                      <div style={{ fontSize: "0.74rem", color: "#6b7280" }}>
                                        {t.book_rfid_uid}
                                      </div>
                                    </td>
                                    <td>{t.detail}</td>
                                    <td>₹{t.penalty_amount}</td>
                                    <td>{t.created_at.slice(0, 16).replace("T", " ")}</td>
                                  </tr>
                                ))
                              )}
                            </tbody>
                          </table>
                        </div>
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
                              <button
                                type="button"
                                className="kept-primary-black-btn inline"
                                style={{ height: 34, fontSize: "0.78rem" }}
                                onClick={() => setAvatarPickerTarget("student-profile")}
                              >
                                <Sparkles size={13} />
                                <span>Choose Avatar</span>
                              </button>
                              <label className="pfp-upload-label">
                                <Camera size={13} />
                                <span>Upload Local PFP</span>
                                <input
                                  type="file"
                                  accept="image/*"
                                  style={{ display: "none" }}
                                  onChange={handlePfpFileChange}
                                />
                              </label>
                              <button
                                type="button"
                                className="brutal-btn mint"
                                style={{ height: 34, padding: "0 12px", fontSize: "0.78rem" }}
                                onClick={() => setShowStudentCardModal(true)}
                              >
                                <Eye size={13} />
                                <span>View Student Card</span>
                              </button>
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

                      <div className="kept-card" style={{ marginBottom: 18 }}>
                        <div className="kept-card-head" style={{ marginBottom: 0, alignItems: "center" }}>
                          <div>
                            <h3 className="kept-card-title" style={{ display: "flex", alignItems: "center", gap: 8 }}>
                              <ScanFace size={17} color="#2563eb" />
                              <span>Face Lock Biometric Sign-In</span>
                              <span
                                className={`alert-verify-pill ${
                                  profileDraft.faceEnabled ? "verified" : "pending"
                                }`}
                              >
                                {profileDraft.faceEnabled ? "Enrolled & Active" : "Not Enrolled"}
                              </span>
                            </h3>
                            <p className="kept-card-sub">
                              Use your webcam to sign in without typing your PRN or passcode.
                            </p>
                          </div>
                          <div className="admin-action-cluster">
                            <button
                              type="button"
                              className="kept-primary-black-btn inline"
                              onClick={() => setFaceModalMode("enroll-student")}
                            >
                              <ScanFace size={14} />
                              <span>{profileDraft.faceEnabled ? "Update Face Lock" : "Enroll Face Lock"}</span>
                            </button>
                            {profileDraft.faceEnabled && (
                              <button
                                type="button"
                                className="admin-danger-btn"
                                onClick={() => void handleDisableStudentFaceLock()}
                              >
                                Disable
                              </button>
                            )}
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
                              { title: "RFID Counter Pro", level: "Verified" },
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
                        .map((book) => {
                          const uid = (book.rfidUid || book.qrCode).toUpperCase();
                          const avail = book.availableCopies ?? (book.status === "Available" ? 1 : 0);
                          const total = book.totalCopies ?? Math.max(avail, 1);
                          const alreadyHeld = allotments.some(
                            (a) =>
                              a.book_rfid_uid.toUpperCase() === uid &&
                              (a.state === "Allotted" || a.state === "Consented" || a.state === "Issued")
                          );
                          return (
                          <div key={book.id} className="book-pick-card">
                            <div
                              className="book-pick-cover"
                              style={{ backgroundColor: book.coverColor || book.spineColor }}
                            >
                              <img src={book.cover.src} alt={book.cover.alt || book.title} />
                              <div className="book-pick-cover-scrim" />
                              {book.iconUrl && (
                                <span className="book-pick-icon-badge" title={book.category}>
                                  <img src={book.iconUrl} alt="" />
                                </span>
                              )}
                              <span className="book-pick-qr-tag">{book.rfidUid || book.qrCode}</span>
                            </div>

                            <div className="book-pick-body">
                              <div className="book-pick-top">
                                <span className="book-pick-cat">{book.category}</span>
                                <span
                                  className={`status-badge ${avail > 0 ? "available" : "issued"}`}
                                >
                                  {avail}/{total} Copies
                                </span>
                              </div>
                              <h3 className="book-pick-title">{book.title}</h3>
                              <div className="book-pick-author">by {book.author}</div>
                              <p className="book-pick-summary">{book.summary}</p>
                              <div className="book-pick-match-row tabular-nums">
                                <span>Match {book.demandScore}%</span>
                                <div className="book-pick-bar">
                                  <span style={{ width: `${book.demandScore}%` }} />
                                </div>
                              </div>
                              <div className="book-pick-foot" style={{ alignItems: "center", gap: 8 }}>
                                <span>Shelf: {book.shelf}</span>
                                <button
                                  type="button"
                                  className="kept-primary-black-btn inline"
                                  style={{
                                    padding: "6px 12px",
                                    fontSize: "0.75rem",
                                    opacity: avail <= 0 || alreadyHeld || securingBookUid === uid ? 0.5 : 1,
                                  }}
                                  disabled={avail <= 0 || alreadyHeld || securingBookUid === uid}
                                  onClick={() => void handleStudentSecureBook(book)}
                                >
                                  {securingBookUid === uid
                                    ? "Securing..."
                                    : alreadyHeld
                                      ? "Secured / Active"
                                      : avail <= 0
                                        ? "Out of Stock"
                                        : "Secure Copy (-1 DB)"}
                                </button>
                              </div>
                            </div>
                          </div>
                          );
                        })}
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
                    <img src={logoSvg} alt="YCP Library Admin" />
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

                    <button
                      type="button"
                      className="brilliant-face-btn"
                      onClick={() => setFaceModalMode("verify-admin")}
                    >
                      <ScanFace size={16} />
                      <span>Unlock with Face Lock</span>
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
                        <span className="kept-brand-name">YCP Library</span>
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
                      onClick={() => {
                        setQrScanMode("intake");
                        setShowQrScannerModal(true);
                      }}
                    >
                      <QrCode size={15} />
                      <span>Scan Book QR</span>
                    </button>

                    <div className="admin-sidebar-label" style={{ paddingTop: 4 }}>
                      Workspace
                    </div>
                    <button
                      type="button"
                      className={`admin-nav-btn ${adminTab === "dashboard" ? "active" : ""}`}
                      onClick={() => setAdminTab("dashboard")}
                    >
                      <span className="kept-nav-left">
                        <Activity size={16} />
                        <span>Overview</span>
                      </span>
                      <span className="kept-nav-pill">{stateCounts.issued}</span>
                    </button>

                    <button
                      type="button"
                      className={`admin-nav-btn ${adminTab === "allotments" ? "active" : ""}`}
                      onClick={() => setAdminTab("allotments")}
                    >
                      <span className="kept-nav-left">
                        <ArrowLeftRight size={16} />
                        <span>Allotments</span>
                      </span>
                      <span className="kept-nav-pill blue">
                        {allotments.filter((a) => a.state === "Allotted" || a.state === "Consented").length}
                      </span>
                    </button>

                    <button
                      type="button"
                      className={`admin-nav-btn ${adminTab === "books" ? "active" : ""}`}
                      onClick={() => setAdminTab("books")}
                    >
                      <span className="kept-nav-left">
                        <BookOpen size={16} />
                        <span>Catalog</span>
                      </span>
                      <span className="kept-nav-pill">{books.length}</span>
                    </button>

                    <button
                      type="button"
                      className={`admin-nav-btn ${adminTab === "students" ? "active" : ""}`}
                      onClick={() => setAdminTab("students")}
                    >
                      <span className="kept-nav-left">
                        <Users size={16} />
                        <span>Students</span>
                      </span>
                      <span className="kept-nav-pill">{students.length}</span>
                    </button>

                    <div className="kept-sidebar-divider" />
                    <div className="admin-sidebar-label">Finance &amp; Control</div>

                    <button
                      type="button"
                      className={`admin-nav-btn ${adminTab === "ledger" ? "active" : ""}`}
                      onClick={() => setAdminTab("ledger")}
                    >
                      <span className="kept-nav-left">
                        <AlertTriangle size={16} />
                        <span>Ledger &amp; Fines</span>
                      </span>
                      <span className="kept-nav-pill">₹{totalPendingPenalty}</span>
                    </button>

                    <button
                      type="button"
                      className={`admin-nav-btn ${adminTab === "system" ? "active" : ""}`}
                      onClick={() => setAdminTab("system")}
                    >
                      <span className="kept-nav-left">
                        <Settings size={16} />
                        <span>System &amp; Hardware</span>
                      </span>
                      <span className="kept-nav-pill">
                        {settings.maintenanceMode ? "Paused" : `${settings.loanDays}d`}
                      </span>
                    </button>
                  </aside>

                  <div className="kept-main">
                    <div className="kept-header-bar">
                      <div className="kept-breadcrumb">
                        <span>YCP Library</span>
                        <span>&gt;</span>
                        <strong>
                          {adminTab === "dashboard" && "Overview"}
                          {adminTab === "allotments" && "Allotments & Circulation"}
                          {adminTab === "books" && "Catalog & Inventory"}
                          {adminTab === "students" && "Students & Access Control"}
                          {adminTab === "ledger" && "Ledger & Fines"}
                          {adminTab === "system" && "System, Hardware & Policy"}
                        </strong>
                      </div>
                      <div className="kept-header-right">
                        <button
                          type="button"
                          className="admin-mini-btn tap-feedback"
                          onClick={() => void handleRunScheduler()}
                        >
                          <RefreshCw size={13} /> Run Scheduler
                        </button>
                        <span className="kept-date-pill">
                          <ShieldCheck size={13} />
                          Full Admin Access
                        </span>
                      </div>
                    </div>

                    <div className="kept-content">
                      <div className="kept-welcome-row">
                        <div>
                          <h1 className="kept-welcome-title">Admin Console</h1>
                          <p className="kept-welcome-sub">
                            {stateCounts.available} Available · {stateCounts.allotted} Allotted ·{" "}
                            {stateCounts.consented} Consented · {stateCounts.issued} Issued
                          </p>
                        </div>
                        <div className="kept-welcome-actions">
                          <span className="kept-date-pill">
                            <Calendar size={14} />
                            Loan {settings.loanDays}d · Limit {settings.issueLimit}
                          </span>
                          <button
                            type="button"
                            className="kept-primary-black-btn inline"
                            onClick={() => {
                              setQrScanMode("intake");
                              setShowQrScannerModal(true);
                            }}
                          >
                            <QrCode size={14} />
                            <span>QR Counter Scanner</span>
                          </button>
                        </div>
                      </div>

                      <div className="kept-kpi-grid-3 tabular-nums">
                        <div className="kept-card">
                          <div className="kept-kpi-top">
                            <span className="kept-kpi-label">Available / Allotted</span>
                            <span className="kept-icon-badge blue">
                              <BookOpen size={15} />
                            </span>
                          </div>
                          <div className="kept-kpi-value">
                            {stateCounts.available}
                            <span className="kept-num-muted"> / {stateCounts.allotted} pending</span>
                          </div>
                          <div className="kept-trend-row">
                            <span className="kept-trend-pill blue">
                              {stateCounts.consented} consented
                            </span>
                            <span>{stateCounts.declined} declined · {stateCounts.expired} expired</span>
                          </div>
                        </div>

                        <div className="kept-card">
                          <div className="kept-kpi-top">
                            <span className="kept-kpi-label">Issued &amp; Handovers</span>
                            <span className="kept-icon-badge green">
                              <Radio size={15} />
                            </span>
                          </div>
                          <div className="kept-kpi-value">
                            {stateCounts.issued}
                            <span className="kept-num-muted">/{books.length} books</span>
                          </div>
                          <div className="kept-trend-row">
                            <span className="kept-trend-pill green">
                              {students.length} RFID students
                            </span>
                            <span>{overdueAllotments.length} overdue now</span>
                          </div>
                        </div>

                        <div className="kept-card">
                          <div className="kept-kpi-top">
                            <span className="kept-kpi-label">Unpaid Overdue Fines</span>
                            <span className="kept-icon-badge amber">
                              <AlertTriangle size={15} />
                            </span>
                          </div>
                          <div className="kept-kpi-value">
                            ₹{totalPendingPenalty}
                            <span className="kept-num-muted">.00</span>
                          </div>
                          <div className="kept-trend-row">
                            <span className="kept-trend-pill amber">₹{settings.penaltyRate}/day rate</span>
                            <span>{deviceLogs.length} QR scans</span>
                          </div>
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

                      {adminTab === "dashboard" && (
                        <div>
                          {adminAlerts.some((a) => !a.is_read) && (
                            <div
                              className="kept-card"
                              style={{
                                marginBottom: 18,
                                background: "#fffbeb",
                                borderColor: "#fde68a",
                              }}
                            >
                              <div
                                style={{
                                  display: "flex",
                                  justifyContent: "space-between",
                                  alignItems: "center",
                                  marginBottom: 8,
                                }}
                              >
                                <strong style={{ color: "#92400e", fontSize: "0.94rem" }}>
                                  Admin Alerts ({adminAlerts.filter((a) => !a.is_read).length} unread ·
                                  Declined / Expired)
                                </strong>
                                <button
                                  type="button"
                                  className="admin-mini-btn"
                                  onClick={() => void handleClearAdminAlerts()}
                                >
                                  Dismiss All
                                </button>
                              </div>
                              <div className="log-list">
                                {adminAlerts
                                  .filter((a) => !a.is_read)
                                  .slice(0, 4)
                                  .map((alr) => (
                                    <div key={alr.id} className="log-item">
                                      <strong>{alr.title}</strong>
                                      <div className="log-detail">{alr.message}</div>
                                    </div>
                                  ))}
                              </div>
                            </div>
                          )}

                          <div className="kept-bento-row">
                            <KeptActivityChart
                              title="QR Circulation Activity"
                              subtitle="QR intakes & handovers vs returned books"
                              headlineValue={`${transactions.length}`}
                              headlineSuffix=" transactions"
                              primaryLegend="Allotted & Issued"
                              secondaryLegend="Returned"
                              activeCountPrimary={
                                stateCounts.allotted + stateCounts.consented + stateCounts.issued + 8
                              }
                              activeCountSecondary={
                                allotments.filter((a) => a.state === "Returned").length + 4
                              }
                            />
                            <KeptTickMeter
                              title="Catalog Availability"
                              subtitle={`${stateCounts.available} of ${books.length} RFID tags ready`}
                              percentLabel={`${Math.round((stateCounts.available / Math.max(1, books.length)) * 100)}%`}
                              percentValue={Math.round(
                                (stateCounts.available / Math.max(1, books.length)) * 100
                              )}
                              leftNote={`${overdueAllotments.length} overdue · ${stateCounts.consented} consented`}
                              rightNote={`Timeout ${settings.consentTimeoutHours}h`}
                              calloutAvatar={PROJECT_TEAM[0]?.avatarUrl}
                              calloutTitle="Live QR & Face Lock Active"
                              calloutBody="Scan book QR labels to allot, handover, or return books; manage Face Lock access across the system."
                            />
                          </div>

                          <div className="kept-card">
                            <h3 className="kept-card-title" style={{ marginBottom: 10 }}>
                              Overdue Books List ({overdueAllotments.length})
                            </h3>
                            <div className="admin-table-wrap">
                              <table className="admin-table">
                                <thead>
                                  <tr>
                                    <th>Book &amp; RFID</th>
                                    <th>Student</th>
                                    <th>Due Date</th>
                                    <th>Days Late</th>
                                    <th>Return Scan</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {overdueAllotments.length === 0 ? (
                                    <tr>
                                      <td colSpan={5} style={{ textAlign: "center", color: "#059669" }}>
                                        No overdue issued books right now.
                                      </td>
                                    </tr>
                                  ) : (
                                    overdueAllotments.map((o) => (
                                      <tr key={o.id}>
                                        <td>
                                          <strong>{o.book_title}</strong> ({o.book_rfid_uid})
                                        </td>
                                        <td>{o.student_name}</td>
                                        <td>{o.due_at?.slice(0, 10)}</td>
                                        <td>{o.daysOverdue || 1} days</td>
                                        <td>
                                          <button
                                            type="button"
                                            className="admin-mini-btn"
                                            onClick={() =>
                                              void handleQrScan({
                                                qrCode: o.book_rfid_uid,
                                                mode: "return",
                                                overdueDays: o.daysOverdue || 1,
                                              })
                                            }
                                          >
                                            QR Return
                                          </button>
                                        </td>
                                      </tr>
                                    ))
                                  )}
                                </tbody>
                              </table>
                            </div>
                          </div>
                        </div>
                      )}

                      {adminTab === "allotments" && (
                        <div>
                          <div
                            className="kept-card"
                            style={{
                              marginBottom: 16,
                              padding: "12px 16px",
                              display: "flex",
                              flexWrap: "wrap",
                              alignItems: "center",
                              justifyContent: "space-between",
                              gap: 10,
                            }}
                          >
                            <div className="mode-pills" style={{ marginBottom: 0 }}>
                              {(
                                [
                                  "All",
                                  "Allotted",
                                  "Consented",
                                  "Issued",
                                  "Returned",
                                  "Declined",
                                  "Expired",
                                ] as const
                              ).map((st) => (
                                <button
                                  key={st}
                                  type="button"
                                  className={`mode-pill ${allotFilter === st ? "active" : ""}`}
                                  onClick={() => setAllotFilter(st)}
                                >
                                  <span>{st}</span>
                                </button>
                              ))}
                            </div>
                            <button
                              type="button"
                              className="kept-primary-black-btn inline"
                              onClick={() => {
                                setQrScanMode("intake");
                                setShowQrScannerModal(true);
                              }}
                            >
                              <QrCode size={14} /> Scan QR &amp; Allocate
                            </button>
                          </div>

                          <div className="admin-table-wrap">
                            <table className="admin-table">
                              <thead>
                                <tr>
                                  <th>Book &amp; Tag</th>
                                  <th>Student (Dept / Div)</th>
                                  <th>State</th>
                                  <th>Pickup Slot &amp; Consent</th>
                                  <th>Counter Action</th>
                                </tr>
                              </thead>
                              <tbody>
                                {allotments
                                  .filter((a) => allotFilter === "All" || a.state === allotFilter)
                                  .map((a) => (
                                    <tr key={a.id}>
                                      <td>
                                        <strong>{a.book_title}</strong>
                                        <div style={{ fontSize: "0.74rem", color: "#6b7280" }}>
                                          <code className="font-mono">{a.book_rfid_uid}</code>
                                        </div>
                                      </td>
                                      <td>
                                        <strong>{a.student_name}</strong>
                                        <div style={{ fontSize: "0.74rem", color: "#6b7280" }}>
                                          {a.class_name}-{a.division} ·{" "}
                                          <code className="font-mono">{a.student_rfid_uid}</code>
                                        </div>
                                      </td>
                                      <td>
                                        <span className={`status-badge ${a.state.toLowerCase()}`}>
                                          {a.state}
                                        </span>
                                      </td>
                                      <td>
                                        <div>{a.pickup_slot || "Awaiting slot"}</div>
                                        <div style={{ fontSize: "0.72rem", color: "#6b7280" }}>
                                          {a.consent_at
                                            ? `Consented ${a.consent_at.slice(0, 16).replace("T", " ")}`
                                            : a.due_at
                                              ? `Due ${a.due_at.slice(0, 10)}`
                                              : `Expires ${a.expires_at.slice(0, 16).replace("T", " ")}`}
                                        </div>
                                      </td>
                                      <td>
                                        <div className="admin-action-cluster">
                                          {a.state === "Consented" && (
                                            <button
                                              type="button"
                                              className="kept-primary-black-btn inline"
                                              style={{ height: 30, fontSize: "0.74rem", padding: "0 10px" }}
                                              onClick={() =>
                                                void handleQrScan({
                                                  qrCode: a.book_rfid_uid,
                                                  studentEnrolmentNo: a.student_enrolment_no,
                                                  studentUid: a.student_rfid_uid,
                                                  mode: "handover",
                                                })
                                              }
                                            >
                                              QR Handover
                                            </button>
                                          )}
                                          {a.state === "Allotted" && (
                                            <button
                                              type="button"
                                              className="admin-mini-btn"
                                              onClick={() => void handleAllotmentAction(a.id, "force_issue")}
                                            >
                                              Force Issue
                                            </button>
                                          )}
                                          {a.state === "Issued" && (
                                            <>
                                              <button
                                                type="button"
                                                className="admin-mini-btn"
                                                onClick={() =>
                                                  void handleQrScan({
                                                    qrCode: a.book_rfid_uid,
                                                    mode: "return",
                                                  })
                                                }
                                              >
                                                QR Return
                                              </button>
                                              <button
                                                type="button"
                                                className="admin-mini-btn"
                                                onClick={() => void handleAllotmentAction(a.id, "extend")}
                                              >
                                                +{settings.loanDays}d
                                              </button>
                                            </>
                                          )}
                                          {(a.state === "Allotted" || a.state === "Consented" || a.state === "Issued") && (
                                            <button
                                              type="button"
                                              className="admin-danger-btn"
                                              onClick={() => void handleAllotmentAction(a.id, "cancel")}
                                            >
                                              Revoke
                                            </button>
                                          )}
                                        </div>
                                      </td>
                                    </tr>
                                  ))}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      )}

                  {adminTab === "books" && (
                    <div>
                      <div className="admin-toolbar-row">
                        <div style={{ fontSize: "0.84rem", color: "#64748b", fontWeight: 500 }}>
                          {books.length} titles · {stateCounts.available} available in racks
                        </div>
                        <button
                          type="button"
                          className="kept-primary-black-btn inline"
                          onClick={() => setShowAddBookForm((v) => !v)}
                        >
                          <Plus size={14} />
                          <span>{showAddBookForm ? "Hide Form" : "Register Book"}</span>
                        </button>
                      </div>

                      {showAddBookForm && (
                      <form className="admin-create-user-card" onSubmit={handleAdminAddBook}>
                        <div className="admin-add-form" style={{ marginBottom: 14 }}>
                          <input
                            className="text-box"
                            placeholder="QR Code (e.g. QR-BK-115)"
                            value={newRfidUid}
                            onChange={(e) => setNewRfidUid(e.target.value)}
                          />
                          <input
                            className="text-box"
                            placeholder="New Book Title *"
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
                            placeholder="Rack (e.g. Rack E1)"
                            value={newShelf}
                            onChange={(e) => setNewShelf(e.target.value)}
                          />
                          <button type="submit" className="kept-primary-black-btn inline">
                            <Plus size={15} />
                            <span>Register QR Book</span>
                          </button>
                        </div>
                        <div
                          style={{
                            display: "grid",
                            gridTemplateColumns: "1fr 160px",
                            gap: 12,
                            marginBottom: 12,
                          }}
                        >
                          <input
                            className="text-box"
                            placeholder="Category (e.g. Core CS)"
                            value={newCategory}
                            onChange={(e) => setNewCategory(e.target.value)}
                          />
                          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                            <label
                              htmlFor="admin-book-copies"
                              style={{ fontSize: "0.76rem", fontWeight: 600, color: "#4b5563", whiteSpace: "nowrap" }}
                            >
                              Copies:
                            </label>
                            <input
                              id="admin-book-copies"
                              type="number"
                              min={1}
                              max={200}
                              className="text-box"
                              value={newTotalCopies}
                              onChange={(e) => setNewTotalCopies(Math.max(1, Number(e.target.value) || 1))}
                            />
                          </div>
                        </div>

                        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
                          <div>
                            <div className="field-label">Course / Subject Icon</div>
                            <div
                              className="kept-card"
                              style={{
                                marginTop: 6,
                                padding: "10px 12px",
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "space-between",
                                gap: 10,
                                background: "#f9fafb",
                              }}
                            >
                              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                                <img
                                  src={newBookIconUrl}
                                  alt="Selected course icon"
                                  style={{
                                    width: 34,
                                    height: 34,
                                    padding: 4,
                                    borderRadius: 8,
                                    background: "#ffffff",
                                    border: "1px solid #e5e7eb",
                                    objectFit: "contain",
                                  }}
                                />
                                <div>
                                  <div style={{ fontSize: "0.84rem", fontWeight: 600, color: "#111315" }}>
                                    {BOOK_LOGO_CATALOG.find((x) => x.url === newBookIconUrl)?.label ||
                                      "Course Icon"}
                                  </div>
                                  <div style={{ fontSize: "0.73rem", color: "#6b7280" }}>
                                    {BOOK_LOGO_CATALOG.find((x) => x.url === newBookIconUrl)?.category ||
                                      "Curriculum Asset"}
                                  </div>
                                </div>
                              </div>
                              <button
                                type="button"
                                className="kept-mini-btn"
                                onClick={() => setShowCourseIconPicker(true)}
                              >
                                Browse Icons ({BOOK_LOGO_CATALOG.length})
                              </button>
                            </div>
                          </div>

                          <div>
                            <div className="field-label">
                              Real Cover Picture Space (Presets, URL, or Local Drive Upload)
                            </div>
                            <div className="asset-picker-row" style={{ alignItems: "center" }}>
                              {BOOK_COVER_PICTURE_PRESETS.map((pic) => (
                                <button
                                  key={pic.id}
                                  type="button"
                                  className={`asset-cover-chip ${
                                    newBookCoverSrc === pic.url ? "active" : ""
                                  }`}
                                  title={pic.label}
                                  onClick={() => setNewBookCoverSrc(pic.url)}
                                >
                                  <img src={pic.url} alt={pic.label} />
                                </button>
                              ))}
                              <label className="pfp-upload-label" style={{ marginLeft: 4 }}>
                                <Camera size={13} />
                                <span>Upload Cover</span>
                                <input
                                  type="file"
                                  accept="image/*"
                                  style={{ display: "none" }}
                                  onChange={handleNewBookCoverUpload}
                                />
                              </label>
                            </div>
                            <input
                              className="text-box"
                              style={{ marginTop: 8 }}
                              placeholder="Or paste cover image URL..."
                              value={newBookCoverSrc}
                              onChange={(e) => setNewBookCoverSrc(e.target.value)}
                            />
                          </div>
                        </div>
                      </form>
                      )}

                      <div className="admin-table-wrap">
                        <table className="admin-table">
                          <thead>
                            <tr>
                              <th>QR Code</th>
                              <th>Book Picture, Icon &amp; Title</th>
                              <th>Rack</th>
                              <th>Copies (DB)</th>
                              <th>State</th>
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
                                  (b.rfidUid || b.qrCode).toLowerCase().includes(q) ||
                                  b.author.toLowerCase().includes(q)
                                );
                              })
                              .map((b) => (
                              <tr key={b.rfidUid || b.qrCode}>
                                <td>
                                  <code className="font-mono">{b.rfidUid || b.qrCode}</code>
                                </td>
                                <td>
                                  <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                                    <div style={{ position: "relative", width: 38, height: 50, flexShrink: 0 }}>
                                      <img
                                        src={b.cover.src}
                                        alt={b.title}
                                        style={{
                                          width: 38,
                                          height: 50,
                                          borderRadius: 6,
                                          objectFit: "cover",
                                          border: "1px solid #e5e8ee",
                                        }}
                                      />
                                      {b.iconUrl && (
                                        <img
                                          src={b.iconUrl}
                                          alt=""
                                          style={{
                                            position: "absolute",
                                            right: -4,
                                            bottom: -4,
                                            width: 18,
                                            height: 18,
                                            padding: 2,
                                            borderRadius: 5,
                                            background: "#ffffff",
                                            border: "1px solid #e5e8ee",
                                            objectFit: "contain",
                                          }}
                                        />
                                      )}
                                    </div>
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
                                  <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                                    <span className="font-mono" style={{ fontWeight: 700, fontSize: "0.84rem" }}>
                                      {b.availableCopies ?? 6}/{b.totalCopies ?? 6}
                                    </span>
                                    <button
                                      type="button"
                                      className="admin-mini-btn"
                                      style={{ padding: "2px 7px" }}
                                      title="Deduct 1 copy"
                                      onClick={() => void handleUpdateBookStock(b.rfidUid || b.qrCode, -1)}
                                    >
                                      -1
                                    </button>
                                    <button
                                      type="button"
                                      className="admin-mini-btn"
                                      style={{ padding: "2px 7px" }}
                                      title="Add 1 copy"
                                      onClick={() => void handleUpdateBookStock(b.rfidUid || b.qrCode, +1)}
                                    >
                                      +1
                                    </button>
                                  </div>
                                </td>
                                <td>
                                  <span
                                    className={`status-badge ${b.status.toLowerCase()}`}
                                  >
                                    {b.status}
                                  </span>
                                </td>
                                <td>
                                  <div className="admin-action-cluster">
                                    <button
                                      type="button"
                                      className="admin-mini-btn tap-feedback"
                                      onClick={() => setQrLabelBook(b)}
                                    >
                                      <QrCode size={13} /> QR
                                    </button>
                                    <button
                                      type="button"
                                      className="admin-mini-btn tap-feedback"
                                      onClick={() => setEditingBook({ ...b })}
                                    >
                                      Edit
                                    </button>
                                    <button
                                      type="button"
                                      className="admin-mini-btn tap-feedback"
                                      onClick={() =>
                                        void handleQrScan({
                                          qrCode: b.qrCode || b.rfidUid,
                                          mode: "intake",
                                        })
                                      }
                                    >
                                      <QrCode size={13} /> Allocate
                                    </button>
                                    <button
                                      type="button"
                                      className="admin-danger-btn"
                                      onClick={() => void handleDeleteBook(b)}
                                    >
                                      Remove
                                    </button>
                                  </div>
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
                      {showAddStudentForm && (
                    <form
                      className="admin-create-user-card"
                      style={{ marginBottom: 16 }}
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
                            Creates an active student account, links a library card, and uses the last 4 digits of PRN as default passcode.
                          </p>
                        </div>
                        <button
                          type="button"
                          className="admin-mini-btn tap-feedback"
                          onClick={() => setShowAddStudentForm(false)}
                        >
                          <X size={13} /> Close Form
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
                          <label className="field-label" htmlFor="new-stu-rfid">
                            Student RFID Card UID
                          </label>
                          <input
                            id="new-stu-rfid"
                            className="text-box"
                            placeholder="Scan or enter card UID"
                            value={newStuRfid}
                            onChange={(e) => setNewStuRfid(e.target.value)}
                          />
                        </div>
                        <div>
                          <label className="field-label" htmlFor="new-stu-class">
                            Class &amp; Division
                          </label>
                          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                            <select
                              id="new-stu-class"
                              className="text-box"
                              value={newStuClass}
                              onChange={(e) => setNewStuClass(e.target.value)}
                            >
                              <option value="FY">FY</option>
                              <option value="SY">SY</option>
                              <option value="TY">TY</option>
                            </select>
                            <select
                              aria-label="Division"
                              className="text-box"
                              value={newStuDiv}
                              onChange={(e) => setNewStuDiv(e.target.value)}
                            >
                              <option value="A">Div A</option>
                              <option value="B">Div B</option>
                              <option value="C">Div C</option>
                            </select>
                          </div>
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

                      <div style={{ marginTop: 18 }}>
                        <div className="field-label">
                          Select Student Profile Picture (PFP) or Upload from Drive
                        </div>
                        <div
                          className="kept-card"
                          style={{
                            marginTop: 8,
                            padding: "12px 14px",
                            display: "flex",
                            flexWrap: "wrap",
                            alignItems: "center",
                            justifyContent: "space-between",
                            gap: 12,
                            background: "#f9fafb",
                          }}
                        >
                          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                            <img
                              src={newStuAvatarUrl}
                              alt="Selected avatar preview"
                              style={{
                                width: 48,
                                height: 48,
                                borderRadius: "50%",
                                objectFit: "cover",
                                border: "2px solid #18181b",
                              }}
                            />
                            <div>
                              <div style={{ fontSize: "0.86rem", fontWeight: 600, color: "#111315" }}>
                                {AVATAR_PRESETS.find((p) => p.url === newStuAvatarUrl)?.label ||
                                  "Custom Local PFP"}
                              </div>
                              <div style={{ fontSize: "0.74rem", color: "#6b7280" }}>
                                {AVATAR_PRESETS.find((p) => p.url === newStuAvatarUrl)?.category ||
                                  "Uploaded from device"}
                              </div>
                            </div>
                          </div>
                          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                            <button
                              type="button"
                              className="kept-primary-black-btn inline"
                              onClick={() => setAvatarPickerTarget("admin-create-stu")}
                            >
                              <Sparkles size={13} />
                              <span>Choose Avatar Gallery ({AVATAR_PRESETS.length})</span>
                            </button>
                            <label className="pfp-upload-label" style={{ margin: 0 }}>
                              <Camera size={13} />
                              <span>Upload from Drive</span>
                              <input
                                type="file"
                                accept="image/*"
                                style={{ display: "none" }}
                                onChange={handleNewStuPfpUpload}
                              />
                            </label>
                          </div>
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
                          Assigned Card Preview:{" "}
                          <code className="font-mono" style={{ color: "#111315", fontWeight: 600 }}>
                            {newStuRfid.trim().toUpperCase() ||
                              (newStuEnrol.trim() ? `PRN-${newStuEnrol.trim()}` : "Auto-assigned")}
                          </code>
                        </div>
                        <button type="submit" className="kept-primary-black-btn inline">
                          <UserPlus size={14} />
                          <span>Create Student / User</span>
                        </button>
                      </div>
                    </form>
                      )}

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

                        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
                          <select
                            className="text-box"
                            aria-label="Filter Department"
                            style={{ width: 170 }}
                            value={stuDeptFilter}
                            onChange={(e) => setStuDeptFilter(e.target.value)}
                          >
                            <option value="All">All Depts</option>
                            <option value="Computer Science & Engineering">CSE</option>
                            <option value="Information Technology">IT</option>
                          </select>
                          <select
                            className="text-box"
                            aria-label="Filter Class"
                            style={{ width: 95 }}
                            value={stuClassFilter}
                            onChange={(e) => setStuClassFilter(e.target.value)}
                          >
                            <option value="All">Class</option>
                            <option value="FY">FY</option>
                            <option value="SY">SY</option>
                            <option value="TY">TY</option>
                          </select>
                          <select
                            className="text-box"
                            aria-label="Filter Division"
                            style={{ width: 95 }}
                            value={stuDivFilter}
                            onChange={(e) => setStuDivFilter(e.target.value)}
                          >
                            <option value="All">Div</option>
                            <option value="A">Div A</option>
                            <option value="B">Div B</option>
                            <option value="C">Div C</option>
                          </select>
                          <button
                            type="button"
                            className="kept-primary-black-btn inline"
                            onClick={() => setShowAddStudentForm((v) => !v)}
                          >
                            <UserPlus size={14} />
                            <span>{showAddStudentForm ? "Close Form" : "Add Student"}</span>
                          </button>
                        </div>
                      </div>

                      <div className="admin-table-wrap">
                        <table className="admin-table">
                          <thead>
                            <tr>
                              <th>Student / PFP</th>
                              <th>Dept · Class · Div</th>
                              <th>Contact</th>
                              <th>PRN / Enrolment</th>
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
                                if (stuDeptFilter !== "All" && s.department !== stuDeptFilter)
                                  return false;
                                if (stuClassFilter !== "All" && (s.className || "TY") !== stuClassFilter)
                                  return false;
                                if (stuDivFilter !== "All" && (s.division || "A") !== stuDivFilter)
                                  return false;
                                const q = dashboardSearch.trim().toLowerCase();
                                if (!q) return true;
                                return (
                                  s.name.toLowerCase().includes(q) ||
                                  s.enrolmentNo.toLowerCase().includes(q) ||
                                  (s.rfidUid || s.qrId).toLowerCase().includes(q) ||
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
                                      <div>
                                        {s.className || "TY"}-{s.division || "A"} · Roll {s.rollNo}
                                      </div>
                                      <div style={{ fontSize: "0.75rem", color: "#6b7280" }}>
                                        {s.department} ({s.enrolmentNo})
                                      </div>
                                    </td>
                                    <td>
                                      <div style={{ fontSize: "0.8rem" }}>{s.email || "—"}</div>
                                      <div style={{ fontSize: "0.74rem", color: "#6b7280" }}>
                                        {s.phone || "—"}
                                      </div>
                                    </td>
                                    <td>
                                      <code className="font-mono">{s.enrolmentNo}</code>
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
                                      <div className="admin-action-cluster">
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
                                        <span
                                          className={`alert-verify-pill ${
                                            s.faceEnabled ? "verified" : "pending"
                                          }`}
                                        >
                                          {s.faceEnabled ? "Face ID" : "PIN Only"}
                                        </span>
                                      </div>
                                    </td>
                                    <td>
                                      <div className="admin-action-cluster">
                                        <button
                                          type="button"
                                          className="admin-mini-btn tap-feedback"
                                          onClick={() => setInspectedUser(s)}
                                        >
                                          <Eye size={13} /> Card
                                        </button>
                                        <button
                                          type="button"
                                          className="admin-mini-btn tap-feedback"
                                          onClick={() => setEditingStudent({ ...s })}
                                        >
                                          Edit
                                        </button>
                                        <button
                                          type="button"
                                          className="admin-mini-btn tap-feedback"
                                          onClick={() => {
                                            setPinResetTarget(s);
                                            setNewPinValue(s.enrolmentNo.slice(-4));
                                          }}
                                        >
                                          <Lock size={12} /> PIN
                                        </button>
                                        {s.faceEnabled && (
                                          <button
                                            type="button"
                                            className="admin-mini-btn tap-feedback"
                                            onClick={() =>
                                              void handleDisableStudentFaceLock(s.enrolmentNo)
                                            }
                                          >
                                            <ScanFace size={12} /> Reset Face
                                          </button>
                                        )}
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
                                        <button
                                          type="button"
                                          className="admin-danger-btn"
                                          onClick={() => void handleDeleteStudent(s)}
                                        >
                                          Remove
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
                            className="brutal-student-card"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <div className="brutal-card-banner">
                              <div className="brutal-identity-wrap">
                                <img
                                  src={inspectedUser.avatarUrl}
                                  alt={inspectedUser.name}
                                  className="brutal-pfp-frame"
                                />
                                <div>
                                  <h3 className="brutal-name">{inspectedUser.name}</h3>
                                  <div className="brutal-chip-row">
                                    <span className="brutal-chip">
                                      <GraduationCap size={12} /> {inspectedUser.className || "TY"}-{inspectedUser.division || "A"}
                                    </span>
                                    <span className="brutal-chip amber">
                                      Roll {inspectedUser.rollNo}
                                    </span>
                                    <span className="brutal-chip pink">{inspectedUser.role}</span>
                                  </div>
                                </div>
                              </div>
                              <button
                                type="button"
                                className="brutal-btn"
                                onClick={() => setInspectedUser(null)}
                                aria-label="Close user details"
                              >
                                <X size={15} /> Close
                              </button>
                            </div>

                            <div className="brutal-card-body">
                              <div className="brutal-tiles-grid">
                                <div className="brutal-tile brutal-tile-yellow">
                                  <div className="brutal-tile-label">University PRN / Enrolment</div>
                                  <div className="brutal-tile-value font-mono">
                                    {inspectedUser.enrolmentNo}
                                  </div>
                                  <div className="brutal-tile-sub">
                                    {inspectedUser.college || "YCP College of Engineering"}
                                  </div>
                                </div>

                                <div className="brutal-tile brutal-tile-lavender">
                                  <div className="brutal-tile-label">Department</div>
                                  <div className="brutal-tile-value">{inspectedUser.department}</div>
                                  <div className="brutal-tile-sub">
                                    Batch {inspectedUser.graduationYear || "2027"}
                                  </div>
                                </div>

                                <div className="brutal-tile brutal-tile-mint">
                                  <div className="brutal-tile-label">Academic Year &amp; Term</div>
                                  <div className="brutal-tile-value">
                                    {inspectedUser.year || "Third Year"} ·{" "}
                                    {inspectedUser.semester || "Semester 6"}
                                  </div>
                                  <div className="brutal-tile-sub">
                                    Pref: {inspectedUser.studyModePref || "Morning Quiet Zone"}
                                  </div>
                                </div>

                                <div className="brutal-tile brutal-tile-sky">
                                  <div className="brutal-tile-label">Contact &amp; Alert Channels</div>
                                  <div className="brutal-tile-value" style={{ fontSize: "0.84rem" }}>
                                    {inspectedUser.email || "Not set"}
                                  </div>
                                  <div className="brutal-tile-sub">
                                    {inspectedUser.phone || "No phone"}
                                  </div>
                                </div>

                                <div className="brutal-tile brutal-tile-peach">
                                  <div className="brutal-tile-label">CGPA &amp; Reading Streak</div>
                                  <div className="brutal-tile-value">
                                    CGPA {inspectedUser.cgpa || "8.5"} ·{" "}
                                    {inspectedUser.readinessScore ?? 84}% Ready
                                  </div>
                                  <div className="brutal-tile-sub">
                                    {inspectedUser.streakDays ?? 14} day streak ·{" "}
                                    {inspectedUser.points ?? 420} pts
                                  </div>
                                </div>

                                <div className="brutal-tile brutal-tile-rose">
                                  <div className="brutal-tile-label">
                                    Account &amp; Alert Permission
                                  </div>
                                  <div className="brutal-tile-value">
                                    {inspectedUser.status || "Active"} · Alerts:{" "}
                                    {inspectedUser.alertPermission || "Verified"}
                                  </div>
                                  <div className="brutal-tile-sub">
                                    {inspectedUser.alertPermission === "Pending"
                                      ? "Awaiting librarian approval"
                                      : "RFID Card active"}
                                  </div>
                                </div>
                              </div>

                              <div className="brutal-card-footer">
                                {inspectedUser.alertPermission !== "Verified" && (
                                  <button
                                    type="button"
                                    className="brutal-btn mint"
                                    onClick={() => {
                                      handleAdminAlertPermission(
                                        inspectedUser.enrolmentNo,
                                        "Verified"
                                      );
                                      setInspectedUser({
                                        ...inspectedUser,
                                        alertPermission: "Verified",
                                      });
                                    }}
                                  >
                                    <UserCheck size={14} /> Verify Alert Channels
                                  </button>
                                )}
                                <button
                                  type="button"
                                  className="brutal-btn peach"
                                  onClick={() => handleToggleUserStatus(inspectedUser.enrolmentNo)}
                                >
                                  {inspectedUser.status === "Detained"
                                    ? "Activate User"
                                    : "Detain User"}
                                </button>
                                <button
                                  type="button"
                                  className="brutal-btn blue"
                                  onClick={() => {
                                    setQrScanStudentUid(inspectedUser.rfidUid || inspectedUser.qrId);
                                    setInspectedUser(null);
                                    setAdminTab("allotments");
                                  }}
                                >
                                  <ArrowLeftRight size={14} />
                                  <span>Manage Student Allotments</span>
                                </button>
                              </div>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {adminTab === "ledger" && (
                    <div>
                      <div className="admin-toolbar-row">
                        <div className="admin-subtabs" role="tablist" aria-label="Ledger view">
                          <button
                            type="button"
                            role="tab"
                            aria-selected={ledgerView === "penalties"}
                            className={`admin-subtab ${ledgerView === "penalties" ? "active" : ""}`}
                            onClick={() => setLedgerView("penalties")}
                          >
                            Overdue Fines ({penalties.filter((p) => p.status === "Unpaid").length} unpaid)
                          </button>
                          <button
                            type="button"
                            role="tab"
                            aria-selected={ledgerView === "transactions"}
                            className={`admin-subtab ${ledgerView === "transactions" ? "active" : ""}`}
                            onClick={() => setLedgerView("transactions")}
                          >
                            Transaction Log ({transactions.length})
                          </button>
                        </div>

                        {ledgerView === "penalties" && (
                          <button
                            type="button"
                            className="kept-primary-black-btn inline"
                            onClick={() => {
                              if (!fineStudentEnrol && students[0]) {
                                setFineStudentEnrol(students[0].enrolmentNo);
                              }
                              setShowAddFineForm((v) => !v);
                            }}
                          >
                            <Plus size={14} />
                            <span>{showAddFineForm ? "Hide Form" : "Issue Manual Fine"}</span>
                          </button>
                        )}
                      </div>

                      {ledgerView === "penalties" && showAddFineForm && (
                        <form className="admin-create-user-card" onSubmit={handleCreateManualFine}>
                          <div className="admin-create-user-grid">
                            <div>
                              <label className="field-label" htmlFor="fine-student">
                                Student
                              </label>
                              <select
                                id="fine-student"
                                className="text-box"
                                value={fineStudentEnrol || students[0]?.enrolmentNo || ""}
                                onChange={(e) => setFineStudentEnrol(e.target.value)}
                              >
                                {students.map((s) => (
                                  <option key={s.enrolmentNo} value={s.enrolmentNo}>
                                    {s.name} · Roll {s.rollNo}
                                  </option>
                                ))}
                              </select>
                            </div>
                            <div>
                              <label className="field-label" htmlFor="fine-reason">
                                Reason / Book
                              </label>
                              <input
                                id="fine-reason"
                                className="text-box"
                                value={fineReason}
                                onChange={(e) => setFineReason(e.target.value)}
                                required
                              />
                            </div>
                            <div>
                              <label className="field-label" htmlFor="fine-amt">
                                Amount (₹)
                              </label>
                              <div style={{ display: "flex", gap: 8 }}>
                                <input
                                  id="fine-amt"
                                  type="number"
                                  min={1}
                                  className="text-box"
                                  value={fineAmount}
                                  onChange={(e) =>
                                    setFineAmount(Math.max(1, Number(e.target.value) || 1))
                                  }
                                />
                                <button type="submit" className="kept-primary-black-btn inline">
                                  Issue
                                </button>
                              </div>
                            </div>
                          </div>
                        </form>
                      )}

                      {ledgerView === "transactions" ? (
                        <div className="admin-table-wrap">
                          <table className="admin-table">
                            <thead>
                              <tr>
                                <th>Mode</th>
                                <th>Book RFID</th>
                                <th>Student</th>
                                <th>Detail</th>
                                <th>Penalty</th>
                                <th>Timestamp</th>
                              </tr>
                            </thead>
                            <tbody>
                              {transactions.length === 0 ? (
                                <tr>
                                  <td colSpan={6} style={{ textAlign: "center", color: "#6b7280" }}>
                                    No transactions recorded yet.
                                  </td>
                                </tr>
                              ) : (
                                transactions.map((t) => (
                                  <tr key={t.id}>
                                    <td>
                                      <code className="font-mono">{t.mode}</code>
                                    </td>
                                    <td>
                                      <strong>{t.book_title}</strong>
                                      <div style={{ fontSize: "0.74rem", color: "#6b7280" }}>
                                        {t.book_rfid_uid}
                                      </div>
                                    </td>
                                    <td>
                                      <div>{t.student_name || "—"}</div>
                                      <div style={{ fontSize: "0.74rem", color: "#6b7280" }}>
                                        {t.student_enrolment_no}
                                      </div>
                                    </td>
                                    <td>{t.detail}</td>
                                    <td>
                                      <strong>₹{t.penalty_amount}</strong>
                                    </td>
                                    <td>{t.created_at.slice(0, 16).replace("T", " ")}</td>
                                  </tr>
                                ))
                              )}
                            </tbody>
                          </table>
                        </div>
                      ) : (
                        <div className="admin-table-wrap">
                          <table className="admin-table">
                            <thead>
                              <tr>
                                <th>Student</th>
                                <th>Book &amp; Reason</th>
                                <th>Days</th>
                                <th>Amount (₹)</th>
                                <th>Status</th>
                                <th>Admin Action</th>
                              </tr>
                            </thead>
                            <tbody>
                              {penalties.length === 0 ? (
                                <tr>
                                  <td colSpan={6} style={{ textAlign: "center", color: "#059669" }}>
                                    No late penalties recorded in database.
                                  </td>
                                </tr>
                              ) : (
                                penalties.map((p) => (
                                  <tr key={p.id}>
                                    <td>
                                      <strong>{p.student_name}</strong>
                                      <div style={{ fontSize: "0.74rem", color: "#6b7280" }}>
                                        {p.student_enrolment_no}
                                      </div>
                                    </td>
                                    <td>
                                      <strong>{p.book_title}</strong>
                                      <div style={{ fontSize: "0.74rem", color: "#6b7280" }}>
                                        <code className="font-mono">{p.book_rfid_uid}</code>
                                      </div>
                                    </td>
                                    <td>{p.days_overdue} days</td>
                                    <td>
                                      <strong>₹{p.amount}</strong>
                                    </td>
                                    <td>
                                      <span
                                        className={`status-badge ${
                                          p.status === "Unpaid" ? "issued" : "available"
                                        }`}
                                      >
                                        {p.status}
                                      </span>
                                    </td>
                                    <td>
                                      {p.status === "Unpaid" ? (
                                        <div className="admin-action-cluster">
                                          <button
                                            type="button"
                                            className="admin-mini-btn tap-feedback"
                                            onClick={() => void handlePayPenalty(p.id)}
                                          >
                                            Mark Paid
                                          </button>
                                          <button
                                            type="button"
                                            className="admin-mini-btn tap-feedback"
                                            onClick={() => void handleWaivePenalty(p.id)}
                                          >
                                            Waive
                                          </button>
                                        </div>
                                      ) : (
                                        <span style={{ color: "#065f46", fontSize: "0.78rem" }}>
                                          <CheckCircle2 size={14} style={{ verticalAlign: "middle" }} />{" "}
                                          {p.status}
                                        </span>
                                      )}
                                    </td>
                                  </tr>
                                ))
                              )}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  )}

                  {adminTab === "system" && (
                    <div>
                      <div className="admin-toolbar-row">
                        <div className="admin-subtabs" role="tablist" aria-label="System sections">
                          <button
                            type="button"
                            role="tab"
                            aria-selected={systemView === "policy"}
                            className={`admin-subtab ${systemView === "policy" ? "active" : ""}`}
                            onClick={() => setSystemView("policy")}
                          >
                            Policy &amp; Access Control
                          </button>
                          <button
                            type="button"
                            role="tab"
                            aria-selected={systemView === "hardware"}
                            className={`admin-subtab ${systemView === "hardware" ? "active" : ""}`}
                            onClick={() => setSystemView("hardware")}
                          >
                            QR Scanner &amp; Logs ({deviceLogs.length})
                          </button>
                          <button
                            type="button"
                            role="tab"
                            aria-selected={systemView === "alerts"}
                            className={`admin-subtab ${systemView === "alerts" ? "active" : ""}`}
                            onClick={() => setSystemView("alerts")}
                          >
                            Email &amp; Alert Permissions
                          </button>
                        </div>
                        {systemView === "hardware" && deviceLogs.length > 0 && (
                          <button
                            type="button"
                            className="admin-danger-btn"
                            onClick={() => void handleClearDeviceLogs()}
                          >
                            Clear Scan Logs
                          </button>
                        )}
                      </div>

                      {systemView === "hardware" && (
                    <div>
                      <div className="kept-card" style={{ marginBottom: 18 }}>
                        <div className="kept-card-head">
                          <div>
                            <h3 className="kept-card-title" style={{ marginBottom: 4 }}>
                              QR Code Book Scanner (<code className="font-mono">POST /api/qr/scan</code>)
                            </h3>
                            <p className="kept-card-sub">
                              Scan book QR labels with your webcam or trigger intake, handover, or return below.
                            </p>
                          </div>
                          <button
                            type="button"
                            className="kept-primary-black-btn inline"
                            onClick={() => {
                              setQrScanMode("intake");
                              setShowQrScannerModal(true);
                            }}
                          >
                            <QrCode size={14} />
                            <span>Open Camera QR Scanner</span>
                          </button>
                        </div>

                        <div className="admin-create-user-grid">
                          <div>
                            <label className="field-label" htmlFor="qr-mode-sel">
                              Scan Mode
                            </label>
                            <select
                              id="qr-mode-sel"
                              className="text-box"
                              value={qrScanMode}
                              onChange={(e) =>
                                setQrScanMode(e.target.value as "intake" | "handover" | "return")
                              }
                            >
                              <option value="intake">intake (opens Allocate popup)</option>
                              <option value="handover">handover (Consented → Issued)</option>
                              <option value="return">return (Issued → Available + fine)</option>
                            </select>
                          </div>
                          <div>
                            <label className="field-label" htmlFor="qr-code-input">
                              Book QR Code (or Unregistered QR)
                            </label>
                            <input
                              id="qr-code-input"
                              className="text-box"
                              value={qrScanCode}
                              onChange={(e) => setQrScanCode(e.target.value)}
                              placeholder="E280-101A"
                            />
                          </div>
                          {qrScanMode === "handover" ? (
                            <div>
                              <label className="field-label" htmlFor="qr-stu-uid">
                                Student
                              </label>
                              <select
                                id="qr-stu-uid"
                                className="text-box"
                                value={qrScanStudentUid}
                                onChange={(e) => setQrScanStudentUid(e.target.value)}
                              >
                                {students.map((s) => (
                                  <option key={s.enrolmentNo} value={s.rfidUid || s.qrId}>
                                    {s.name} · PRN {s.enrolmentNo}
                                  </option>
                                ))}
                              </select>
                            </div>
                          ) : qrScanMode === "return" ? (
                            <div>
                              <label className="field-label" htmlFor="qr-overdue-days">
                                Simulate Overdue Days (test ₹{settings.penaltyRate}/day)
                              </label>
                              <input
                                id="qr-overdue-days"
                                type="number"
                                min={0}
                                max={60}
                                className="text-box"
                                value={qrOverdueDays}
                                onChange={(e) =>
                                  setQrOverdueDays(Math.max(0, Number(e.target.value) || 0))
                                }
                              />
                            </div>
                          ) : (
                            <div>
                              <label className="field-label" htmlFor="qr-quick-book">
                                Pick Existing Book QR
                              </label>
                              <select
                                id="qr-quick-book"
                                className="text-box"
                                value={qrScanCode}
                                onChange={(e) => setQrScanCode(e.target.value)}
                              >
                                {books.map((b) => (
                                  <option key={b.id} value={b.qrCode || b.rfidUid}>
                                    {b.qrCode || b.rfidUid} — {b.title} ({b.status})
                                  </option>
                                ))}
                              </select>
                            </div>
                          )}
                        </div>

                        <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 14 }}>
                          <button
                            type="button"
                            className="kept-primary-black-btn inline"
                            disabled={qrScanBusy}
                            onClick={() => void handleQrScan()}
                          >
                            <QrCode size={14} />
                            <span>
                              {qrScanBusy ? "Processing QR..." : `Process QR '${qrScanMode}'`}
                            </span>
                          </button>
                        </div>
                      </div>

                      <div className="admin-table-wrap">
                        <table className="admin-table">
                          <thead>
                            <tr>
                              <th>QR Scanned</th>
                              <th>Mode</th>
                              <th>Book / Student</th>
                              <th>Status</th>
                              <th>Message</th>
                              <th>Time</th>
                            </tr>
                          </thead>
                          <tbody>
                            {deviceLogs.length === 0 ? (
                              <tr>
                                <td colSpan={6} style={{ textAlign: "center", color: "#6b7280" }}>
                                  No QR scans logged yet.
                                </td>
                              </tr>
                            ) : (
                              deviceLogs.map((d) => (
                                <tr key={d.id}>
                                  <td>
                                    <code className="font-mono">{d.uid}</code>
                                  </td>
                                  <td>
                                    <code className="font-mono">{d.mode}</code>
                                  </td>
                                  <td>
                                    <div>{d.book_title || "—"}</div>
                                    <div style={{ fontSize: "0.72rem", color: "#6b7280" }}>
                                      {d.student_uid || ""}
                                    </div>
                                  </td>
                                  <td>
                                    <span className="status-badge available">{d.status}</span>
                                  </td>
                                  <td>{d.message}</td>
                                  <td>{d.created_at.slice(0, 19).replace("T", " ")}</td>
                                </tr>
                              ))
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}

                      {systemView === "policy" && (
                    <form onSubmit={handleSaveSettings}>
                      <div className="admin-access-grid">
                        <div className="admin-access-row">
                          <div>
                            <strong style={{ fontSize: "0.88rem", color: "#0f172a" }}>
                              Student Self-Secure Books
                            </strong>
                            <div style={{ fontSize: "0.75rem", color: "#64748b" }}>
                              Allow students to reserve copies directly from Book Discovery
                            </div>
                          </div>
                          <button
                            type="button"
                            className={`toggle-chip ${settings.allowSelfSecure !== false ? "active" : ""}`}
                            onClick={() =>
                              void handleQuickPolicyToggle(
                                "allowSelfSecure",
                                settings.allowSelfSecure === false
                              )
                            }
                          >
                            <span className="dot" />
                            <span>{settings.allowSelfSecure !== false ? "Enabled" : "Paused"}</span>
                          </button>
                        </div>

                        <div className="admin-access-row">
                          <div>
                            <strong style={{ fontSize: "0.88rem", color: "#0f172a" }}>
                              System Maintenance Lock
                            </strong>
                            <div style={{ fontSize: "0.75rem", color: "#64748b" }}>
                              Pause student self-service actions while preserving Admin access
                            </div>
                          </div>
                          <button
                            type="button"
                            className={`toggle-chip ${settings.maintenanceMode ? "active" : ""}`}
                            onClick={() =>
                              void handleQuickPolicyToggle("maintenanceMode", !settings.maintenanceMode)
                            }
                          >
                            <span className="dot" />
                            <span>{settings.maintenanceMode ? "Active" : "Normal"}</span>
                          </button>
                        </div>
                      </div>

                      <div className="kept-card" style={{ marginBottom: 18 }}>
                        <h3 className="kept-card-title" style={{ marginBottom: 12 }}>
                          Lending, Penalty &amp; Hardware Rules
                        </h3>
                        <div className="admin-create-user-grid">
                          <div>
                            <label className="field-label" htmlFor="loan-days">
                              Loan Duration (Days)
                            </label>
                            <input
                              id="loan-days"
                              type="number"
                              min={1}
                              max={60}
                              className="text-box"
                              value={settings.loanDays}
                              onChange={(e) =>
                                setSettings((s) => ({
                                  ...s,
                                  loanDays: Math.max(1, Number(e.target.value) || 7),
                                }))
                              }
                            />
                          </div>
                          <div>
                            <label className="field-label" htmlFor="penalty-rate">
                              Overdue Penalty Rate (₹/Day)
                            </label>
                            <input
                              id="penalty-rate"
                              type="number"
                              min={0}
                              max={200}
                              className="text-box"
                              value={settings.penaltyRate}
                              onChange={(e) =>
                                setSettings((s) => ({
                                  ...s,
                                  penaltyRate: Math.max(0, Number(e.target.value) || 10),
                                }))
                              }
                            />
                          </div>
                          <div>
                            <label className="field-label" htmlFor="issue-limit">
                              Student Max Issue Limit
                            </label>
                            <input
                              id="issue-limit"
                              type="number"
                              min={1}
                              max={10}
                              className="text-box"
                              value={settings.issueLimit}
                              onChange={(e) =>
                                setSettings((s) => ({
                                  ...s,
                                  issueLimit: Math.max(1, Number(e.target.value) || 3),
                                }))
                              }
                            />
                          </div>
                          <div>
                            <label className="field-label" htmlFor="consent-timeout">
                              Consent Timeout (Hours)
                            </label>
                            <input
                              id="consent-timeout"
                              type="number"
                              min={1}
                              max={168}
                              className="text-box"
                              value={settings.consentTimeoutHours}
                              onChange={(e) =>
                                setSettings((s) => ({
                                  ...s,
                                  consentTimeoutHours: Math.max(1, Number(e.target.value) || 24),
                                }))
                              }
                            />
                          </div>
                          <div>
                            <label className="field-label" htmlFor="lead-days">
                              Reminder Lead Time (Days)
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
                        </div>
                      </div>

                      <div className="kept-card" style={{ marginBottom: 18 }}>
                        <div className="kept-card-head" style={{ marginBottom: 0, alignItems: "center" }}>
                          <div>
                            <h3 className="kept-card-title" style={{ display: "flex", alignItems: "center", gap: 8 }}>
                              <ScanFace size={17} color="#2563eb" />
                              <span>Admin Face Lock Security</span>
                              <span
                                className={`alert-verify-pill ${
                                  settings.adminFaceEnabled ? "verified" : "pending"
                                }`}
                              >
                                {settings.adminFaceEnabled ? "Enrolled" : "Not Enrolled"}
                              </span>
                            </h3>
                            <p className="kept-card-sub">
                              Unlock the Head Librarian console with your live webcam face signature.
                            </p>
                          </div>
                          <div className="admin-action-cluster">
                            <button
                              type="button"
                              className="kept-primary-black-btn inline"
                              onClick={() => setFaceModalMode("enroll-admin")}
                            >
                              <ScanFace size={14} />
                              <span>
                                {settings.adminFaceEnabled ? "Update Admin Face" : "Enroll Admin Face"}
                              </span>
                            </button>
                            {settings.adminFaceEnabled && (
                              <button
                                type="button"
                                className="admin-danger-btn"
                                onClick={() => void handleDisableAdminFaceLock()}
                              >
                                Disable
                              </button>
                            )}
                          </div>
                        </div>
                      </div>

                      <button
                        type="submit"
                        className="kept-primary-black-btn inline"
                        disabled={savingSettings}
                      >
                        <Save size={15} />
                        <span>{savingSettings ? "Saving Policy..." : "Save Policy Rules"}</span>
                      </button>
                    </form>
                      )}

                      {systemView === "alerts" && (
                    <form onSubmit={handleSaveSettings}>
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
                              SMS / WhatsApp Hook (Out of Scope · DLT)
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
                              <span>{settings.sms.enabled ? "Hook Enabled" : "Stub Paused"}</span>
                            </button>
                          </div>

                          <p className="edition-summary" style={{ marginBottom: 12 }}>
                            SMS is currently out of scope (requires India DLT template registration).{" "}
                            <code className="font-mono">dispatch_sms_whatsapp_hook()</code> is
                            preserved cleanly in Flask for future WhatsApp or DLT SMS wiring.
                          </p>

                          <button
                            type="button"
                            className="admin-mini-btn tap-feedback"
                            onClick={() => handleTestChannel("sms")}
                          >
                            Verify Hook Interface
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
            <span>© 2026–27 YCP Library · Yashwantrao Chavan Polytechnic, Ichalkaranji</span>
            <span>Dept. of Computer Science · QR &amp; Face Lock Session Active</span>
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
                  <img src={logoSvg} alt="YCP Library Logo" className="brand-logo-img" />
                </span>
                <span>
                  YCP <span style={{ color: "#52b788" }}>Library</span>
                </span>
              </div>
              <p className="footer-tagline">
                Automated QR code book allotment workflows, Face Lock access, and 2-day due reminders.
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
                  <span>QR Book Intake &amp; Allotment</span>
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
                  <span>Demand &amp; Circulation Analytics</span>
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
            <span>© 2026–27 YCP Library · Yashwantrao Chavan Polytechnic, Ichalkaranji</span>
          </div>
        </div>
        </footer>
      )}

      {intakePopupScan && authRole === "admin" && (
        <Suspense fallback={null}>
          <AdminIntakePopupModal
            scan={intakePopupScan}
            books={books}
            students={students}
            allotments={allotments}
            penalties={penalties}
            issueLimit={settings.issueLimit}
            onClose={() => setIntakePopupScan(null)}
            onAllocate={handleAdminAllocate}
            onQuickRegisterBook={handleQuickRegisterTagBook}
          />
        </Suspense>
      )}

      {activeConsentPopup && authRole === "student" && (
        <Suspense fallback={null}>
          <StudentAllotmentConsentModal
            allotment={activeConsentPopup}
            book={books.find(
              (b) => (b.rfidUid || b.qrCode) === activeConsentPopup.book_rfid_uid
            )}
            loanDays={activeConsentPopup.loan_days || settings.loanDays}
            penaltyRate={activeConsentPopup.penalty_rate || settings.penaltyRate}
            onClose={() => setActiveConsentPopup(null)}
            onRespond={handleStudentRespondAllotment}
          />
        </Suspense>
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
            <div
              className="modal-book-hero"
              style={{ backgroundColor: selectedBook.coverColor || selectedBook.spineColor }}
            >
              <img
                src={selectedBook.cover.src}
                alt={selectedBook.cover.alt || selectedBook.title}
                className="modal-book-photo"
              />
              {selectedBook.iconUrl && (
                <span className="edition-logo-badge" title={selectedBook.category}>
                  <img src={selectedBook.iconUrl} alt="" />
                </span>
              )}
            </div>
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
              <span>
                Status: {selectedBook.status} ·{" "}
                <strong>
                  {selectedBook.availableCopies ?? 6}/{selectedBook.totalCopies ?? 6} copies left
                </strong>
              </span>
              {authRole === "student" ? (
                <button
                  type="button"
                  className="kept-primary-black-btn inline"
                  disabled={
                    (selectedBook.availableCopies ?? 6) <= 0 ||
                    securingBookUid === (selectedBook.rfidUid || selectedBook.qrCode).toUpperCase()
                  }
                  onClick={() => void handleStudentSecureBook(selectedBook)}
                >
                  <span>
                    {(selectedBook.availableCopies ?? 6) <= 0
                      ? "Out of Stock"
                      : "Secure Copy (-1 DB)"}
                  </span>
                </button>
              ) : (
                <span>Demand Score: {selectedBook.demandScore}%</span>
              )}
            </div>
          </div>
        </div>
      )}

      {avatarPickerTarget && (
        <Suspense fallback={null}>
          <AvatarPickerModal
            selectedUrl={
              avatarPickerTarget === "student-profile"
                ? profileDraft?.avatarUrl || AVATAR_PRESETS[0].url
                : newStuAvatarUrl
            }
            onSelect={(url) => {
              if (avatarPickerTarget === "student-profile") {
                setProfileDraft((d) => (d ? { ...d, avatarUrl: url } : d));
              } else {
                setNewStuAvatarUrl(url);
              }
            }}
            onUploadFile={
              avatarPickerTarget === "student-profile" ? handlePfpFileChange : handleNewStuPfpUpload
            }
            onClose={() => setAvatarPickerTarget(null)}
          />
        </Suspense>
      )}

      {showCourseIconPicker && (
        <Suspense fallback={null}>
          <CourseIconPickerModal
            selectedUrl={newBookIconUrl}
            onSelect={(url) => setNewBookIconUrl(url)}
            onClose={() => setShowCourseIconPicker(false)}
          />
        </Suspense>
      )}

      {showStudentCardModal && loggedStudent && (() => {
        const cardStudent = profileDraft || loggedStudent;
        return (
          <div
            className="admin-modal-backdrop"
            onClick={() => setShowStudentCardModal(false)}
            role="dialog"
            aria-modal="true"
            aria-label="Student ID Card"
          >
            <div className="brutal-student-card" style={{ maxWidth: 760 }} onClick={(e) => e.stopPropagation()}>
              <div className="brutal-card-topstrip">
                <span>YCP Campus Library · Student ID</span>
                <span className="brutal-lanyard-slot" aria-hidden="true" />
                <div className="brutal-card-topstrip-right">
                  <span>Valid 2026–27</span>
                </div>
              </div>

              <div className="brutal-card-body">
                <div className="brutal-id-layout">
                  {/* Left Photo, Chips & Barcode Column */}
                  <div className="brutal-id-photo-col">
                    <div className="brutal-id-photo-wrap">
                      <img
                        src={cardStudent.avatarUrl}
                        alt={cardStudent.name}
                        className="brutal-id-photo"
                      />
                      <span className="pfp-verified-badge" title="Verified Student">
                        <Check size={13} strokeWidth={3} />
                      </span>
                    </div>

                    <div className="brutal-chip-row" style={{ justifyContent: "center", marginTop: 0 }}>
                      <span className="brutal-chip">
                        {cardStudent.className || "TY"}-{cardStudent.division || "B"}
                      </span>
                      <span className="brutal-chip amber">Roll {cardStudent.rollNo}</span>
                    </div>

                    <div className="brutal-id-barcode">
                      <div className="brutal-id-bars" aria-hidden="true" />
                      <div
                        className="font-mono"
                        style={{ fontSize: "0.71rem", fontWeight: 700, color: "#334155" }}
                      >
                        PRN {cardStudent.enrolmentNo}
                      </div>
                    </div>

                    <div className="brutal-id-seal">
                      <ShieldCheck size={12} style={{ display: "inline", verticalAlign: "-2px", marginRight: 4 }} />
                      Verified Library Holder
                    </div>
                  </div>

                  {/* Right Structured ID Data Grid */}
                  <div className="brutal-id-info-col">
                    <div className="brutal-id-header-box">
                      <div>
                        <div className="brutal-id-kicker">
                          Yashwantrao Chavan Polytechnic · Ichalkaranji
                        </div>
                        <h3 className="brutal-name">{cardStudent.name}</h3>
                        <div className="brutal-chip-row">
                          <span className="brutal-chip pink">{cardStudent.role}</span>
                          <span className="brutal-chip">{cardStudent.status || "Active"}</span>
                        </div>
                      </div>
                      <div className="brutal-id-score-pill tabular-nums">
                        <span style={{ fontSize: "0.62rem", fontWeight: 800, letterSpacing: "0.06em", textTransform: "uppercase", color: "#475569" }}>
                          Library Score
                        </span>
                        <strong style={{ fontSize: "1.15rem", fontWeight: 800, color: "#0f172a", lineHeight: 1.15 }}>
                          {cardStudent.readinessScore ?? 88}%
                        </strong>
                      </div>
                    </div>

                    <div className="brutal-id-grid">
                      <div className="brutal-tile brutal-tile-yellow">
                        <div className="brutal-tile-label">
                          <GraduationCap size={12} /> Department
                        </div>
                        <div className="brutal-tile-value">{cardStudent.department}</div>
                        <div className="brutal-tile-sub">
                          Batch {cardStudent.graduationYear || "2027"}
                        </div>
                      </div>

                      <div className="brutal-tile brutal-tile-lavender">
                        <div className="brutal-tile-label">
                          <Calendar size={12} /> Academic Term
                        </div>
                        <div className="brutal-tile-value">
                          {cardStudent.year || "Third Year"} · {cardStudent.semester || "Semester 6"}
                        </div>
                        <div className="brutal-tile-sub">
                          {cardStudent.studyModePref || "Morning Quiet Zone"}
                        </div>
                      </div>

                      <div className="brutal-tile brutal-tile-mint">
                        <div className="brutal-tile-label">
                          <Award size={12} /> Academic &amp; Streak
                        </div>
                        <div className="brutal-tile-value tabular-nums">
                          CGPA {cardStudent.cgpa || "8.5"}
                        </div>
                        <div className="brutal-tile-sub tabular-nums">
                          {cardStudent.streakDays ?? 14}d streak · {cardStudent.points ?? 420} pts
                        </div>
                      </div>

                      <div className="brutal-tile brutal-tile-peach">
                        <div className="brutal-tile-label">
                          <BookOpen size={12} /> Library Activity
                        </div>
                        <div className="brutal-tile-value tabular-nums">
                          {allotments.length} Allotments · {transactions.length} Logs
                        </div>
                        <div className="brutal-tile-sub">
                          Alerts: {cardStudent.alertPermission || "Verified"}
                        </div>
                      </div>

                      <div className="brutal-tile brutal-tile-sky brutal-tile-span2">
                        <div className="brutal-tile-label">
                          <Mail size={12} /> Contact &amp; Institution
                        </div>
                        <div className="brutal-contact-split">
                          <div>
                            <div className="brutal-tile-value" style={{ fontSize: "0.84rem" }}>
                              {cardStudent.email || "Not set"}
                            </div>
                            <div className="brutal-tile-sub">University Email</div>
                          </div>
                          <div>
                            <div className="brutal-tile-value font-mono" style={{ fontSize: "0.84rem" }}>
                              {cardStudent.phone || "No phone"}
                            </div>
                            <div className="brutal-tile-sub">
                              {cardStudent.college || "YCP College of Engineering"}
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="brutal-card-footer">
                  <span className="brutal-card-footer-note">
                    Issued by Central Library · Dept. of Computer Science
                  </span>
                  <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                    <button
                      type="button"
                      className="brutal-btn blue"
                      onClick={() => {
                        setShowStudentCardModal(false);
                        setAvatarPickerTarget("student-profile");
                      }}
                    >
                      <Sparkles size={14} />
                      <span>Change PFP</span>
                    </button>
                    <button
                      type="button"
                      className="brutal-btn"
                      onClick={() => setShowStudentCardModal(false)}
                    >
                      <X size={14} />
                      <span>Close</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {editingBook && authRole === "admin" && (
        <div
          className="admin-modal-backdrop"
          onClick={() => setEditingBook(null)}
          role="dialog"
          aria-modal="true"
        >
          <form
            className="admin-modal-card-sm"
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleSaveBookEdit}
          >
            <div className="admin-toolbar-row">
              <div>
                <strong style={{ fontSize: "1.02rem", color: "#0f172a" }}>Edit Book Record</strong>
                <div style={{ fontSize: "0.76rem", color: "#64748b" }}>
                  Tag: <code className="font-mono">{editingBook.rfidUid || editingBook.qrCode}</code>
                </div>
              </div>
              <button
                type="button"
                className="admin-mini-btn"
                onClick={() => setEditingBook(null)}
              >
                <X size={14} /> Close
              </button>
            </div>
            <div className="field-grid">
              <div>
                <label className="field-label" htmlFor="edit-book-qr">Allotted QR Code</label>
                <input
                  id="edit-book-qr"
                  className="text-box font-mono"
                  value={editingBook.qrCode || editingBook.rfidUid || ""}
                  onChange={(e) =>
                    setEditingBook({
                      ...editingBook,
                      qrCode: e.target.value.toUpperCase(),
                      rfidUid: e.target.value.toUpperCase(),
                    })
                  }
                  required
                />
              </div>
              <div>
                <label className="field-label" htmlFor="edit-book-title">Title</label>
                <input
                  id="edit-book-title"
                  className="text-box"
                  value={editingBook.title}
                  onChange={(e) => setEditingBook({ ...editingBook, title: e.target.value })}
                  required
                />
              </div>
              <div>
                <label className="field-label" htmlFor="edit-book-author">Author</label>
                <input
                  id="edit-book-author"
                  className="text-box"
                  value={editingBook.author}
                  onChange={(e) => setEditingBook({ ...editingBook, author: e.target.value })}
                />
              </div>
              <div>
                <label className="field-label" htmlFor="edit-book-cat">Category</label>
                <input
                  id="edit-book-cat"
                  className="text-box"
                  value={editingBook.category}
                  onChange={(e) => setEditingBook({ ...editingBook, category: e.target.value })}
                />
              </div>
              <div>
                <label className="field-label" htmlFor="edit-book-shelf">Rack / Shelf</label>
                <input
                  id="edit-book-shelf"
                  className="text-box"
                  value={editingBook.shelf}
                  onChange={(e) => setEditingBook({ ...editingBook, shelf: e.target.value })}
                />
              </div>
              <div>
                <label className="field-label" htmlFor="edit-book-state">Catalog State</label>
                <select
                  id="edit-book-state"
                  className="text-box"
                  value={editingBook.status}
                  onChange={(e) =>
                    setEditingBook({
                      ...editingBook,
                      status: e.target.value as BookEdition["status"],
                    })
                  }
                >
                  <option value="Available">Available</option>
                  <option value="Allotted">Allotted</option>
                  <option value="Issued">Issued</option>
                  <option value="Returned">Returned</option>
                </select>
              </div>
            </div>
            <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 18 }}>
              <button
                type="button"
                className="admin-mini-btn"
                onClick={() => setEditingBook(null)}
              >
                Cancel
              </button>
              <button type="submit" className="kept-primary-black-btn inline">
                <Save size={14} /> Save Book
              </button>
            </div>
          </form>
        </div>
      )}

      {editingStudent && authRole === "admin" && (
        <div
          className="admin-modal-backdrop"
          onClick={() => setEditingStudent(null)}
          role="dialog"
          aria-modal="true"
        >
          <form
            className="admin-modal-card-sm"
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleSaveStudentEdit}
          >
            <div className="admin-toolbar-row">
              <div>
                <strong style={{ fontSize: "1.02rem", color: "#0f172a" }}>
                  Edit Student &amp; Access
                </strong>
                <div style={{ fontSize: "0.76rem", color: "#64748b" }}>
                  PRN {editingStudent.enrolmentNo}
                </div>
              </div>
              <button
                type="button"
                className="admin-mini-btn"
                onClick={() => setEditingStudent(null)}
              >
                <X size={14} /> Close
              </button>
            </div>
            <div className="field-grid">
              <div>
                <label className="field-label" htmlFor="edit-stu-name">Full Name</label>
                <input
                  id="edit-stu-name"
                  className="text-box"
                  value={editingStudent.name}
                  onChange={(e) => setEditingStudent({ ...editingStudent, name: e.target.value })}
                  required
                />
              </div>
              <div>
                <label className="field-label" htmlFor="edit-stu-roll">Roll No</label>
                <input
                  id="edit-stu-roll"
                  className="text-box"
                  value={editingStudent.rollNo}
                  onChange={(e) => setEditingStudent({ ...editingStudent, rollNo: e.target.value })}
                  required
                />
              </div>
              <div>
                <label className="field-label" htmlFor="edit-stu-dept">Department</label>
                <input
                  id="edit-stu-dept"
                  className="text-box"
                  value={editingStudent.department}
                  onChange={(e) =>
                    setEditingStudent({ ...editingStudent, department: e.target.value })
                  }
                />
              </div>
              <div>
                <label className="field-label" htmlFor="edit-stu-classdiv">Class / Div</label>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                  <select
                    id="edit-stu-classdiv"
                    className="text-box"
                    value={editingStudent.className || "TY"}
                    onChange={(e) =>
                      setEditingStudent({ ...editingStudent, className: e.target.value })
                    }
                  >
                    <option value="FY">FY</option>
                    <option value="SY">SY</option>
                    <option value="TY">TY</option>
                  </select>
                  <select
                    aria-label="Division"
                    className="text-box"
                    value={editingStudent.division || "A"}
                    onChange={(e) =>
                      setEditingStudent({ ...editingStudent, division: e.target.value })
                    }
                  >
                    <option value="A">Div A</option>
                    <option value="B">Div B</option>
                    <option value="C">Div C</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="field-label" htmlFor="edit-stu-email">Email</label>
                <input
                  id="edit-stu-email"
                  type="email"
                  className="text-box"
                  value={editingStudent.email || ""}
                  onChange={(e) => setEditingStudent({ ...editingStudent, email: e.target.value })}
                />
              </div>
              <div>
                <label className="field-label" htmlFor="edit-stu-phone">Phone</label>
                <input
                  id="edit-stu-phone"
                  className="text-box"
                  value={editingStudent.phone || ""}
                  onChange={(e) => setEditingStudent({ ...editingStudent, phone: e.target.value })}
                />
              </div>
              <div>
                <label className="field-label" htmlFor="edit-stu-status">Standing</label>
                <select
                  id="edit-stu-status"
                  className="text-box"
                  value={editingStudent.status || "Active"}
                  onChange={(e) =>
                    setEditingStudent({
                      ...editingStudent,
                      status: e.target.value as StudentMember["status"],
                    })
                  }
                >
                  <option value="Active">Active</option>
                  <option value="Detained">Detained</option>
                </select>
              </div>
              <div>
                <label className="field-label" htmlFor="edit-stu-perm">Alert Permission</label>
                <select
                  id="edit-stu-perm"
                  className="text-box"
                  value={editingStudent.alertPermission || "Verified"}
                  onChange={(e) =>
                    setEditingStudent({
                      ...editingStudent,
                      alertPermission: e.target.value as StudentMember["alertPermission"],
                    })
                  }
                >
                  <option value="Verified">Verified</option>
                  <option value="Pending">Pending</option>
                  <option value="Revoked">Revoked</option>
                </select>
              </div>
            </div>
            <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 18 }}>
              <button
                type="button"
                className="admin-mini-btn"
                onClick={() => setEditingStudent(null)}
              >
                Cancel
              </button>
              <button type="submit" className="kept-primary-black-btn inline">
                <Save size={14} /> Save Changes
              </button>
            </div>
          </form>
        </div>
      )}

      {pinResetTarget && authRole === "admin" && (
        <div
          className="admin-modal-backdrop"
          onClick={() => setPinResetTarget(null)}
          role="dialog"
          aria-modal="true"
        >
          <form
            className="admin-modal-card-sm"
            style={{ maxWidth: 400 }}
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleResetStudentPin}
          >
            <div className="admin-toolbar-row">
              <div>
                <strong style={{ fontSize: "1rem", color: "#0f172a" }}>Reset Login PIN</strong>
                <div style={{ fontSize: "0.75rem", color: "#64748b" }}>
                  {pinResetTarget.name} · PRN {pinResetTarget.enrolmentNo}
                </div>
              </div>
              <button
                type="button"
                className="admin-mini-btn"
                onClick={() => setPinResetTarget(null)}
              >
                <X size={14} />
              </button>
            </div>
            <div className="auth-field">
              <label className="field-label" htmlFor="reset-pin-input">
                New Passcode (min 4 characters)
              </label>
              <input
                id="reset-pin-input"
                className="text-box font-mono"
                value={newPinValue}
                onChange={(e) => setNewPinValue(e.target.value)}
                minLength={4}
                required
              />
            </div>
            <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
              <button
                type="button"
                className="admin-mini-btn"
                onClick={() => setPinResetTarget(null)}
              >
                Cancel
              </button>
              <button type="submit" className="kept-primary-black-btn inline">
                <Lock size={14} /> Update PIN
              </button>
            </div>
          </form>
        </div>
      )}

      {showQrScannerModal && authRole === "admin" && (
        <QrScannerModal
          books={books}
          initialMode={qrScanMode}
          onDetected={({ qrCode, mode }) => {
            setShowQrScannerModal(false);
            setQrScanCode(qrCode);
            setQrScanMode(mode);
            void handleQrScan({ qrCode, mode });
          }}
          onClose={() => setShowQrScannerModal(false)}
        />
      )}

      {qrLabelBook && (
        <BookQrModal
          book={qrLabelBook}
          onClose={() => setQrLabelBook(null)}
          onAllocateScan={
            authRole === "admin"
              ? (code) => {
                  void handleQrScan({ qrCode: code, mode: "intake" });
                }
              : undefined
          }
        />
      )}

      {faceModalMode && (
        <FaceLockModal
          mode={faceModalMode}
          subjectLabel={
            faceModalMode === "enroll-student"
              ? profileDraft?.name || loggedStudent?.name || "Student"
              : faceModalMode === "enroll-admin"
                ? "Head Librarian (Admin)"
                : faceModalMode === "verify-admin"
                  ? "Head Librarian Sign-In"
                  : stuIdentifier.trim()
                    ? `Student (${stuIdentifier.trim()})`
                    : "Student Face Lock"
          }
          onCapture={handleFaceLockCapture}
          onClose={() => setFaceModalMode(null)}
        />
      )}
    </div>
  );
}

export default App;
