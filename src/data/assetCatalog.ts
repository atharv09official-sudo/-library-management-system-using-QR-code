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

import vibrent1 from "../../assets/AVAtars/vibrent_1.png";
import vibrent4 from "../../assets/AVAtars/vibrent_4.png";
import vibrent8 from "../../assets/AVAtars/vibrent_8.png";
import vibrent12 from "../../assets/AVAtars/vibrent_12.png";
import vibrent19 from "../../assets/AVAtars/vibrent_19.png";
import vibrent22 from "../../assets/AVAtars/vibrent_22.png";
import vibrent25 from "../../assets/AVAtars/vibrent_25.png";
import vibrent27 from "../../assets/AVAtars/vibrent_27.png";

import notion2 from "../../assets/AVAtars/notion_2.png";
import notion5 from "../../assets/AVAtars/notion_5.png";
import notion9 from "../../assets/AVAtars/notion_9.png";
import notion11 from "../../assets/AVAtars/notion_11.png";
import notion14 from "../../assets/AVAtars/notion_14.png";
import notion15 from "../../assets/AVAtars/notion_15.png";

import toon3 from "../../assets/AVAtars/toon_3.png";
import toon7 from "../../assets/AVAtars/toon_7.png";
import toon9 from "../../assets/AVAtars/toon_9.png";
import bluey2 from "../../assets/AVAtars/bluey_2.png";
import bluey5 from "../../assets/AVAtars/bluey_5.png";
import bluey8 from "../../assets/AVAtars/bluey_8.png";

import teams2 from "../../assets/AVAtars/teams_2.png";
import teams4 from "../../assets/AVAtars/teams_4.png";
import teams7 from "../../assets/AVAtars/teams_7.png";
import upstream3 from "../../assets/AVAtars/upstream_3.png";
import upstream6 from "../../assets/AVAtars/upstream_6.png";
import upstream11 from "../../assets/AVAtars/upstream_11.png";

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

  { id: "espressif", label: "ESP32 / RFID IoT", category: "Cloud, Embedded & IoT", url: espressifLogo },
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

export const AVATAR_PRESETS = [
  { id: "vibrent-4", label: "Coral Pop", category: "Vibrant Portraits", url: vibrent4 },
  { id: "vibrent-12", label: "Azure Glow", category: "Vibrant Portraits", url: vibrent12 },
  { id: "vibrent-1", label: "Cobalt Vibe", category: "Vibrant Portraits", url: vibrent1 },
  { id: "vibrent-8", label: "Neon Mint", category: "Vibrant Portraits", url: vibrent8 },
  { id: "vibrent-19", label: "Lavender Dusk", category: "Vibrant Portraits", url: vibrent19 },
  { id: "vibrent-22", label: "Sunset Halo", category: "Vibrant Portraits", url: vibrent22 },
  { id: "vibrent-25", label: "Teal Pulse", category: "Vibrant Portraits", url: vibrent25 },
  { id: "vibrent-27", label: "Berry Ink", category: "Vibrant Portraits", url: vibrent27 },

  { id: "notion-9", label: "Scholar Sketch", category: "Notion Sketches", url: notion9 },
  { id: "notion-2", label: "Minimalist", category: "Notion Sketches", url: notion2 },
  { id: "notion-5", label: "Glasses Study", category: "Notion Sketches", url: notion5 },
  { id: "notion-11", label: "Focus Line", category: "Notion Sketches", url: notion11 },
  { id: "notion-14", label: "Clean Ink", category: "Notion Sketches", url: notion14 },
  { id: "notion-15", label: "Library Note", category: "Notion Sketches", url: notion15 },

  { id: "toon-3", label: "Animated Hero", category: "Cartoon & Bluey", url: toon3 },
  { id: "toon-7", label: "Campus Toon", category: "Cartoon & Bluey", url: toon7 },
  { id: "toon-9", label: "Studio Sketch", category: "Cartoon & Bluey", url: toon9 },
  { id: "bluey-2", label: "Bluey Classic", category: "Cartoon & Bluey", url: bluey2 },
  { id: "bluey-5", label: "Bluey Pastel", category: "Cartoon & Bluey", url: bluey5 },
  { id: "bluey-8", label: "Bluey Bright", category: "Cartoon & Bluey", url: bluey8 },

  { id: "teams-4", label: "Team Lead", category: "Studio & Teams", url: teams4 },
  { id: "teams-2", label: "Team Analyst", category: "Studio & Teams", url: teams2 },
  { id: "teams-7", label: "Team Engineer", category: "Studio & Teams", url: teams7 },
  { id: "upstream-6", label: "Warm Canvas", category: "Studio & Teams", url: upstream6 },
  { id: "upstream-3", label: "Cream Portrait", category: "Studio & Teams", url: upstream3 },
  { id: "upstream-11", label: "Soft Horizon", category: "Studio & Teams", url: upstream11 },
] as const;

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
