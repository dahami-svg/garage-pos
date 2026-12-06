
import React, { useState } from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import LoadingScreen from "./LoadingScreen";
import LoginPage from "./LoginPage";
import "./index.css";

type View = "loading" | "login" | "app";

export type AuthUser = {
  id: string;
  userCode: string;
  username: string;
  email: string | null;
  fullName: string;
  roles: string[];
  permissions: string[];
};

const API_URL = "http://localhost:5000/api";

async function fetchCurrentUser(): Promise<AuthUser | null> {
  const response = await fetch(`${API_URL}/auth/me`, {
    method: "GET",
    credentials: "include",
  });

  if (!response.ok) return null;

  const data = await response.json();

  return data.success && data.user ? data.user as AuthUser : null;
}

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <Router />
  </React.StrictMode>,
);

function Router() {
  const [view, setView] = useState<View>("loading");
  const [user, setUser] = useState<AuthUser | null>(null);

  // Always start at the sign-in page, even if a previous session
  // cookie is still stored in the browser.
  const handleLoadingComplete = () => {
    setUser(null);
    setView("login");
  };

  // Load the authenticated user after login.
  const handleLogin = async () => {
    try {
      const currentUser = await fetchCurrentUser();

      if (!currentUser) {
        setUser(null);
        setView("login");
        alert("Unable to retrieve your account information. Please sign in again.");
        return;
      }

      setUser(currentUser);
      setView("app");
    } catch (error) {
      console.error("Unable to load user information:", error);
      setView("login");
    }
  };

  // Refresh the current user's effective permissions without forcing a
  // logout when the request fails (e.g. a temporary network error).
  const handleRefreshUser = async () => {
    try {
      const currentUser = await fetchCurrentUser();
      if (currentUser) {
        setUser(currentUser);
      }
    } catch (error) {
      console.error("Unable to refresh user permissions:", error);
    }
  };

  // End the backend session.
  const handleLogout = async () => {
    try {
      const response = await fetch(`${API_URL}/auth/logout`, {
        method: "POST",
        credentials: "include",
      });

      if (!response.ok) {
        throw new Error("Unable to log out from the server.");
      }

      setUser(null);
      setView("login");
    } catch (error) {
      console.error("Logout failed:", error);
      alert("Unable to log out. Please check your backend connection.");
    }
  };

  return (
    <div className="app-root">
      {view === "loading" && (
        <LoadingScreen onComplete={handleLoadingComplete} />
      )}

      {view === "login" && (
        <LoginPage onLogin={handleLogin} />
      )}

      {view === "app" && user && (
        <App
          user={user}
          onLogout={handleLogout}
          onRefreshUser={handleRefreshUser}
        />
      )}
    </div>
  );
}
