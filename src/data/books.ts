export interface BookEdition {
  id: string;
  qrCode: string;
  title: string;
  author: string;
  subtitle: string;
  label: string;
  category: string;
  shelf: string;
  status: "Available" | "Issued";
  demandScore: number;
  summary: string;
  spineColor: string;
  textColor: string;
  coverColor: string;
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
  department: string;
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
  badges?: { title: string; level: string }[];
}

function makeAvatarDataUri(initials: string, bg: string, fg = "#FCF9F2"): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96"><rect width="96" height="96" rx="48" fill="${bg}"/><circle cx="48" cy="36" r="15" fill="${fg}" fill-opacity="0.22"/><path d="M22 84c4-16 16-24 26-24s22 8 26 24" fill="${fg}" fill-opacity="0.22"/><text x="48" y="56" text-anchor="middle" font-family="Georgia,serif" font-size="28" font-weight="600" fill="${fg}">${initials}</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export const PROJECT_TEAM: StudentMember[] = [
  {
    rollNo: "04",
    enrolmentNo: "24213200111",
    name: "Mamata Kashinath Adake",
    qrId: "STU-QR-24213200111",
    department: "Computer Science & Engineering",
    role: "QR & Backend Module",
    avatarBg: "#1E2A3A",
    initials: "MA",
    avatarUrl: makeAvatarDataUri("MA", "#1E2A3A"),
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
    qrId: "STU-QR-24213200125",
    department: "Computer Science & Engineering",
    role: "Database & Alerts",
    avatarBg: "#A9482A",
    initials: "SD",
    avatarUrl: makeAvatarDataUri("SD", "#A9482A"),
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
    qrId: "STU-QR-24213200127",
    department: "Computer Science & Engineering",
    role: "AI Recommendation Engine",
    avatarBg: "#243B32",
    initials: "AD",
    avatarUrl: makeAvatarDataUri("AD", "#243B32"),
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
    qrId: "STU-QR-24213200137",
    department: "Computer Science & Engineering",
    role: "UI/UX & Admin Portal",
    avatarBg: "#6B2D26",
    initials: "AG",
    avatarUrl: makeAvatarDataUri("AG", "#6B2D26"),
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
    avatarUrl: makeAvatarDataUri("MK", "#3E3832"),
  },
  {
    name: "Mr. R. A. Hatgine",
    role: "Head of Dept. (CSE)",
    initials: "RH",
    avatarUrl: makeAvatarDataUri("RH", "#4A2320"),
  },
  {
    name: "Mr. A. P. Kothali",
    role: "Principal, YCP",
    initials: "AK",
    avatarUrl: makeAvatarDataUri("AK", "#181924"),
  },
];

export const LIBRARY_BOOKS: BookEdition[] = [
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
