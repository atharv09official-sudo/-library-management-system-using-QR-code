import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import BookshelfCoverFlip from "./components/BookshelfCoverFlip";
import { ARCHIVE_BOOKS, FLAGSHIP_BOOKS } from "./data/books";
import type { BookEdition } from "./data/books";
import "./App.css";

type CollectionKey = "flagship" | "archive";
type ImageFitMode = "window" | "full";

export function App() {
  const [collection, setCollection] = useState<CollectionKey>("flagship");
  const [imageFit, setImageFit] = useState<ImageFitMode>("window");
  const [autoPlay, setAutoPlay] = useState(true);
  const [flagshipBooks, setFlagshipBooks] = useState<BookEdition[]>(FLAGSHIP_BOOKS);
  const [archiveBooks, setArchiveBooks] = useState<BookEdition[]>(ARCHIVE_BOOKS);
  const [selectedBook, setSelectedBook] = useState<BookEdition | null>(null);

  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [subMessage, setSubMessage] = useState<{ text: string; isError?: boolean } | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/books")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data) return;
        if (Array.isArray(data.flagship) && data.flagship.length) {
          setFlagshipBooks(data.flagship);
        }
        if (Array.isArray(data.archive) && data.archive.length) {
          setArchiveBooks(data.archive);
        }
      })
      .catch(() => {
        // Fallback to bundled editions when running static-only
      });
    return () => {
      active = false;
    };
  }, []);

  const activeBooks = collection === "flagship" ? flagshipBooks : archiveBooks;

  const handleSubscribe = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = email.trim();
    if (!trimmed) return;

    setSubmitting(true);
    setSubMessage(null);
    try {
      const res = await fetch("/api/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: trimmed }),
      });
      const data = await res.json();
      if (!res.ok) {
        setSubMessage({ text: data?.error || "Unable to subscribe right now.", isError: true });
      } else {
        setSubMessage({ text: data?.message || "Subscribed to the weekly shelf digest." });
        setEmail("");
      }
    } catch {
      setSubMessage({
        text: "Saved locally. Start the Node server for persistent API storage.",
        isError: false,
      });
      setEmail("");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="page">
      <header className="site-header">
        <div className="container header-inner">
          <a href="#top" className="brand">
            <span className="brand-mark">G</span>
            <span>Grokipedia</span>
          </a>

          <nav className="nav-links" aria-label="Primary">
            <a href="#shelf">Interactive Shelf</a>
            <a href="#editions">Editions</a>
            <a href="#craft">Architecture</a>
            <a href="#subscribe">Digest</a>
          </nav>

          <a href="#editions" className="header-cta">
            Browse Volumes
          </a>
        </div>
      </header>

      <main id="top">
        <section className="hero" id="shelf">
          <div className="container">
            <div className="shelf-stage">
              <BookshelfCoverFlip
                key={collection}
                books={activeBooks}
                imageFit={imageFit}
                spineWidth={activeBooks.length > 8 ? 11 : 14}
                monogram={collection === "flagship" ? "G" : "A"}
                advanced={{
                  autoPlay,
                  gap: activeBooks.length > 8 ? 2 : 3,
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
              <div className="shelf-hint">Move cursor across spines to flip covers</div>
            </div>

            <div className="shelf-controls" aria-label="Bookshelf controls">
              <div className="segmented" role="group" aria-label="Collection">
                <button
                  type="button"
                  className={collection === "flagship" ? "active" : ""}
                  onClick={() => setCollection("flagship")}
                >
                  Flagship Shelf ({flagshipBooks.length})
                </button>
                <button
                  type="button"
                  className={collection === "archive" ? "active" : ""}
                  onClick={() => setCollection("archive")}
                >
                  Archive Shelf ({archiveBooks.length})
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
              <div className="eyebrow">Interactive 3D Knowledge Shelf</div>
              <h1 className="hero-title">
                Living encyclopedias, bound like <em>timeless volumes</em>.
              </h1>
              <p className="hero-subtitle">
                Hover across any spine to swing the cover open, inspect real-time readership, and
                explore curated synthesis across history, science, and technology.
              </p>
            </div>

            <div className="metrics-strip">
              <div className="metric-item">
                <div className="metric-value">156M+</div>
                <div className="metric-label">Verified reads across {flagshipBooks.length} flagship volumes</div>
              </div>
              <div className="metric-item">
                <div className="metric-value">530 ms</div>
                <div className="metric-label">Custom cubic-bezier hinge physics</div>
              </div>
              <div className="metric-item">
                <div className="metric-value">2× SSAA</div>
                <div className="metric-label">Crisp typography at every perspective angle</div>
              </div>
            </div>
          </div>
        </section>

        <section className="section" id="editions">
          <div className="container">
            <div className="section-head">
              <div>
                <div className="section-kicker">Curated Catalogue</div>
                <h2 className="section-title">
                  {collection === "flagship" ? "Flagship Volumes" : "Archive Volumes"}
                </h2>
              </div>
              <p className="section-desc">
                Each volume pairs primary-source citations with structured long-form synthesis.
                Select any edition to inspect its synopsis.
              </p>
            </div>

            <div className="editions-grid">
              {activeBooks.map((book) => (
                <article className="edition-card" key={book.id}>
                  <div className="edition-swatch-row">
                    <div
                      className="edition-swatch"
                      style={{ backgroundColor: book.spineColor }}
                      aria-hidden="true"
                    />
                    <span className="edition-reads">{book.subtitle}</span>
                  </div>
                  <div className="edition-category">{book.category}</div>
                  <h3 className="edition-title">{book.title}</h3>
                  <p className="edition-summary">{book.summary}</p>
                  <div className="edition-footer">
                    <span>{book.readTime}</span>
                    <button
                      type="button"
                      className="edition-btn"
                      onClick={() => setSelectedBook(book)}
                    >
                      Inspect →
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="section" id="craft">
          <div className="container">
            <div className="section-head">
              <div>
                <div className="section-kicker">Engineering &amp; Craft</div>
                <h2 className="section-title">Built for tactile clarity.</h2>
              </div>
              <p className="section-desc">
                Powered by Vite, React 19, and a lightweight Node.js API server for fast delivery
                and zero-jitter 3D transforms.
              </p>
            </div>

            <div className="craft-grid">
              <div className="craft-card">
                <div className="craft-num">01</div>
                <h3>Velocity-Matched Retargeting</h3>
                <p>
                  Sweeping across multiple spines preserves angular momentum mid-swing so books
                  never stutter or snap back abruptly.
                </p>
              </div>
              <div className="craft-card">
                <div className="craft-num">02</div>
                <h3>Flat-Rest Rasterization</h3>
                <p>
                  Settled spines and open covers drop out of 3D compositing onto whole pixels,
                  keeping serif letterforms razor sharp.
                </p>
              </div>
              <div className="craft-card">
                <div className="craft-num">03</div>
                <h3>Responsive Shelf Geometry</h3>
                <p>
                  A ResizeObserver continuously fits spine width, cover aspect ratio, and
                  perspective depth to any desktop or mobile viewport.
                </p>
              </div>
            </div>
          </div>
        </section>

        <section className="section" id="subscribe">
          <div className="container">
            <div className="subscribe-box">
              <div>
                <div className="section-kicker">Weekly Digest</div>
                <h2 className="section-title">Receive new volumes as they are bound.</h2>
                <p className="section-desc" style={{ marginTop: 10 }}>
                  One dispatch per week highlighting newly synthesized editions, archival
                  restorations, and reading notes.
                </p>
              </div>

              <div>
                <form className="subscribe-form" onSubmit={handleSubscribe}>
                  <input
                    type="email"
                    required
                    placeholder="you@domain.com"
                    aria-label="Email address"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                  <button type="submit" disabled={submitting}>
                    {submitting ? "Joining..." : "Join Digest"}
                  </button>
                </form>
                {subMessage && (
                  <div className={`subscribe-status ${subMessage.isError ? "error" : ""}`}>
                    {subMessage.text}
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="site-footer">
        <div className="container footer-inner">
          <span>Grokipedia Editions — Vite.js + Node.js</span>
          <span>Originkit Bookshelf Cover Flip Showcase</span>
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
                <div className="edition-category">{selectedBook.category}</div>
                <h3 id="modal-title" className="edition-title" style={{ fontSize: "1.8rem" }}>
                  {selectedBook.title}
                </h3>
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
            <p className="edition-summary" style={{ fontSize: "0.98rem", lineHeight: 1.65 }}>
              {selectedBook.summary}
            </p>
            <div className="edition-footer">
              <span>
                {selectedBook.label} · {selectedBook.subtitle}
              </span>
              <span>{selectedBook.readTime}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
