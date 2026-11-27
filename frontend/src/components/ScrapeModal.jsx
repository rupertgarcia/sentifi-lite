import { useState } from "react";
import { Modal } from "react-bootstrap";
import { AlertCircle, Link2 } from "lucide-react";
import { scrapePostUrl } from "../api/projects.api.js";

const FB_URL = /^https?:\/\/([a-z0-9-]+\.)?(facebook\.com|fb\.com|fb\.watch)\/.+/i;

export default function ScrapeModal({ show, projectId, onClose, onScraped }) {
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const reset = () => {
    setUrl("");
    setError("");
    setBusy(false);
  };

  const handleClose = () => {
    if (busy) return;
    reset();
    onClose();
  };

  const submit = async (e) => {
    e.preventDefault();
    const trimmed = url.trim();
    if (!FB_URL.test(trimmed)) {
      setError("Enter a valid public Facebook post URL.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const res = await scrapePostUrl(projectId, trimmed);
      reset();
      onScraped?.(res?.data ?? res);
    } catch (err) {
      setError(
        err?.response?.data?.detail ||
          "Scrape failed. Check the URL is public and try again."
      );
      setBusy(false);
    }
  };

  return (
    <Modal show={show} onHide={handleClose} centered backdrop={busy ? "static" : true}>
      <form onSubmit={submit} noValidate>
        <Modal.Header closeButton={!busy}>
          <Modal.Title>Scrape Facebook post</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <label htmlFor="scrape-url" className="form-label">Post URL</label>
          <div className="position-relative">
            <input
              id="scrape-url"
              type="url"
              className={`form-control${error ? " is-invalid" : ""}`}
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://www.facebook.com/..."
              disabled={busy}
              autoFocus
            />
          </div>
          {error ? (
            <div className="form-error d-flex align-items-center gap-1" role="alert">
              <AlertCircle size={14} aria-hidden="true" /> {error}
            </div>
          ) : (
            <div className="form-helper">
              Text comments and replies are saved. Media-only comments are skipped.
            </div>
          )}
          {busy && (
            <div className="alert-ds info mt-3" role="status">
              <span className="spinner-ds" />
              <span>Scraping in progress. This can take a minute or two for long threads.</span>
            </div>
          )}
        </Modal.Body>
        <Modal.Footer>
          <button type="button" className="btn btn-secondary-ds" onClick={handleClose} disabled={busy}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={busy || !url.trim()}>
            <Link2 size={16} aria-hidden="true" />
            {busy ? "Scraping…" : "Start scrape"}
          </button>
        </Modal.Footer>
      </form>
    </Modal>
  );
}
