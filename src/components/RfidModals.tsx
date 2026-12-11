import { useMemo, useState } from "react";
import type { ChangeEvent, FormEvent } from "react";
import {
  AlertTriangle,
  BookOpen,
  Calendar,
  Camera,
  Check,
  CheckCircle2,
  Clock,
  Cpu,
  Layers,
  Plus,
  Radio,
  Search,
  ShieldAlert,
  Sparkles,
  UserCheck,
  X,
} from "lucide-react";
import type {
  AllotmentRecord,
  BookEdition,
  PenaltyRecord,
  StudentMember,
} from "../data/books";
import {
  AVATAR_CATEGORIES,
  AVATAR_PRESETS,
  BOOK_COVER_PICTURE_PRESETS,
  BOOK_LOGO_CATALOG,
  BOOK_LOGO_CATEGORIES,
} from "../data/assetCatalog";

interface AdminIntakePopupProps {
  scan: { uid: string; known: boolean; book: BookEdition | null; message?: string };
  books: BookEdition[];
  students: StudentMember[];
  allotments: AllotmentRecord[];
  penalties: PenaltyRecord[];
  issueLimit: number;
  onClose: () => void;
  onAllocate: (bookUid: string, studentEnrolmentNo: string) => Promise<boolean>;
  onQuickRegisterBook: (payload: {
    rfidUid: string;
    title: string;
    author: string;
    category: string;
    shelf: string;
    totalCopies: number;
    iconUrl: string;
    coverSrc: string;
  }) => Promise<BookEdition | null>;
}

