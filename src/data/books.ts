import { AVATAR_PRESETS, BOOK_LOGO_CATALOG } from "./assetCatalog";

const logoById = (id: string) =>
  BOOK_LOGO_CATALOG.find((item) => item.id === id)?.url || BOOK_LOGO_CATALOG[0].url;

export type BookState = "Available" | "Allotted" | "Consented" | "Issued";
export type AllotmentState =
  | "Allotted"
  | "Consented"
  | "Issued"
  | "Returned"
  | "Declined"
  | "Expired";

export interface BookEdition {
  id: string;
  qrCode: string;
  rfidUid?: string;
  title: string;
  author: string;
  subtitle: string;
  label: string;
  category: string;
  shelf: string;
  status: BookState;
  state?: BookState;
  totalCopies?: number;
  availableCopies?: number;
  demandScore: number;
  summary: string;
  spineColor: string;
  textColor: string;
  coverColor: string;
  iconUrl?: string;
  cover: {
    src: string;
    alt: string;
  };
}

export interface StudentMember {
  rollNo: string;
  enrolmentNo: string;
  name: string;
  qrId: string;
  rfidUid?: string;
  department: string;
  className?: string;
  division?: string;
  role: string;
  avatarBg: string;
  initials: string;
  avatarUrl: string;
  age?: number;
  year?: string;
  semester?: string;
  cgpa?: string;
  graduationYear?: string;
  college?: string;
  phone?: string;
  email?: string;
  linkedin?: string;
  github?: string;
  preferredSubjects?: string;
  studyModePref?: string;
  readinessScore?: number;
  streakDays?: number;
  points?: number;
  status?: "Active" | "Detained" | "Archived";
  alertPermission?: "Verified" | "Pending" | "Revoked";
  faceEnabled?: boolean;
  badges?: { title: string; level: string }[];
}

export interface AllotmentRecord {
  id: string;
  book_id: string;
  book_rfid_uid: string;
  book_title: string;
  book_summary: string;
  student_enrolment_no: string;
  student_name: string;
  student_rfid_uid: string;
  student_email: string;
  department: string;
  class_name: string;
  division: string;
  state: AllotmentState;
  pickup_slot: string;
  loan_days: number;
  penalty_rate: number;
  consent_accepted: number;
  consent_at: string;
  expires_at: string;
  created_at: string;
  issued_at: string;
  due_at: string;
  returned_at: string;
  daysOverdue?: number;
}

export interface TransactionRecord {
  id: string;
  allotment_id: string;
  student_enrolment_no: string;
  student_rfid_uid: string;
  student_name: string;
  book_rfid_uid: string;
  book_title: string;
  mode: string;
  detail: string;
  penalty_amount: number;
  created_at: string;
}

export interface PenaltyRecord {
  id: string;
  transaction_id: string;
  allotment_id: string;
  student_enrolment_no: string;
  student_name: string;
  book_rfid_uid: string;
  book_title: string;
  days_overdue: number;
  amount: number;
  status: "Unpaid" | "Paid" | "Waived";
  created_at: string;
  paid_at: string;
}

export interface DeviceLogRecord {
  id: string;
  device_key: string;
  uid: string;
  mode: "intake" | "handover" | "return";
  student_uid: string;
  book_found: number;
  book_title: string;
  status: string;
  message: string;
  handled_by_admin: number;
  created_at: string;
}

export interface AdminAlertRecord {
  id: string;
  kind: string;
  title: string;
  message: string;
  is_read: number;
  created_at: string;
}

