
import React, { useState } from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import LoadingScreen from "./LoadingScreen";
import LoginPage from "./LoginPage";
import "./index.css";

type View = "loading" | "login" | "app";

const API_URL = "http://localhost:5000/api";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <Router />
  </React.StrictMode>,
);

function Router() {
  const [view, setView] = useState<View>("loading");

  // Check whether the user already has a valid session.
  const handleLoadingComplete = async () => {
    try {
      const response = await fetch(`${API_URL}/auth/me`, {
        method: "GET",
        credentials: "include",
      });

      if (!response.ok) {
        setView("login");
        return;
      }

      const data = await response.json();

      if (data.success && data.user) {
        setView("app");
      } else {
        setView("login");
      }
    } catch (error) {
      console.error("Session check failed:", error);
      setView("login");
    }
  };

  // Log out and remove the backend session.
  const handleLogout = async () => {
    try {
      const response = await fetch(`${API_URL}/auth/logout`, {
        method: "POST",
        credentials: "include",
      });

      if (!response.ok) {
        throw new Error("Unable to log out from the server.");
      }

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
        <LoginPage onLogin={() => setView("app")} />
      )}

      {view === "app" && (
        <App onLogout={handleLogout} />
      )}
    </div>
  );
}
