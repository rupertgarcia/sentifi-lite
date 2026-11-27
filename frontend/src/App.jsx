import { Navigate, Outlet, Route, Routes } from "react-router-dom";
import { getSession } from "./auth.js";
import Navbar from "./components/Navbar.jsx";
import LoginPage from "./pages/LoginPage.jsx";
import ProjectsPage from "./pages/ProjectsPage.jsx";
import PostListPage from "./pages/PostListPage.jsx";
import PostDetailWorkstationPage from "./pages/PostDetailWorkstationPage.jsx";

function ProtectedLayout() {
  if (!getSession()) return <Navigate to="/login" replace />;
  return (
    <>
      <Navbar />
      <main className="app-container">
        <Outlet />
      </main>
    </>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route element={<ProtectedLayout />}>
        <Route path="/projects" element={<ProjectsPage />} />
        <Route path="/projects/:projectId" element={<PostListPage />} />
        <Route
          path="/projects/:projectId/posts/:postId"
          element={<PostDetailWorkstationPage />}
        />
      </Route>
      <Route path="*" element={<Navigate to="/projects" replace />} />
    </Routes>
  );
}