export const PROJECT_TEAM: StudentMember[] = [
  {
    rollNo: "04",
    enrolmentNo: "24213200111",
    name: "Mamata Kashinath Adake",
    qrId: "RFID-STU-0111",
    rfidUid: "RFID-STU-0111",
    department: "Computer Science & Engineering",
    className: "TY",
    division: "A",
    role: "RFID & Backend Module",
    avatarBg: "#1E2A3A",
    initials: "MA",
    avatarUrl: AVATAR_PRESETS[0].url,
    age: 20,
    year: "Third Year",
    semester: "Semester 6",
    cgpa: "9.05",
    graduationYear: "2027",
    college: "YCP College of Engineering, Ichalkaranji",
    phone: "+91 98230 00111",
    email: "mamata.adake@ycp.edu.in",
    linkedin: "linkedin.com/in/mamata-adake",
    github: "github.com/mamata-adake",
    preferredSubjects: "Python, Flask, QR Systems, DBMS",
    studyModePref: "Morning Quiet Zone",
    readinessScore: 86,
    streakDays: 14,
    points: 420,
    status: "Active",
    badges: [
      { title: "Consistent Reader", level: "Mastery Level" },
      { title: "Zero-Fine Streak", level: "Gold Level" },
      { title: "QR Counter Pro", level: "Verified" },
    ],
  },
  {
    rollNo: "16",
    enrolmentNo: "24213200125",
    name: "Shravni Pravin Dambe",
    qrId: "RFID-STU-0125",
    rfidUid: "RFID-STU-0125",
    department: "Computer Science & Engineering",
    className: "TY",
    division: "A",
    role: "Database & Alerts",
    avatarBg: "#A9482A",
    initials: "SD",
    avatarUrl: AVATAR_PRESETS[1].url,
    age: 20,
    year: "Third Year",
    semester: "Semester 6",
    cgpa: "8.92",
    graduationYear: "2027",
    college: "YCP College of Engineering, Ichalkaranji",
    phone: "+91 98230 00125",
    email: "shravni.dambe@ycp.edu.in",
    linkedin: "linkedin.com/in/shravni-dambe",
    github: "github.com/shravni-dambe",
    preferredSubjects: "SQLite, MySQL, SMTP Automation, Networks",
    studyModePref: "Afternoon Group Study",
    readinessScore: 84,
    streakDays: 11,
    points: 380,
    status: "Active",
    badges: [
      { title: "Consistent Reader", level: "Mastery Level" },
      { title: "Zero-Fine Streak", level: "Gold Level" },
      { title: "Database Architect", level: "Verified" },
    ],
  },
  {
    rollNo: "18",
    enrolmentNo: "24213200127",
    name: "Aftab Allauddin Desai",
    qrId: "RFID-STU-0127",
    rfidUid: "RFID-STU-0127",
    department: "Computer Science & Engineering",
    className: "TY",
    division: "B",
    role: "AI Recommendation Engine",
    avatarBg: "#243B32",
    initials: "AD",
    avatarUrl: AVATAR_PRESETS[2].url,
    age: 21,
    year: "Third Year",
    semester: "Semester 6",
    cgpa: "8.88",
    graduationYear: "2027",
    college: "YCP College of Engineering, Ichalkaranji",
    phone: "+91 98230 00127",
    email: "aftab.desai@ycp.edu.in",
    linkedin: "linkedin.com/in/aftab-desai",
    github: "github.com/aftab-desai",
    preferredSubjects: "Machine Learning, scikit-learn, Algorithms",
    studyModePref: "Evening Research",
    readinessScore: 88,
    streakDays: 16,
    points: 460,
    status: "Active",
    badges: [
      { title: "AI Discovery Pioneer", level: "Mastery Level" },
      { title: "Zero-Fine Streak", level: "Gold Level" },
      { title: "Research Scholar", level: "Verified" },
    ],
  },
  {
    rollNo: "24",
    enrolmentNo: "24213200137",
    name: "Ananya Anil Ghosarwade",
    qrId: "RFID-STU-0137",
    rfidUid: "RFID-STU-0137",
    department: "Computer Science & Engineering",
    className: "TY",
    division: "B",
    role: "UI/UX & Admin Portal",
    avatarBg: "#6B2D26",
    initials: "AG",
    avatarUrl: AVATAR_PRESETS[3].url,
    age: 20,
    year: "Third Year",
    semester: "Semester 6",
    cgpa: "9.12",
    graduationYear: "2027",
    college: "YCP College of Engineering, Ichalkaranji",
    phone: "+91 98230 00137",
    email: "ananya.ghosarwade@ycp.edu.in",
    linkedin: "linkedin.com/in/ananya-ghosarwade",
    github: "github.com/ananya-ghosarwade",
    preferredSubjects: "React.js, Node.js, UI Engineering, Operating Systems",
    studyModePref: "Morning Quiet Zone",
    readinessScore: 91,
    streakDays: 19,
    points: 510,
    status: "Active",
    badges: [
      { title: "Consistent Reader", level: "Mastery Level" },
      { title: "Zero-Fine Streak", level: "Executive Level" },
      { title: "UI Craft Champion", level: "Verified" },
    ],
  },
];

