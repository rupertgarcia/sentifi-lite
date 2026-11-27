import { useCallback, useEffect, useState } from "react";
import { Modal } from "react-bootstrap";
import { AlertCircle, FolderPlus, Plus } from "lucide-react";
import { createProject, fetchProjects } from "../api/projects.api.js";
import { unwrap } from "../auth.js";
import ProjectCard from "../components/ProjectCard.jsx";

function NewProjectModal({ show, onClose, onCreated }) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const close = () => {
    if (busy) return;
    setTitle("");
    setDescription("");
    setError("");
    onClose();
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!title.trim()) {
      setError("Project title is required.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await createProject({ title: title.trim(), description: description.trim() });
      setTitle("");
      setDescription("");
      setBusy(false);
      onCreated();
    } catch (err) {
      setError(err?.response?.data?.detail || "Could not create the project.");
      setBusy(false);
    }
  };

  return (
    <Modal show={show} onHide={close} centered>
      <form onSubmit={submit} noValidate>
        <Modal.Header closeButton>
          <Modal.Title>New project</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <div className="mb-3">
            <label htmlFor="project-title" className="form-label">Title</label>
            <input id="project-title" className={`form-control${error && !title.trim() ? " is-invalid" : ""}`} value={title} onChange={(e) => setTitle(e.target.value)} autoFocus />
          </div>
          <div>
            <label htmlFor="project-desc" className="form-label">Description</label>
            <textarea id="project-desc" className="form-control" rows={3} value={description} onChange={(e) => setDescription(e.target.value)} />
            <div className="form-helper">Optional. Describe the brand or topic being tracked.</div>
          </div>
          {error && (
            <div className="form-error d-flex align-items-center gap-1 mt-3" role="alert">
              <AlertCircle size={14} aria-hidden="true" /> {error}
            </div>
          )}
        </Modal.Body>
        <Modal.Footer>
          <button type="button" className="btn btn-secondary-ds" onClick={close} disabled={busy}>Cancel</button>
          <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? "Creating…" : "Create project"}</button>
        </Modal.Footer>
      </form>
    </Modal>
  );
}

export default function ProjectsPage() {
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showNew, setShowNew] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = unwrap(await fetchProjects());
      setProjects(Array.isArray(data) ? data : []);
    } catch {
      setError("Could not load projects. Is the backend running on port 8000?");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Projects</h1>
          <p>Containers for tracking sentiment on a brand or topic.</p>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => setShowNew(true)}>
          <Plus size={16} aria-hidden="true" /> New project
        </button>
      </div>

      {loading ? (
        <div className="loading-block" role="status"><span className="spinner-ds" /> Loading projects…</div>
      ) : error ? (
        <div className="alert-ds error" role="alert">
          <AlertCircle size={16} aria-hidden="true" />
          <span>{error} <button type="button" className="btn btn-link p-0 align-baseline" onClick={load}>Retry</button></span>
        </div>
      ) : projects.length === 0 ? (
        <div className="card-ds empty-state">
          <span className="icon-wrap"><FolderPlus size={22} aria-hidden="true" /></span>
          <h3>No projects yet</h3>
          <p className="small-ds mb-3">Create a project, then scrape a Facebook post into it.</p>
          <button type="button" className="btn btn-primary" onClick={() => setShowNew(true)}>
            <Plus size={16} aria-hidden="true" /> New project
          </button>
        </div>
      ) : (
        <div className="row g-4">
          {projects.map((p) => (
            <div className="col-12 col-md-6 col-xl-4" key={p.id}>
              <ProjectCard project={p} />
            </div>
          ))}
        </div>
      )}

      <NewProjectModal
        show={showNew}
        onClose={() => setShowNew(false)}
        onCreated={() => { setShowNew(false); load(); }}
      />
    </>
  );
}
