// Curated static imports from assets/All_logo_and_pictures-main & assets/AVAtars
import cLogo from "../../assets/All_logo_and_pictures-main/programming languages/c.svg";
import cppLogo from "../../assets/All_logo_and_pictures-main/programming languages/c++.svg";
import bashLogo from "../../assets/All_logo_and_pictures-main/programming languages/bash.svg";
import pythonLogo from "../../assets/All_logo_and_pictures-main/programming languages/python.svg";
import haskellLogo from "../../assets/All_logo_and_pictures-main/programming languages/haskell.svg";
import tsLogo from "../../assets/All_logo_and_pictures-main/programming languages/typescript.svg";
import javaLogo from "../../assets/All_logo_and_pictures-main/programming languages/java.svg";
import jsLogo from "../../assets/All_logo_and_pictures-main/programming languages/javascript.svg";
import goLogo from "../../assets/All_logo_and_pictures-main/programming languages/go.svg";
import rustLogo from "../../assets/All_logo_and_pictures-main/programming languages/rust.svg";

import postgresLogo from "../../assets/All_logo_and_pictures-main/databases/postgresql.svg";
import mysqlLogo from "../../assets/All_logo_and_pictures-main/databases/mysql.svg";
import mongoLogo from "../../assets/All_logo_and_pictures-main/databases/mongodb.svg";
import redisLogo from "../../assets/All_logo_and_pictures-main/databases/redis.svg";
import cassandraLogo from "../../assets/All_logo_and_pictures-main/databases/cassandra.svg";
import oracleLogo from "../../assets/All_logo_and_pictures-main/databases/oracle.svg";

import flaskLogo from "../../assets/All_logo_and_pictures-main/frameworks/flask.svg";
import djangoLogo from "../../assets/All_logo_and_pictures-main/frameworks/django.svg";
import reactLogo from "../../assets/All_logo_and_pictures-main/frameworks/react.svg";
import nodeLogo from "../../assets/All_logo_and_pictures-main/frameworks/nodejs.svg";
import angularLogo from "../../assets/All_logo_and_pictures-main/frameworks/angular.svg";
import vueLogo from "../../assets/All_logo_and_pictures-main/frameworks/vuejs.svg";
import springLogo from "../../assets/All_logo_and_pictures-main/frameworks/spring.svg";
import androidLogo from "../../assets/All_logo_and_pictures-main/frameworks/android.svg";

import dockerLogo from "../../assets/All_logo_and_pictures-main/cloud/docker.svg";
import gcloudLogo from "../../assets/All_logo_and_pictures-main/cloud/gcloud.svg";
import amazonLogo from "../../assets/All_logo_and_pictures-main/cloud/amazon.svg";
import azureLogo from "../../assets/All_logo_and_pictures-main/cloud/azure.svg";
import githubLogo from "../../assets/All_logo_and_pictures-main/cloud/github.svg";
import gitLogo from "../../assets/All_logo_and_pictures-main/others/git.svg";

import auth0Logo from "../../assets/All_logo_and_pictures-main/social icons/auth0.svg";
import espressifLogo from "../../assets/All_logo_and_pictures-main/social icons/espressif.svg";
import linuxLogo from "../../assets/All_logo_and_pictures-main/social icons/linux.svg";
import raspberryPiLogo from "../../assets/All_logo_and_pictures-main/social icons/raspberry_pi.svg";
import kaggleLogo from "../../assets/All_logo_and_pictures-main/social icons/kaggle.svg";
import vscodeLogo from "../../assets/All_logo_and_pictures-main/text editors/vscode.svg";
import androidStudioLogo from "../../assets/All_logo_and_pictures-main/ides/android-studio.svg";

const AVATAR_IMAGE_MODULES = import.meta.glob<string>("../../assets/AVAtars/*.png", {
  eager: true,
  import: "default",
});

export const BOOK_LOGO_CATEGORIES = [
  "Languages & Core CS",
  "Databases & Storage",
  "Web & App Frameworks",
  "Cloud, Embedded & IoT",
  "Security & Dev Tools",
] as const;