export function AdminIntakePopupModal({
  scan,
  books,
  students,
  allotments,
  penalties,
  issueLimit,
  onClose,
  onAllocate,
  onQuickRegisterBook,
}: AdminIntakePopupProps) {
  const matchedBook =
    books.find((b) => (b.rfidUid || b.qrCode).toUpperCase() === scan.uid.toUpperCase()) || scan.book;

  const [deptFilter, setDeptFilter] = useState("All");
  const [classFilter, setClassFilter] = useState("All");
  const [divFilter, setDivFilter] = useState("All");
  const [selectedEnrol, setSelectedEnrol] = useState(students[0]?.enrolmentNo || "");
  const [submitting, setSubmitting] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  // Quick register form if UID is unknown
  const [regTitle, setRegTitle] = useState("");
  const [regAuthor, setRegAuthor] = useState("Faculty Press");
  const [regCategory, setRegCategory] = useState("Core CS");
  const [regShelf, setRegShelf] = useState("Rack E1");
  const [regCopies, setRegCopies] = useState(5);

  const departments = useMemo(
    () => Array.from(new Set(students.map((s) => s.department).filter(Boolean))),
    [students]
  );

  const filteredStudents = useMemo(() => {
    return students.filter((s) => {
      if (deptFilter !== "All" && s.department !== deptFilter) return false;
      if (classFilter !== "All" && (s.className || "TY") !== classFilter) return false;
      if (divFilter !== "All" && (s.division || "A") !== divFilter) return false;
      return true;
    });
  }, [students, deptFilter, classFilter, divFilter]);

  const activeStudent =
    filteredStudents.find((s) => s.enrolmentNo === selectedEnrol) || filteredStudents[0] || null;

  const unpaidAmount = useMemo(() => {
    if (!activeStudent) return 0;
    return penalties
      .filter((p) => p.student_enrolment_no === activeStudent.enrolmentNo && p.status === "Unpaid")
      .reduce((sum, p) => sum + p.amount, 0);
  }, [activeStudent, penalties]);

  const activeIssuesCount = useMemo(() => {
    if (!activeStudent) return 0;
    return allotments.filter(
      (a) =>
        a.student_enrolment_no === activeStudent.enrolmentNo &&
        (a.state === "Allotted" || a.state === "Consented" || a.state === "Issued")
    ).length;
  }, [activeStudent, allotments]);

  const availCopies = matchedBook
    ? matchedBook.availableCopies ?? (matchedBook.status === "Available" ? 1 : 0)
    : 0;
  const totalCopies = matchedBook
    ? matchedBook.totalCopies ?? Math.max(availCopies, 1)
    : 0;
  const bookReady = Boolean(matchedBook && availCopies > 0);
  const penaltyClear = unpaidAmount === 0;
  const underLimit = activeIssuesCount < issueLimit;
  const eligible = Boolean(matchedBook && bookReady && activeStudent && penaltyClear && underLimit);

  const handleRegSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!regTitle.trim()) return;
    setSubmitting(true);
    setLocalError(null);
    const created = await onQuickRegisterBook({
      rfidUid: scan.uid,
      title: regTitle.trim(),
      author: regAuthor.trim() || "Faculty Press",
      category: regCategory.trim() || "Core CS",
      shelf: regShelf.trim() || "Rack E1",
      totalCopies: Math.max(1, regCopies || 5),
      iconUrl: BOOK_LOGO_CATALOG[0].url,
      coverSrc: BOOK_COVER_PICTURE_PRESETS[0].url,
    });
    setSubmitting(false);
    if (!created) setLocalError("Unable to register RFID tag.");
  };

  const handleAllocateClick = async () => {
    if (!matchedBook || !activeStudent) return;
    setSubmitting(true);
    setLocalError(null);
    const ok = await onAllocate(matchedBook.rfidUid || matchedBook.qrCode, activeStudent.enrolmentNo);
    setSubmitting(false);
    if (ok) onClose();
  };

  return (
    <div className="admin-modal-backdrop" role="dialog" aria-modal="true" onClick={onClose}>
      <div
        className="admin-modal-card"
        style={{ maxWidth: 680 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 12,
            paddingBottom: 14,
            borderBottom: "1px solid #eceef2",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <span className="kept-icon-badge blue">
              <Radio size={15} />
            </span>
            <div>
              <strong style={{ fontSize: "1.05rem", color: "#111315" }}>
                ESP32 Intake Scan Detected · Allocate Window
              </strong>
              <div style={{ fontSize: "0.78rem", color: "#6b7280" }}>
                Tag UID: <code className="font-mono">{scan.uid}</code>
              </div>
            </div>
          </div>
          <button type="button" className="admin-mini-btn" onClick={onClose}>
            <X size={14} /> Close
          </button>
        </div>

        {!matchedBook ? (
          <form onSubmit={handleRegSubmit} style={{ marginTop: 16 }}>
            <div
              className="kept-card"
              style={{ background: "#fffbeb", borderColor: "#fde68a", marginBottom: 16 }}
            >
              <strong style={{ color: "#92400e", fontSize: "0.9rem" }}>
                Unregistered RFID Tag ({scan.uid})
              </strong>
              <div style={{ fontSize: "0.8rem", color: "#78350f", marginTop: 2 }}>
                Register this ESP32 tag to the library catalogue first, then allocate immediately.
              </div>
            </div>

            <div className="admin-create-user-grid" style={{ gridTemplateColumns: "1fr 1fr" }}>
              <div>
                <label className="field-label" htmlFor="quick-title">
                  Book Title *
                </label>
                <input
                  id="quick-title"
                  className="text-box"
                  placeholder="Enter book title"
                  value={regTitle}
                  onChange={(e) => setRegTitle(e.target.value)}
                  required
                />
              </div>
              <div>
                <label className="field-label" htmlFor="quick-author">
                  Author
                </label>
                <input
                  id="quick-author"
                  className="text-box"
                  value={regAuthor}
                  onChange={(e) => setRegAuthor(e.target.value)}
                />
              </div>
              <div>
                <label className="field-label" htmlFor="quick-cat">
                  Category
                </label>
                <input
                  id="quick-cat"
                  className="text-box"
                  value={regCategory}
                  onChange={(e) => setRegCategory(e.target.value)}
                />
              </div>
              <div>
                <label className="field-label" htmlFor="quick-shelf">
                  Shelf Rack
                </label>
                <input
                  id="quick-shelf"
                  className="text-box"
                  value={regShelf}
                  onChange={(e) => setRegShelf(e.target.value)}
                />
              </div>
              <div>
                <label className="field-label" htmlFor="quick-copies">
                  Stock Copies
                </label>
                <input
                  id="quick-copies"
                  type="number"
                  min={1}
                  max={200}
                  className="text-box"
                  value={regCopies}
                  onChange={(e) => setRegCopies(Math.max(1, Number(e.target.value) || 1))}
                />
              </div>
            </div>

            {localError && <div className="subscribe-status error">{localError}</div>}

            <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 16 }}>
              <button type="submit" className="kept-primary-black-btn inline" disabled={submitting}>
                <Plus size={14} />
                <span>{submitting ? "Registering..." : "Register Tag as Available Book"}</span>
              </button>
            </div>
          </form>
        ) : (
          <div style={{ marginTop: 16 }}>
            <div
              className="kept-card"
              style={{
                display: "flex",
                gap: 14,
                alignItems: "center",
                marginBottom: 16,
                background: "#f8fafc",
              }}
            >
              <img
                src={matchedBook.cover.src}
                alt={matchedBook.title}
                style={{
                  width: 54,
                  height: 72,
                  borderRadius: 8,
                  objectFit: "cover",
                  border: "1px solid #e2e8f0",
                  flexShrink: 0,
                }}
              />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                  <strong style={{ fontSize: "1rem", color: "#111315" }}>{matchedBook.title}</strong>
                  <span
                    className={`status-badge ${matchedBook.status.toLowerCase()}`}
                  >
                    {matchedBook.status}
                  </span>
                </div>
                <div style={{ fontSize: "0.78rem", color: "#6b7280", marginTop: 2 }}>
                  by {matchedBook.author} · {matchedBook.category} · {matchedBook.shelf}
                </div>
                <p style={{ fontSize: "0.79rem", color: "#4b5563", margin: "4px 0 0" }}>
                  {matchedBook.summary}
                </p>
              </div>
            </div>

            <div className="field-label">Step 1 · Target by Department / Class / Division</div>
            <div className="admin-create-user-grid" style={{ marginTop: 6, marginBottom: 12 }}>
              <select
                className="text-box"
                aria-label="Filter department"
                value={deptFilter}
                onChange={(e) => setDeptFilter(e.target.value)}
              >
                <option value="All">All Departments</option>
                {departments.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
              <select
                className="text-box"
                aria-label="Filter class"
                value={classFilter}
                onChange={(e) => setClassFilter(e.target.value)}
              >
                <option value="All">All Classes (FY/SY/TY)</option>
                <option value="FY">FY</option>
                <option value="SY">SY</option>
                <option value="TY">TY</option>
              </select>
              <select
                className="text-box"
                aria-label="Filter division"
                value={divFilter}
                onChange={(e) => setDivFilter(e.target.value)}
              >
                <option value="All">All Divisions</option>
                <option value="A">Division A</option>
                <option value="B">Division B</option>
                <option value="C">Division C</option>
              </select>
            </div>

            <div className="auth-field">
              <label className="field-label" htmlFor="alloc-stu-select">
                Step 2 · Select Student ({filteredStudents.length} matching)
              </label>
              <select
                id="alloc-stu-select"
                className="text-box"
                value={activeStudent?.enrolmentNo || ""}
                onChange={(e) => setSelectedEnrol(e.target.value)}
              >
                {filteredStudents.map((s) => (
                  <option key={s.enrolmentNo} value={s.enrolmentNo}>
                    {s.name} · Roll {s.rollNo} · {s.className || "TY"}-{s.division || "A"} ·{" "}
                    {s.rfidUid || s.qrId}
                  </option>
                ))}
              </select>
            </div>

            <div
              className="kept-card"
              style={{
                padding: "12px 14px",
                background: "#f9fafb",
                display: "grid",
                gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
                gap: 8,
                fontSize: "0.78rem",
                marginBottom: 16,
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <CheckCircle2 size={14} color="#10b981" />
                <span>Tag Registered ({matchedBook.rfidUid || matchedBook.qrCode})</span>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                {bookReady ? (
                  <CheckCircle2 size={14} color="#10b981" />
                ) : (
                  <ShieldAlert size={14} color="#dc2626" />
                )}
                <span>
                  Stock: {availCopies}/{totalCopies} Available
                </span>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                {penaltyClear ? (
                  <CheckCircle2 size={14} color="#10b981" />
                ) : (
                  <AlertTriangle size={14} color="#dc2626" />
                )}
                <span>Unpaid Penalty: ₹{unpaidAmount}</span>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                {underLimit ? (
                  <CheckCircle2 size={14} color="#10b981" />
                ) : (
                  <AlertTriangle size={14} color="#dc2626" />
                )}
                <span>
                  Issue Limit: {activeIssuesCount}/{issueLimit} active
                </span>
              </div>
            </div>

            {localError && <div className="subscribe-status error">{localError}</div>}

            <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
              <button type="button" className="admin-mini-btn" onClick={onClose}>
                Cancel
              </button>
              <button
                type="button"
                className="kept-primary-black-btn inline"
                disabled={!eligible || submitting}
                onClick={handleAllocateClick}
                style={!eligible ? { opacity: 0.45, cursor: "not-allowed" } : undefined}
              >
                <UserCheck size={14} />
                <span>{submitting ? "Allocating..." : "Allocate Book to Student"}</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

interface StudentConsentModalProps {
  allotment: AllotmentRecord;
  book?: BookEdition;
  loanDays: number;
  penaltyRate: number;
  onClose: () => void;
  onRespond: (
    allotmentId: string,
    payload: { decision: "consent" | "decline"; pickupSlot?: string; consentAccepted?: boolean }
  ) => Promise<boolean>;
}

const PICKUP_WINDOWS = [
  "09:30 AM – 11:00 AM",
  "11:30 AM – 01:00 PM",
  "02:00 PM – 03:30 PM",
  "04:00 PM – 05:15 PM",
];

export function StudentAllotmentConsentModal({
  allotment,
  book,
  loanDays,
  penaltyRate,
  onClose,
  onRespond,
}: StudentConsentModalProps) {
  const [step, setStep] = useState<"prompt" | "slot">("prompt");
  const [pickupDate, setPickupDate] = useState(() => {
    const tmrw = new Date(Date.now() + 86400000);
    return tmrw.toISOString().slice(0, 10);
  });
  const [pickupWindow, setPickupWindow] = useState(PICKUP_WINDOWS[0]);
  const [consentChecked, setConsentChecked] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleDecline = async () => {
    setSubmitting(true);
    setErrorMsg(null);
    const ok = await onRespond(allotment.id, { decision: "decline" });
    setSubmitting(false);
    if (ok) onClose();
  };

  const handleConsentSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!consentChecked) {
      setErrorMsg(`Please check the penalty consent box (Rs ${penaltyRate}/day after due date).`);
      return;
    }
    setSubmitting(true);
    setErrorMsg(null);
    const ok = await onRespond(allotment.id, {
      decision: "consent",
      pickupSlot: `${pickupDate} · ${pickupWindow}`,
      consentAccepted: true,
    });
    setSubmitting(false);
    if (ok) onClose();
  };

  return (
    <div className="admin-modal-backdrop" role="dialog" aria-modal="true" onClick={onClose}>
      <div
        className="admin-modal-card"
        style={{ maxWidth: 560 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            paddingBottom: 12,
            borderBottom: "1px solid #eceef2",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <span className="kept-icon-badge amber">
              <Cpu size={15} />
            </span>
            <div>
              <strong style={{ fontSize: "1rem", color: "#111315" }}>
                New Library Allotment Request
              </strong>
              <div style={{ fontSize: "0.76rem", color: "#6b7280" }}>
                RFID Tag: <code className="font-mono">{allotment.book_rfid_uid}</code> · Expires within
                24h
              </div>
            </div>
          </div>
          <button type="button" className="admin-mini-btn" onClick={onClose}>
            <X size={14} /> Later
          </button>
        </div>

        <div
          className="kept-card"
          style={{ display: "flex", gap: 14, marginTop: 16, background: "#f8fafc" }}
        >
          {book?.cover?.src && (
            <img
              src={book.cover.src}
              alt={allotment.book_title}
              style={{
                width: 62,
                height: 84,
                borderRadius: 8,
                objectFit: "cover",
                border: "1px solid #e2e8f0",
                flexShrink: 0,
              }}
            />
          )}
          <div>
            <h3 style={{ margin: "0 0 4px", fontSize: "1.08rem", color: "#111315" }}>
              {allotment.book_title}
            </h3>
            <p style={{ margin: 0, fontSize: "0.82rem", color: "#4b5563", lineHeight: 1.45 }}>
              {allotment.book_summary}
            </p>
          </div>
        </div>

        {step === "prompt" ? (
          <div style={{ marginTop: 18 }}>
            <div
              className="kept-card"
              style={{
                background: "#eff6ff",
                borderColor: "#bfdbfe",
                textAlign: "center",
                padding: 18,
              }}
            >
              <strong style={{ fontSize: "1.04rem", color: "#1e3a8a" }}>
                Do you want to proceed with borrowing this book?
              </strong>
              <p style={{ margin: "6px 0 0", fontSize: "0.8rem", color: "#1e40af" }}>
                If Yes, select your pickup slot and accept the {loanDays}-day loan &amp; Rs{" "}
                {penaltyRate}/day overdue terms.
              </p>
            </div>

            <div
              style={{
                display: "flex",
                justifyContent: "flex-end",
                gap: 10,
                marginTop: 18,
              }}
            >
              <button
                type="button"
                className="admin-mini-btn"
                style={{ background: "#fef2f2", borderColor: "#fecaca", color: "#b91c1c" }}
                disabled={submitting}
                onClick={handleDecline}
              >
                <X size={14} /> No, Decline Book
              </button>
              <button
                type="button"
                className="kept-primary-black-btn inline"
                onClick={() => setStep("slot")}
              >
                <Check size={14} /> Yes, Proceed
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleConsentSubmit} style={{ marginTop: 16 }}>
            <div className="admin-create-user-grid" style={{ gridTemplateColumns: "1fr 1fr" }}>
              <div>
                <label className="field-label" htmlFor="pickup-date">
                  <Calendar size={12} /> Pickup Date
                </label>
                <input
                  id="pickup-date"
                  type="date"
                  className="text-box"
                  value={pickupDate}
                  onChange={(e) => setPickupDate(e.target.value)}
                  required
                />
              </div>
              <div>
                <label className="field-label" htmlFor="pickup-window">
                  <Clock size={12} /> Time Window
                </label>
                <select
                  id="pickup-window"
                  className="text-box"
                  value={pickupWindow}
                  onChange={(e) => setPickupWindow(e.target.value)}
                >
                  {PICKUP_WINDOWS.map((w) => (
                    <option key={w} value={w}>
                      {w}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div
              className="kept-card"
              style={{
                marginTop: 14,
                padding: 12,
                background: "#f9fafb",
                fontSize: "0.8rem",
                color: "#374151",
              }}
            >
              <div>
                <BookOpen size={13} style={{ verticalAlign: "middle", marginRight: 6 }} />
                Fixed Loan Duration (Admin Policy): <strong>{loanDays} days</strong> from counter
                RFID handover
              </div>
              <label
                style={{
                  display: "flex",
                  alignItems: "flex-start",
                  gap: 8,
                  marginTop: 10,
                  fontWeight: 600,
                  color: "#111315",
                  cursor: "pointer",
                }}
              >
                <input
                  type="checkbox"
                  checked={consentChecked}
                  onChange={(e) => setConsentChecked(e.target.checked)}
                  style={{ marginTop: 3 }}
                />
                <span>
                  I accept the penalty policy: Rs {penaltyRate}/day after due date if returned late.
                </span>
              </label>
            </div>

            {errorMsg && <div className="subscribe-status error">{errorMsg}</div>}

            <div style={{ display: "flex", justifyContent: "space-between", marginTop: 16 }}>
              <button
                type="button"
                className="admin-mini-btn"
                onClick={() => setStep("prompt")}
              >
                ← Back
              </button>
              <button
                type="submit"
                className="kept-primary-black-btn inline"
                disabled={submitting}
              >
                <CheckCircle2 size={14} />
                <span>{submitting ? "Saving Consent..." : "Confirm Consent & Book Slot"}</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

interface AvatarPickerModalProps {
  selectedUrl: string;
  onSelect: (url: string) => void;
  onUploadFile: (e: ChangeEvent<HTMLInputElement>) => void;
  onClose: () => void;
}

export function AvatarPickerModal({
  selectedUrl,
  onSelect,
  onUploadFile,
  onClose,
}: AvatarPickerModalProps) {
  const [activeCat, setActiveCat] = useState<string>("All");

  const visibleSections = useMemo(() => {
    const cats = activeCat === "All" ? [...AVATAR_CATEGORIES] : [activeCat];
    return cats
      .map((cat) => ({
        title: cat,
        items: AVATAR_PRESETS.filter((p) => p.category === cat),
      }))
      .filter((sec) => sec.items.length > 0);
  }, [activeCat]);

  return (
    <div className="admin-modal-backdrop" role="dialog" aria-modal="true" onClick={onClose}>
      <div
        className="admin-modal-card"
        style={{ maxWidth: 680, maxHeight: "86vh", display: "flex", flexDirection: "column" }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 12,
            paddingBottom: 14,
            borderBottom: "1px solid #eceef2",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <span className="kept-icon-badge blue">
              <Sparkles size={15} />
            </span>
            <div>
              <strong style={{ fontSize: "1.05rem", color: "#111315" }}>
                Select Profile Avatar (PFP Gallery)
              </strong>
              <div style={{ fontSize: "0.78rem", color: "#6b7280" }}>
                Organized by style section · or upload an image from your local drive
              </div>
            </div>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <label className="pfp-upload-label" style={{ margin: 0 }}>
              <Camera size={13} />
              <span>Upload from Drive</span>
              <input
                type="file"
                accept="image/*"
                style={{ display: "none" }}
                onChange={(e) => {
                  onUploadFile(e);
                  onClose();
                }}
              />
            </label>
            <button type="button" className="admin-mini-btn" onClick={onClose}>
              <X size={14} /> Close
            </button>
          </div>
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 14, marginBottom: 10 }}>
          {["All", ...AVATAR_CATEGORIES].map((cat) => (
            <button
              key={cat}
              type="button"
              className={`kept-seg-btn ${activeCat === cat ? "active" : ""}`}
              style={{
                background: activeCat === cat ? "#111315" : "#f3f4f6",
                color: activeCat === cat ? "#ffffff" : "#374151",
                borderRadius: 999,
                padding: "5px 12px",
                fontSize: "0.76rem",
                fontWeight: 600,
              }}
              onClick={() => setActiveCat(cat)}
            >
              {cat}
            </button>
          ))}
        </div>

        <div style={{ overflowY: "auto", paddingRight: 4, flex: 1 }}>
          {visibleSections.map((section) => (
            <div key={section.title} style={{ marginTop: 14 }}>
              <div
                style={{
                  fontSize: "0.74rem",
                  fontWeight: 700,
                  textTransform: "uppercase",
                  letterSpacing: "0.06em",
                  color: "#6b7280",
                  marginBottom: 8,
                  paddingBottom: 4,
                  borderBottom: "1px solid #f1f5f9",
                }}
              >
                {section.title} ({section.items.length})
              </div>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fill, minmax(92px, 1fr))",
                  gap: 10,
                }}
              >
                {section.items.map((preset) => {
                  const isSelected = selectedUrl === preset.url;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => {
                        onSelect(preset.url);
                        onClose();
                      }}
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        alignItems: "center",
                        gap: 6,
                        padding: 10,
                        borderRadius: 12,
                        border: isSelected ? "2px solid #2563eb" : "1px solid #e5e7eb",
                        background: isSelected ? "#eff6ff" : "#ffffff",
                        cursor: "pointer",
                        position: "relative",
                      }}
                    >
                      <img
                        src={preset.url}
                        alt={preset.label}
                        style={{
                          width: 48,
                          height: 48,
                          borderRadius: "50%",
                          objectFit: "cover",
                          border: "1px solid rgba(15,23,42,0.1)",
                        }}
                      />
                      <span
                        style={{
                          fontSize: "0.72rem",
                          fontWeight: 600,
                          color: isSelected ? "#1d4ed8" : "#374151",
                          textAlign: "center",
                        }}
                      >
                        {preset.label}
                      </span>
                      {isSelected && (
                        <span
                          style={{
                            position: "absolute",
                            top: 6,
                            right: 6,
                            width: 16,
                            height: 16,
                            borderRadius: "50%",
                            background: "#2563eb",
                            color: "#fff",
                            display: "inline-flex",
                            alignItems: "center",
                            justifyContent: "center",
                          }}
                        >
                          <Check size={10} />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

interface CourseIconPickerModalProps {
  selectedUrl: string;
  onSelect: (url: string) => void;
  onClose: () => void;
}

export function CourseIconPickerModal({
  selectedUrl,
  onSelect,
  onClose,
}: CourseIconPickerModalProps) {
  const [activeCat, setActiveCat] = useState<string>("All");
  const [query, setQuery] = useState("");

  const visibleSections = useMemo(() => {
    const q = query.trim().toLowerCase();
    const cats = activeCat === "All" ? [...BOOK_LOGO_CATEGORIES] : [activeCat];
    return cats
      .map((cat) => ({
        title: cat,
        items: BOOK_LOGO_CATALOG.filter(
          (item) =>
            item.category === cat &&
            (!q || item.label.toLowerCase().includes(q) || item.category.toLowerCase().includes(q))
        ),
      }))
      .filter((sec) => sec.items.length > 0);
  }, [activeCat, query]);

  return (
    <div className="admin-modal-backdrop" role="dialog" aria-modal="true" onClick={onClose}>
      <div
        className="admin-modal-card"
        style={{ maxWidth: 680, maxHeight: "86vh", display: "flex", flexDirection: "column" }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 12,
            paddingBottom: 14,
            borderBottom: "1px solid #eceef2",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <span className="kept-icon-badge green">
              <Layers size={15} />
            </span>
            <div>
              <strong style={{ fontSize: "1.05rem", color: "#111315" }}>
                Select Course / Subject Icon
              </strong>
              <div style={{ fontSize: "0.78rem", color: "#6b7280" }}>
                Grouped by curriculum discipline · Languages, Databases, Frameworks, IoT &amp; Tools
              </div>
            </div>
          </div>
          <button type="button" className="admin-mini-btn" onClick={onClose}>
            <X size={14} /> Close
          </button>
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center", marginTop: 12 }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 6,
              padding: "6px 10px",
              borderRadius: 10,
              border: "1px solid #e2e8f0",
              background: "#f8fafc",
              flex: "1 1 180px",
            }}
          >
            <Search size={14} color="#6b7280" />
            <input
              type="text"
              placeholder="Search course icon (Python, ESP32, MySQL...)"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              style={{
                border: "none",
                outline: "none",
                background: "transparent",
                fontSize: "0.8rem",
                width: "100%",
              }}
            />
          </div>
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 10, marginBottom: 8 }}>
          {["All", ...BOOK_LOGO_CATEGORIES].map((cat) => (
            <button
              key={cat}
              type="button"
              className={`kept-seg-btn ${activeCat === cat ? "active" : ""}`}
              style={{
                background: activeCat === cat ? "#111315" : "#f3f4f6",
                color: activeCat === cat ? "#ffffff" : "#374151",
                borderRadius: 999,
                padding: "5px 11px",
                fontSize: "0.74rem",
                fontWeight: 600,
              }}
              onClick={() => setActiveCat(cat)}
            >
              {cat}
            </button>
          ))}
        </div>

        <div style={{ overflowY: "auto", paddingRight: 4, flex: 1 }}>
          {visibleSections.map((section) => (
            <div key={section.title} style={{ marginTop: 14 }}>
              <div
                style={{
                  fontSize: "0.74rem",
                  fontWeight: 700,
                  textTransform: "uppercase",
                  letterSpacing: "0.06em",
                  color: "#6b7280",
                  marginBottom: 8,
                  paddingBottom: 4,
                  borderBottom: "1px solid #f1f5f9",
                }}
              >
                {section.title} ({section.items.length})
              </div>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fill, minmax(112px, 1fr))",
                  gap: 10,
                }}
              >
                {section.items.map((logo) => {
                  const isSelected = selectedUrl === logo.url;
                  return (
                    <button
                      key={logo.id}
                      type="button"
                      onClick={() => {
                        onSelect(logo.url);
                        onClose();
                      }}
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        alignItems: "center",
                        gap: 6,
                        padding: "10px 8px",
                        borderRadius: 12,
                        border: isSelected ? "2px solid #059669" : "1px solid #e5e7eb",
                        background: isSelected ? "#ecfdf5" : "#ffffff",
                        cursor: "pointer",
                        position: "relative",
                      }}
                    >
                      <img
                        src={logo.url}
                        alt={logo.label}
                        style={{ width: 32, height: 32, objectFit: "contain" }}
                      />
                      <span
                        style={{
                          fontSize: "0.72rem",
                          fontWeight: 600,
                          color: isSelected ? "#065f46" : "#374151",
                          textAlign: "center",
                          lineHeight: 1.2,
                        }}
                      >
                        {logo.label}
                      </span>
                      {isSelected && (
                        <span
                          style={{
                            position: "absolute",
                            top: 6,
                            right: 6,
                            width: 16,
                            height: 16,
                            borderRadius: "50%",
                            background: "#059669",
                            color: "#fff",
                            display: "inline-flex",
                            alignItems: "center",
                            justifyContent: "center",
                          }}
                        >
                          <Check size={10} />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