export const FACULTY_MENTORS = [
  {
    name: "Mr. M. J. Kanase",
    role: "Project Guide",
    initials: "MK",
    avatarUrl: AVATAR_PRESETS[4].url,
  },
  {
    name: "Mr. R. A. Hatgine",
    role: "Head of Dept. (CSE)",
    initials: "RH",
    avatarUrl: AVATAR_PRESETS[5].url,
  },
  {
    name: "Mr. A. P. Kothali",
    role: "Principal, YCP",
    initials: "AK",
    avatarUrl: AVATAR_PRESETS[6].url,
  },
];

export const LIBRARY_BOOKS: BookEdition[] = [
  {
    id: "dsa-cormen",
    qrCode: "E280-101A",
    rfidUid: "E280-101A",
    title: "Data Structures & Algorithms",
    author: "T. H. Cormen",
    subtitle: "Available · Rack A1",
    label: "E280-101A",
    category: "Core CS",
    shelf: "Rack A1",
    status: "Available",
    totalCopies: 6,
    availableCopies: 6,
    demandScore: 98,
    summary:
      "Asymptotic analysis, trees, graphs, dynamic programming, and greedy algorithms for undergraduate CSE.",
    spineColor: "#181924",
    textColor: "#FFFFFF",
    coverColor: "#1C2538",
    iconUrl: logoById("cpp"),
    cover: {
      src: "https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=1200&q=80",
      alt: "Circuit traces",
    },
  },
  {
    id: "os-silberschatz",
    qrCode: "E280-102B",
    rfidUid: "E280-102B",
    title: "Operating Systems",
    author: "A. Silberschatz",
    subtitle: "Issued · Rack A3",
    label: "E280-102B",
    category: "Systems",
    shelf: "Rack A3",
    status: "Issued",
    totalCopies: 6,
    availableCopies: 5,
    demandScore: 94,
    summary:
      "Process scheduling, concurrency, deadlocks, virtual memory, and file system internals.",
    spineColor: "#EDE3CF",
    textColor: "#2A2A2A",
    coverColor: "#E4D9C2",
    iconUrl: logoById("linux"),
    cover: {
      src: "https://images.unsplash.com/photo-1529047033375-f402d3da24ca?auto=format&fit=crop&w=1200&q=80",
      alt: "Warm sunlit wall",
    },
  },
  {
    id: "dbms-korth",
    qrCode: "E280-103C",
    rfidUid: "E280-103C",
    title: "Database Management",
    author: "H. F. Korth",
    subtitle: "Available · Rack B2",
    label: "E280-103C",
    category: "Databases",
    shelf: "Rack B2",
    status: "Available",
    totalCopies: 6,
    availableCopies: 6,
    demandScore: 96,
    summary:
      "Relational algebra, SQL, normalization, indexing, ACID transactions, and recovery.",
    spineColor: "#A9482A",
    textColor: "#FFFFFF",
    coverColor: "#A9482A",
    iconUrl: logoById("postgres"),
    cover: {
      src: "https://images.unsplash.com/photo-1558494949-ef010cbdcc31?auto=format&fit=crop&w=1200&q=80",
      alt: "Server racks",
    },
  },
  {
    id: "ai-russell",
    qrCode: "E280-104D",
    rfidUid: "E280-104D",
    title: "Artificial Intelligence",
    author: "S. Russell & P. Norvig",
    subtitle: "Available · Rack C1",
    label: "E280-104D",
    category: "AI & ML",
    shelf: "Rack C1",
    status: "Available",
    totalCopies: 6,
    availableCopies: 6,
    demandScore: 99,
    summary:
      "Intelligent agents, heuristic search, probabilistic reasoning, machine learning, and NLP.",
    spineColor: "#1D2B3A",
    textColor: "#FFFFFF",
    coverColor: "#223346",
    iconUrl: logoById("gcloud"),
    cover: {
      src: "https://images.unsplash.com/photo-1451187580459-43490279c0fa?auto=format&fit=crop&w=1200&q=80",
      alt: "Orbital network",
    },
  },
  {
    id: "cn-tanenbaum",
    qrCode: "E280-105E",
    rfidUid: "E280-105E",
    title: "Computer Networks",
    author: "A. S. Tanenbaum",
    subtitle: "Allotted · Rack B4",
    label: "E280-105E",
    category: "Networking",
    shelf: "Rack B4",
    status: "Allotted",
    totalCopies: 6,
    availableCopies: 5,
    demandScore: 91,
    summary:
      "OSI & TCP/IP layers, packet switching, routing protocols, congestion control, and network security.",
    spineColor: "#E6DABE",
    textColor: "#2A2A2A",
    coverColor: "#E9DFC6",
    iconUrl: logoById("docker"),
    cover: {
      src: "https://images.unsplash.com/photo-1601059683522-02ae0eeff25c?auto=format&fit=crop&w=1200&q=80",
      alt: "Morning curtains",
    },
  },
  {
    id: "python-flask",
    qrCode: "E280-106F",
    rfidUid: "E280-106F",
    title: "Python & Flask Web Apps",
    author: "M. Grinberg",
    subtitle: "Available · Rack C4",
    label: "E280-106F",
    category: "Web Backend",
    shelf: "Rack C4",
    status: "Available",
    totalCopies: 6,
    availableCopies: 6,
    demandScore: 93,
    summary:
      "RESTful APIs, SQLite/MySQL integration, QR code library workflows, and SMTP background scheduling.",
    spineColor: "#243B32",
    textColor: "#F4EFE6",
    coverColor: "#2B463B",
    iconUrl: logoById("flask"),
    cover: {
      src: "https://images.unsplash.com/photo-1516979187457-637abb4f9353?auto=format&fit=crop&w=1200&q=80",
      alt: "Stacked books",
    },
  },
  {
    id: "ml-scikit",
    qrCode: "E280-107G",
    rfidUid: "E280-107G",
    title: "Machine Learning Systems",
    author: "A. Géron",
    subtitle: "Available · Rack C2",
    label: "E280-107G",
    category: "AI & ML",
    shelf: "Rack C2",
    status: "Available",
    totalCopies: 6,
    availableCopies: 6,
    demandScore: 95,
    summary:
      "Collaborative filtering, demand forecasting, scikit-learn pipelines, and pandas feature engineering.",
    spineColor: "#6B2D26",
    textColor: "#F5EDE0",
    coverColor: "#78332B",
    iconUrl: logoById("python"),
    cover: {
      src: "https://images.unsplash.com/photo-1509228468518-180dd4864904?auto=format&fit=crop&w=1200&q=80",
      alt: "Equations on board",
    },
  },
  {
    id: "se-pressman",
    qrCode: "E280-108H",
    rfidUid: "E280-108H",
    title: "Software Engineering",
    author: "R. S. Pressman",
    subtitle: "Available · Rack D1",
    label: "E280-108H",
    category: "Engineering",
    shelf: "Rack D1",
    status: "Available",
    totalCopies: 6,
    availableCopies: 6,
    demandScore: 87,
    summary:
      "Layered architecture, agile workflows, requirement analysis, and automated system testing.",
    spineColor: "#C59B5F",
    textColor: "#1F1A14",
    coverColor: "#B78C4F",
    iconUrl: logoById("git"),
    cover: {
      src: "https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?auto=format&fit=crop&w=1200&q=80",
      alt: "Open hardcover book",
    },
  },
  {
    id: "toc-sipser",
    qrCode: "E280-109J",
    rfidUid: "E280-109J",
    title: "Theory of Computation",
    author: "M. Sipser",
    subtitle: "Available · Rack A5",
    label: "E280-109J",
    category: "Core CS",
    shelf: "Rack A5",
    status: "Available",
    totalCopies: 6,
    availableCopies: 6,
    demandScore: 84,
    summary:
      "Finite automata, context-free grammars, Turing machines, decidability, and NP-completeness.",
    spineColor: "#273043",
    textColor: "#FFFFFF",
    coverColor: "#2F3A52",
    iconUrl: logoById("haskell"),
    cover: {
      src: "https://images.unsplash.com/photo-1457369804613-52c61a468e7d?auto=format&fit=crop&w=1200&q=80",
      alt: "Open book pages",
    },
  },
  {
    id: "discrete-rosen",
    qrCode: "E280-110K",
    rfidUid: "E280-110K",
    title: "Discrete Mathematics",
    author: "K. H. Rosen",
    subtitle: "Available · Rack A2",
    label: "E280-110K",
    category: "Mathematics",
    shelf: "Rack A2",
    status: "Available",
    totalCopies: 6,
    availableCopies: 6,
    demandScore: 89,
    summary:
      "Propositional logic, combinatorics, graph theory, recurrence relations, and algebraic structures.",
    spineColor: "#D8CFC0",
    textColor: "#1F2128",
    coverColor: "#CFC4B2",
    iconUrl: logoById("ts"),
    cover: {
      src: "https://images.unsplash.com/photo-1507842217343-583bb7270b66?auto=format&fit=crop&w=1200&q=80",
      alt: "Library shelves",
    },
  },
  {
    id: "cyber-stallings",
    qrCode: "E280-111L",
    rfidUid: "E280-111L",
    title: "Cryptography & Security",
    author: "W. Stallings",
    subtitle: "Available · Rack D3",
    label: "E280-111L",
    category: "Security",
    shelf: "Rack D3",
    status: "Available",
    totalCopies: 6,
    availableCopies: 6,
    demandScore: 90,
    summary:
      "Symmetric ciphers, RSA, digital signatures, authentication protocols, and RFID identity integrity.",
    spineColor: "#4A2320",
    textColor: "#F2E9DC",
    coverColor: "#582B27",
    iconUrl: logoById("auth0"),
    cover: {
      src: "https://images.unsplash.com/photo-1419640303358-44f0d27f48e7?auto=format&fit=crop&w=1200&q=80",
      alt: "Desk lamp and books",
    },
  },
  {
    id: "digital-morris",
    qrCode: "E280-112M",
    rfidUid: "E280-112M",
    title: "Digital Logic Design",
    author: "M. Morris Mano",
    subtitle: "Available · Rack D2",
    label: "E280-112M",
    category: "Hardware",
    shelf: "Rack D2",
    status: "Available",
    totalCopies: 6,
    availableCopies: 6,
    demandScore: 86,
    summary:
      "Boolean algebra, combinational circuits, sequential registers, and microcontroller architecture.",
    spineColor: "#2E3548",
    textColor: "#F5F2EB",
    coverColor: "#363F56",
    iconUrl: logoById("espressif"),
    cover: {
      src: "https://images.unsplash.com/photo-1513475382585-d06e58bcb0e0?auto=format&fit=crop&w=1200&q=80",
      alt: "Bound volumes",
    },
  },
];