export const BOOK_LOGO_CATALOG = [
  { id: "cpp", label: "C++ / DSA", category: "Languages & Core CS", url: cppLogo },
  { id: "c", label: "C Programming", category: "Languages & Core CS", url: cLogo },
  { id: "python", label: "Python / AI", category: "Languages & Core CS", url: pythonLogo },
  { id: "java", label: "Java OOP", category: "Languages & Core CS", url: javaLogo },
  { id: "javascript", label: "JavaScript", category: "Languages & Core CS", url: jsLogo },
  { id: "js", label: "JS Scripting", category: "Languages & Core CS", url: jsLogo },
  { id: "ts", label: "Discrete / TS", category: "Languages & Core CS", url: tsLogo },
  { id: "haskell", label: "Computation", category: "Languages & Core CS", url: haskellLogo },
  { id: "go", label: "Go Concurrency", category: "Languages & Core CS", url: goLogo },
  { id: "rust", label: "Rust Systems", category: "Languages & Core CS", url: rustLogo },
  { id: "bash", label: "Systems / Shell", category: "Languages & Core CS", url: bashLogo },

  { id: "postgres", label: "PostgreSQL / DB", category: "Databases & Storage", url: postgresLogo },
  { id: "mysql", label: "MySQL Relational", category: "Databases & Storage", url: mysqlLogo },
  { id: "mongo", label: "MongoDB NoSQL", category: "Databases & Storage", url: mongoLogo },
  { id: "redis", label: "Redis Cache", category: "Databases & Storage", url: redisLogo },
  { id: "cassandra", label: "Cassandra", category: "Databases & Storage", url: cassandraLogo },
  { id: "oracle", label: "Oracle DB", category: "Databases & Storage", url: oracleLogo },

  { id: "flask", label: "Flask Backend", category: "Web & App Frameworks", url: flaskLogo },
  { id: "django", label: "Django Web", category: "Web & App Frameworks", url: djangoLogo },
  { id: "react", label: "React UI", category: "Web & App Frameworks", url: reactLogo },
  { id: "node", label: "Node.js Runtime", category: "Web & App Frameworks", url: nodeLogo },
  { id: "angular", label: "Angular SPA", category: "Web & App Frameworks", url: angularLogo },
  { id: "vue", label: "Vue.js", category: "Web & App Frameworks", url: vueLogo },
  { id: "spring", label: "Spring Boot", category: "Web & App Frameworks", url: springLogo },
  { id: "android", label: "Android SDK", category: "Web & App Frameworks", url: androidLogo },

  { id: "espressif", label: "Embedded Systems", category: "Cloud, Embedded & IoT", url: espressifLogo },
  { id: "linux", label: "Linux / OS", category: "Cloud, Embedded & IoT", url: linuxLogo },
  { id: "raspberrypi", label: "Raspberry Pi", category: "Cloud, Embedded & IoT", url: raspberryPiLogo },
  { id: "docker", label: "Networks / Infra", category: "Cloud, Embedded & IoT", url: dockerLogo },
  { id: "gcloud", label: "AI & Cloud", category: "Cloud, Embedded & IoT", url: gcloudLogo },
  { id: "amazon", label: "AWS Cloud", category: "Cloud, Embedded & IoT", url: amazonLogo },
  { id: "azure", label: "Microsoft Azure", category: "Cloud, Embedded & IoT", url: azureLogo },

  { id: "auth0", label: "Security / Auth", category: "Security & Dev Tools", url: auth0Logo },
  { id: "git", label: "Software Eng / Git", category: "Security & Dev Tools", url: gitLogo },
  { id: "github", label: "GitHub Repos", category: "Security & Dev Tools", url: githubLogo },
  { id: "kaggle", label: "Kaggle ML Datasets", category: "Security & Dev Tools", url: kaggleLogo },
  { id: "vscode", label: "VS Code Tools", category: "Security & Dev Tools", url: vscodeLogo },
  { id: "hardware", label: "Digital Logic", category: "Security & Dev Tools", url: androidStudioLogo },
] as const;

export const AVATAR_CATEGORIES = [
  "Vibrant Portraits",
  "Notion Sketches",
  "Cartoon & Bluey",
  "Studio & Teams",
] as const;

