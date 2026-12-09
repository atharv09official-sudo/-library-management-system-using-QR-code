import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, "..");
const DIST_DIR = path.join(ROOT_DIR, "dist");
const PORT = Number(process.env.PORT) || 3001;

const BOOKS_CATALOG = {
  flagship: [
    {
      id: "united-states",
      title: "United States",
      subtitle: "18M reads",
      label: "Grokipedia",
      category: "Geopolitics & History",
      readTime: "42 min edition",
      summary:
        "A living synthesis of constitutional history, industrial eras, institutions, and civic milestones across fifty states.",
      spineColor: "#181924",
      textColor: "#FFFFFF",
      coverColor: "#1C2538",
      cover: {
        src: "https://images.unsplash.com/photo-1419640303358-44f0d27f48e7?auto=format&fit=crop&w=1200&q=80",
        alt: "A desk lamp beside a stack of old books",
      },
    },
    {
      id: "oppenheimer",
      title: "J. Robert Oppenheimer",
      subtitle: "9.4M reads",
      label: "Grokipedia",
      category: "Physics & Biography",
      readTime: "36 min edition",
      summary:
        "From quantum theory at Göttingen to Los Alamos and the postwar conscience of modern physics.",
      spineColor: "#EDE3CF",
      textColor: "#2A2A2A",
      coverColor: "#E4D9C2",
      cover: {
        src: "https://images.unsplash.com/photo-1529047033375-f402d3da24ca?auto=format&fit=crop&w=1200&q=80",
        alt: "Window light falling on a beige wall",
      },
    },
    {
      id: "wikipedia",
      title: "Wikipedia",
      subtitle: "12M reads",
      label: "Grokipedia",
      category: "Knowledge Systems",
      readTime: "28 min edition",
      summary:
        "How an open collaborative encyclopedia reshaped citation, consensus, and the architecture of public knowledge.",
      spineColor: "#E6DABE",
      textColor: "#2A2A2A",
      coverColor: "#E9DFC6",
      cover: {
        src: "https://images.unsplash.com/photo-1601059683522-02ae0eeff25c?auto=format&fit=crop&w=1200&q=80",
        alt: "Sheer curtains and a small table in morning light",
      },
    },
    {
      id: "elon-musk",
      title: "Elon Musk",
      subtitle: "21M reads",
      label: "Grokipedia",
      category: "Technology & Industry",
      readTime: "34 min edition",
      summary:
        "Orbital launch economics, electric drivetrains, neural interfaces, and the engineering bets behind them.",
      spineColor: "#A9482A",
      textColor: "#FFFFFF",
      coverColor: "#A9482A",
      cover: {
        src: "https://images.unsplash.com/photo-1777761670019-d5f59e0bee3b?auto=format&fit=crop&w=1200&q=80",
        alt: "A red curtain and a clock on a cabinet in warm light",
      },
    },
    {
      id: "artificial-intelligence",
      title: "Artificial Intelligence",
      subtitle: "16M reads",
      label: "Grokipedia",
      category: "Computation",
      readTime: "45 min edition",
      summary:
        "From symbolic logic and perceptrons to transformer scaling laws and reasoning architectures.",
      spineColor: "#1D2B3A",
      textColor: "#FFFFFF",
      coverColor: "#223346",
      cover: {
        src: "https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=1200&q=80",
        alt: "Macro circuit board traces in low light",
      },
    },
    {
      id: "silk-road",
      title: "The Silk Road",
      subtitle: "7.8M reads",
      label: "Grokipedia",
      category: "Trade & Civilization",
      readTime: "38 min edition",
      summary:
        "Caravan routes, paper-making, astronomy, and cultural exchange linking Chang'an to the Mediterranean.",
      spineColor: "#C59B5F",
      textColor: "#1F1A14",
      coverColor: "#B78C4F",
      cover: {
        src: "https://images.unsplash.com/photo-1509316785289-025f5b846b35?auto=format&fit=crop&w=1200&q=80",
        alt: "Golden desert dunes at dusk",
      },
    },
    {
      id: "quantum-mechanics",
      title: "Quantum Mechanics",
      subtitle: "13M reads",
      label: "Grokipedia",
      category: "Theoretical Physics",
      readTime: "40 min edition",
      summary:
        "Wave-particle duality, entanglement, Copenhagen and many-worlds interpretations, and quantum devices.",
      spineColor: "#141A26",
      textColor: "#EDE3CF",
      coverColor: "#1A2233",
      cover: {
        src: "https://images.unsplash.com/photo-1451187580459-43490279c0fa?auto=format&fit=crop&w=1200&q=80",
        alt: "Luminous orbital network over Earth",
      },
    },
    {
      id: "renaissance",
      title: "The Renaissance",
      subtitle: "10M reads",
      label: "Grokipedia",
      category: "Art & Humanism",
      readTime: "35 min edition",
      summary:
        "Florentine workshops, linear perspective, anatomy, and the rediscovery of classical manuscripts.",
      spineColor: "#6B2D26",
      textColor: "#F5EDE0",
      coverColor: "#78332B",
      cover: {
        src: "https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?auto=format&fit=crop&w=1200&q=80",
        alt: "Open hardcover book in warm light",
      },
    },
    {
      id: "human-genome",
      title: "Human Genome",
      subtitle: "8.9M reads",
      label: "Grokipedia",
      category: "Molecular Biology",
      readTime: "32 min edition",
      summary:
        "Three billion base pairs, shotgun sequencing, CRISPR editing, and precision medicine.",
      spineColor: "#243B32",
      textColor: "#F4EFE6",
      coverColor: "#2B463B",
      cover: {
        src: "https://images.unsplash.com/photo-1532187863486-abf9dbad1b69?auto=format&fit=crop&w=1200&q=80",
        alt: "Glassware in a quiet laboratory",
      },
    },
    {
      id: "apollo-program",
      title: "Apollo Program",
      subtitle: "15M reads",
      label: "Grokipedia",
      category: "Aerospace History",
      readTime: "37 min edition",
      summary:
        "Saturn V propulsion, guidance computers, lunar orbit rendezvous, and the six crewed landings.",
      spineColor: "#D8CFC0",
      textColor: "#1F2128",
      coverColor: "#CFC4B2",
      cover: {
        src: "https://images.unsplash.com/photo-1446776811953-b23d57bd21aa?auto=format&fit=crop&w=1200&q=80",
        alt: "Earth horizon seen from orbit",
      },
    },
    {
      id: "roman-republic",
      title: "Roman Republic",
      subtitle: "11M reads",
      label: "Grokipedia",
      category: "Classical History",
      readTime: "44 min edition",
      summary:
        "Consular checks, Mediterranean expansion, agrarian reform, and the transition to imperial rule.",
      spineColor: "#4A2320",
      textColor: "#F2E9DC",
      coverColor: "#582B27",
      cover: {
        src: "https://images.unsplash.com/photo-1552832230-c0197dd311b5?auto=format&fit=crop&w=1200&q=80",
        alt: "Roman stone arches at golden hour",
      },
    },
    {
      id: "internet-protocol",
      title: "Internet Protocol",
      subtitle: "9.1M reads",
      label: "Grokipedia",
      category: "Network Architecture",
      readTime: "29 min edition",
      summary:
        "Packet switching from ARPANET to BGP, DNS, and the open standards powering global routing.",
      spineColor: "#273043",
      textColor: "#FFFFFF",
      coverColor: "#2F3A52",
      cover: {
        src: "https://images.unsplash.com/photo-1558494949-ef010cbdcc31?auto=format&fit=crop&w=1200&q=80",
        alt: "Illuminated data center racks",
      },
    },
  ],
  archive: [
    {
      id: "printing-press",
      title: "Movable Type",
      subtitle: "6.2M reads",
      label: "Archive",
      category: "Media & Craft",
      readTime: "24 min edition",
      summary:
        "How metal punches, rag paper, and ink turned scattered manuscripts into Europe's first information network.",
      spineColor: "#23302B",
      textColor: "#F6F1E7",
      coverColor: "#283932",
      cover: {
        src: "https://images.unsplash.com/photo-1457369804613-52c61a468e7d?auto=format&fit=crop&w=1200&q=80",
        alt: "Open pages of an archival book",
      },
    },
    {
      id: "general-relativity",
      title: "General Relativity",
      subtitle: "11M reads",
      label: "Archive",
      category: "Astrophysics",
      readTime: "39 min edition",
      summary:
        "Spacetime curvature, gravitational lensing, and a century of precision tests from Mercury to LIGO.",
      spineColor: "#1B2336",
      textColor: "#FFFFFF",
      coverColor: "#202A42",
      cover: {
        src: "https://images.unsplash.com/photo-1462331940025-496dfbfc7564?auto=format&fit=crop&w=1200&q=80",
        alt: "Deep space nebula",
      },
    },
    {
      id: "alexandria",
      title: "Library of Alexandria",
      subtitle: "8.7M reads",
      label: "Archive",
      category: "Classical Antiquity",
      readTime: "31 min edition",
      summary:
        "Scroll catalogues, Hellenistic scholarship, and the enduring myth of the universal library.",
      spineColor: "#E8DCC4",
      textColor: "#24201A",
      coverColor: "#DFD1B4",
      cover: {
        src: "https://images.unsplash.com/photo-1507842217343-583bb7270b66?auto=format&fit=crop&w=1200&q=80",
        alt: "Warm sunlit library shelves",
      },
    },
    {
      id: "turing",
      title: "Alan Turing",
      subtitle: "14M reads",
      label: "Archive",
      category: "Computation",
      readTime: "33 min edition",
      summary:
        "Universal machines, Bletchley Park cryptanalysis, and the foundational paper on machine intelligence.",
      spineColor: "#8C3B2B",
      textColor: "#FFFFFF",
      coverColor: "#994130",
      cover: {
        src: "https://images.unsplash.com/photo-1516979187457-637abb4f9353?auto=format&fit=crop&w=1200&q=80",
        alt: "Vintage stacked volumes",
      },
    },
    {
      id: "marie-curie",
      title: "Marie Curie",
      subtitle: "9.8M reads",
      label: "Archive",
      category: "Radiochemistry",
      readTime: "30 min edition",
      summary:
        "Isolating polonium and radium, two Nobel prizes, and pioneering mobile radiography units.",
      spineColor: "#2E3548",
      textColor: "#F5F2EB",
      coverColor: "#363F56",
      cover: {
        src: "https://images.unsplash.com/photo-1532094349884-543bc11b234d?auto=format&fit=crop&w=1200&q=80",
        alt: "Laboratory glass flasks",
      },
    },
    {
      id: "industrial-revolution",
      title: "Steam & Iron",
      subtitle: "7.4M reads",
      label: "Archive",
      category: "Economic History",
      readTime: "36 min edition",
      summary:
        "Watt condensers, textile mills, rail timetables, and the mechanization of modern cities.",
      spineColor: "#4F3D2D",
      textColor: "#F6EFE4",
      coverColor: "#5C4735",
      cover: {
        src: "https://images.unsplash.com/photo-1513475382585-d06e58bcb0e0?auto=format&fit=crop&w=1200&q=80",
        alt: "Old leather-bound volumes",
      },
    },
    {
      id: "ada-lovelace",
      title: "Ada Lovelace",
      subtitle: "8.1M reads",
      label: "Archive",
      category: "Early Computing",
      readTime: "26 min edition",
      summary:
        "Notes on the Analytical Engine and the conceptual leap from arithmetic to symbolic computation.",
      spineColor: "#E0D3BC",
      textColor: "#231F1A",
      coverColor: "#D6C7AC",
      cover: {
        src: "https://images.unsplash.com/photo-1455390582262-044cdead277a?auto=format&fit=crop&w=1200&q=80",
        alt: "Fountain pen resting on manuscript paper",
      },
    },
    {
      id: "cartography",
      title: "Age of Cartography",
      subtitle: "5.9M reads",
      label: "Archive",
      category: "Navigation",
      readTime: "34 min edition",
      summary:
        "Portolan charts, Mercator projections, marine chronometers, and mapping the coastlines.",
      spineColor: "#1F363D",
      textColor: "#F2EFE9",
      coverColor: "#26424A",
      cover: {
        src: "https://images.unsplash.com/photo-1524661135-423995f22d0b?auto=format&fit=crop&w=1200&q=80",
        alt: "Antique world map detail",
      },
    },
    {
      id: "bauhaus",
      title: "Bauhaus",
      subtitle: "6.5M reads",
      label: "Archive",
      category: "Design & Architecture",
      readTime: "27 min edition",
      summary:
        "Weimar and Dessau workshops uniting typography, industrial furniture, and modernist architecture.",
      spineColor: "#B34A2F",
      textColor: "#FFFFFF",
      coverColor: "#BF5236",
      cover: {
        src: "https://images.unsplash.com/photo-1513694203232-719a280e022f?auto=format&fit=crop&w=1200&q=80",
        alt: "Minimalist architectural interior",
      },
    },
    {
      id: "euler",
      title: "Leonhard Euler",
      subtitle: "7.2M reads",
      label: "Archive",
      category: "Mathematics",
      readTime: "31 min edition",
      summary:
        "Graph theory, complex analysis, polyhedral formulas, and the notation of modern mathematics.",
      spineColor: "#191C26",
      textColor: "#EDE3CF",
      coverColor: "#212533",
      cover: {
        src: "https://images.unsplash.com/photo-1509228468518-180dd4864904?auto=format&fit=crop&w=1200&q=80",
        alt: "Chalkboard equations in dim light",
      },
    },
  ],
};

const subscribers = new Set();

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
      if (raw.length > 64 * 1024) {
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
    sendJson(res, 200, { status: "ok", subscribers: subscribers.size });
    return;
  }

  if (url.pathname === "/api/books" && req.method === "GET") {
    sendJson(res, 200, BOOKS_CATALOG);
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
          ? "You are already subscribed to the weekly digest."
          : "Welcome aboard — you are subscribed to the weekly shelf digest.",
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
