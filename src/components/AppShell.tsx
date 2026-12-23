"use client";

import React, { useCallback, useState } from "react";
import App from "./App";
import LoadingScreen from "./LoadingScreen";
import LoginPage from "./LoginPage";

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

import { API_URL } from "../lib/api";

async function fetchCurrentUser(): Promise<AuthUser | null> {
  const response = await fetch(`${API_URL}/auth/me`, {
    method: "GET",
    credentials: "include",
  });

  if (!response.ok) return null;

  const data = await response.json().catch(() => null);

  return data?.success && data?.user ? (data.user as AuthUser) : null;
}

export default function AppShell() {
  const [view, setView] = useState<View>("loading");
  const [user, setUser] = useState<AuthUser | null>(null);

  const handleLoadingComplete = useCallback(async () => {
    try {
      const currentUser = await fetchCurrentUser();
      setUser(currentUser);
      setView(currentUser ? "app" : "login");
    } catch (error) {
      console.error("Unable to restore session:", error);
      setUser(null);
      setView("login");
    }
  }, []);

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
      {view === "loading" && <LoadingScreen onComplete={handleLoadingComplete} />}

      {view === "login" && <LoginPage onLogin={handleLogin} />}

      {view === "app" && user && (
        <App user={user} onLogout={handleLogout} onRefreshUser={handleRefreshUser} />
      )}
    </div>
  );
}
