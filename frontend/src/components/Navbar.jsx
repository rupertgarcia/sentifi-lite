import { Link, NavLink, useNavigate } from "react-router-dom";
import { BarChart3, FolderKanban, LogOut } from "lucide-react";
import { clearSession, getSession } from "../auth.js";

export default function Navbar() {
  const navigate = useNavigate();
  const session = getSession();
  const username = session?.username || "admin";

  const logout = () => {
    clearSession();
    navigate("/login", { replace: true });
  };

  return (
    <header className="app-header">
      <div className="app-header-inner">
        <Link to="/projects" className="brand">
          <span className="brand-mark">
            <BarChart3 size={16} aria-hidden="true" />
          </span>
          Sentifi Lite
        </Link>

        <nav className="d-flex gap-4 flex-grow-1" aria-label="Primary">
          <NavLink
            to="/projects"
            className={({ isActive }) => `nav-tab${isActive ? " active" : ""}`}
          >
            <FolderKanban size={16} className="me-2" aria-hidden="true" />
            Projects
          </NavLink>
        </nav>

        <div className="d-flex align-items-center gap-3">
          <span className="badge-ds badge-primary">Admin</span>
          <span className="small-ds text-secondary-ds d-none d-sm-inline">{username}</span>
          <button
            type="button"
            className="btn btn-ghost"
            onClick={logout}
            aria-label="Sign out"
            title="Sign out"
          >
            <LogOut size={16} aria-hidden="true" />
            <span className="d-none d-md-inline">Sign out</span>
          </button>
        </div>
      </div>
    </header>
  );
}