const AVATAR_LABEL_OVERRIDES: Record<string, string> = {
  "vibrent-4": "Coral Pop",
  "vibrent-12": "Azure Glow",
  "vibrent-1": "Cobalt Vibe",
  "vibrent-8": "Neon Mint",
  "vibrent-19": "Lavender Dusk",
  "vibrent-22": "Sunset Halo",
  "vibrent-25": "Teal Pulse",
  "vibrent-27": "Berry Ink",
  "notion-9": "Scholar Sketch",
  "notion-2": "Minimalist",
  "notion-5": "Glasses Study",
  "notion-11": "Focus Line",
  "notion-14": "Clean Ink",
  "notion-15": "Library Note",
  "toon-3": "Animated Hero",
  "toon-7": "Campus Toon",
  "toon-9": "Studio Sketch",
  "bluey-2": "Bluey Classic",
  "bluey-5": "Bluey Pastel",
  "bluey-8": "Bluey Bright",
  "teams-4": "Team Lead",
  "teams-2": "Team Analyst",
  "teams-7": "Team Engineer",
  "upstream-6": "Warm Canvas",
  "upstream-3": "Cream Portrait",
  "upstream-11": "Soft Horizon",
};

const AVATAR_GROUP_ORDER: Record<string, number> = {
  vibrent: 0,
  notion: 1,
  toon: 2,
  bluey: 3,
  teams: 4,
  upstream: 5,
};

const AVATAR_GROUP_CATEGORY: Record<string, (typeof AVATAR_CATEGORIES)[number]> = {
  vibrent: "Vibrant Portraits",
  notion: "Notion Sketches",
  toon: "Cartoon & Bluey",
  bluey: "Cartoon & Bluey",
  teams: "Studio & Teams",
  upstream: "Studio & Teams",
};

const AVATAR_GROUP_PREFIX: Record<string, string> = {
  vibrent: "Vibrant",
  notion: "Notion",
  toon: "Toon",
  bluey: "Bluey",
  teams: "Teams",
  upstream: "Upstream",
};

export interface AvatarPreset {
  id: string;
  label: string;
  category: string;
  url: string;
}

export const AVATAR_PRESETS: readonly AvatarPreset[] = Object.entries(AVATAR_IMAGE_MODULES)
  .map(([path, url]) => {
    const filename = path.split("/").pop()?.replace(/\.png$/i, "") ?? path;
    const [group = "avatar", numStr = "0"] = filename.split("_");
    const num = Number.parseInt(numStr, 10) || 0;
    const id = `${group}-${numStr}`;
    const label =
      AVATAR_LABEL_OVERRIDES[id] ??
      `${AVATAR_GROUP_PREFIX[group] ?? group} #${num || numStr}`;
    const category = AVATAR_GROUP_CATEGORY[group] ?? "Vibrant Portraits";
    return { id, label, category, url, group, num };
  })
  .sort((a, b) => {
    const orderA = AVATAR_GROUP_ORDER[a.group] ?? 99;
    const orderB = AVATAR_GROUP_ORDER[b.group] ?? 99;
    if (orderA !== orderB) return orderA - orderB;
    return a.num - b.num;
  })
  .map(({ id, label, category, url }) => ({ id, label, category, url }));

export const BOOK_COVER_PICTURE_PRESETS = [
  {
    id: "tech-circuit",
    label: "Hardware & Logic",
    url: "https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=1200&q=80",
  },
  {
    id: "server-racks",
    label: "Database & Servers",
    url: "https://images.unsplash.com/photo-1558494949-ef010cbdcc31?auto=format&fit=crop&w=1200&q=80",
  },
  {
    id: "stacked-books",
    label: "Reading Stack",
    url: "https://images.unsplash.com/photo-1516979187457-637abb4f9353?auto=format&fit=crop&w=1200&q=80",
  },
  {
    id: "orbital-ai",
    label: "AI & Network",
    url: "https://images.unsplash.com/photo-1451187580459-43490279c0fa?auto=format&fit=crop&w=1200&q=80",
  },
  {
    id: "study-library",
    label: "Study Hall",
    url: "https://images.unsplash.com/photo-1507842217343-583bb7270b66?auto=format&fit=crop&w=1200&q=80",
  },
] as const;
