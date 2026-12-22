import { useEffect, useState, type FormEvent } from "react";
import {
  Mail,
  Lock,
  Eye,
  EyeOff,
  ChevronRight,
  User,
  Phone,
  UserPlus,
} from "lucide-react";

import { API_URL } from "./api";

type Mode = "signin" | "signup";

export default function LoginPage({
  onLogin,
}: {
  onLogin: () => void;
}) {
  const [mode, setMode] = useState<Mode>("signin");
  const [form, setForm] = useState({
    fullName: "",
    username: "",
    email: "",
    phone: "",
    password: "",
    confirmPassword: "",
  });

  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [branding, setBranding] = useState({
    business: "Chamal Auto Parts (Pvt) Ltd",
    logo: "",
  });

  useEffect(() => {
    let cancelled = false;

    async function loadBranding() {
      try {
        const res = await fetch(`${API_URL}/settings/branding`, {
          credentials: "include",
        });
        const data = await res.json().catch(() => null);

        if (cancelled || !res.ok || !data?.success || !data?.data) return;

        setBranding({
          business:
            typeof data.data.business === "string" && data.data.business.trim()
              ? data.data.business
              : "Chamal Auto Parts (Pvt) Ltd",
          logo: typeof data.data.logo === "string" ? data.data.logo : "",
        });
      } catch (err) {
        console.error("Failed to load login branding:", err);
      }
    }

    void loadBranding();

    return () => {
      cancelled = true;
    };
  }, []);

  const isSignup = mode === "signup";

  const switchMode = (next: Mode) => {
    setMode(next);
    setError("");
    setForm({
      fullName: "",
      username: "",
      email: "",
      phone: "",
      password: "",
      confirmPassword: "",
    });
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError("");

    if (!form.username.trim() || !form.password) {
      setError("Please enter both username and password.");
      return;
    }

    if (isSignup) {
      if (form.fullName.trim().length < 2) {
        setError("Please enter your full name.");
        return;
      }
      if (form.password.length < 8) {
        setError("Password must contain at least 8 characters.");
        return;
      }
      if (form.password !== form.confirmPassword) {
        setError("Passwords do not match.");
        return;
      }
    }

    setLoading(true);

    try {
      const response = await fetch(
        `${API_URL}/auth/${isSignup ? "register" : "login"}`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          credentials: "include",
          body: JSON.stringify(
            isSignup
              ? {
                fullName: form.fullName.trim(),
                username: form.username.trim(),
                email: form.email.trim(),
                phone: form.phone.trim(),
                password: form.password,
              }
              : {
                username: form.username.trim(),
                password: form.password,
                rememberMe,
              },
          ),
        },
      );

      const contentType = response.headers.get("content-type") || "";
      const data = contentType.includes("application/json") ? await response.json().catch(() => null) : null;

      if (!response.ok || !data?.success) {
        const backendDown = response.status >= 500 || !contentType.includes("application/json");
        setError(
          data?.message ||
            (backendDown
              ? "Unable to reach the backend API. Start the backend (npm run backend:dev) and make sure DATABASE_URL is configured."
              : isSignup
                ? "Unable to create your account. Please try again."
                : "Unable to sign in. Please try again."),
        );
        return;
      }

      // The backend has created the secure HTTP-only session cookie.
      setForm({
        fullName: "",
        username: "",
        email: "",
        phone: "",
        password: "",
        confirmPassword: "",
      });

      onLogin();
    } catch (err) {
      console.error("Authentication request failed:", err);

      setError(
        "Unable to connect to the server. Please check that the backend is running.",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-page">
      <div className="login-background">
        <div className="login-shape shape-1" />
        <div className="login-shape shape-2" />
        <div className="login-shape shape-3" />
      </div>

      <main className="login-wrap">
        <div className="login-card">
          <div className="login-brand">
            <div className={`login-mark${branding.logo ? " login-mark-logo" : ""}`}>
              {branding.logo ? (
                <img src={branding.logo} alt="Logo" className="login-logo-img" />
              ) : (
                <WrenchIcon size={24} strokeWidth={2.4} />
              )}
            </div>

            <div>
              <strong>{branding.business}</strong>
              <span>Garage Point of Sale</span>
            </div>
          </div>

          <div className="login-form-container">
            <h2 className="login-heading">
              {isSignup ? "Create your account" : "Sign in to your account"}
            </h2>

            <p className="login-description">
              {isSignup
                ? "Register a new staff account to access the garage workshop system."
                : "Enter your credentials to access the garage workshop system."}
            </p>

            {error && (
              <div className="login-error">
                <span role="alert">{error}</span>
              </div>
            )}

            <form
              onSubmit={handleSubmit}
              className="login-form"
              noValidate
            >
              {isSignup && (
                <div className="input-group">
                  <label className="input-label">Full Name</label>

                  <div className="input-wrapper">
                    <User size={18} className="input-icon" />

                    <input
                      type="text"
                      className="input-field"
                      value={form.fullName}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          fullName: e.target.value,
                        })
                      }
                      placeholder="Dinuka Wijeratne"
                      autoComplete="name"
                      required
                      disabled={loading}
                    />
                  </div>
                </div>
              )}

              <div className="input-group">
                <label className="input-label">
                  {isSignup ? "Username" : "Username or Email"}
                </label>

                <div className="input-wrapper">
                  <Mail size={18} className="input-icon" />

                  <input
                    type="text"
                    className="input-field"
                    value={form.username}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        username: e.target.value,
                      })
                    }
                    placeholder={
                      isSignup
                        ? "dinuka.admin"
                        : "admin@chamalautoparts.lk"
                    }
                    autoComplete="username"
                    required
                    disabled={loading}
                  />
                </div>
              </div>

              {isSignup && (
                <>
                  <div className="input-group">
                    <label className="input-label">
                      Email <span className="optional-label">(optional)</span>
                    </label>

                    <div className="input-wrapper">
                      <Mail size={18} className="input-icon" />

                      <input
                        type="email"
                        className="input-field"
                        value={form.email}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            email: e.target.value,
                          })
                        }
                        placeholder="you@example.com"
                        autoComplete="email"
                        disabled={loading}
                      />
                    </div>
                  </div>

                  <div className="input-group">
                    <label className="input-label">
                      Phone <span className="optional-label">(optional)</span>
                    </label>

                    <div className="input-wrapper">
                      <Phone size={18} className="input-icon" />

                      <input
                        type="tel"
                        className="input-field"
                        value={form.phone}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            phone: e.target.value,
                          })
                        }
                        placeholder="077 123 4567"
                        autoComplete="tel"
                        disabled={loading}
                      />
                    </div>
                  </div>
                </>
              )}

              <div className="input-group">
                <label className="input-label">Password</label>

                <div className="input-wrapper">
                  <Lock size={18} className="input-icon" />

                  <input
                    type={showPassword ? "text" : "password"}
                    className="input-field"
                    value={form.password}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        password: e.target.value,
                      })
                    }
                    placeholder="Ã¢â‚¬Â¢Ã¢â‚¬Â¢Ã¢â‚¬Â¢Ã¢â‚¬Â¢Ã¢â‚¬Â¢Ã¢â‚¬Â¢Ã¢â‚¬Â¢Ã¢â‚¬Â¢"
                    autoComplete={
                      isSignup ? "new-password" : "current-password"
                    }
                    required
                    disabled={loading}
                  />

                  <button
                    type="button"
                    className="input-toggle"
                    onClick={() =>
                      setShowPassword(!showPassword)
                    }
                    aria-label={
                      showPassword
                        ? "Hide password"
                        : "Show password"
                    }
                  >
                    {showPassword ? (
                      <EyeOff size={16} strokeWidth={1.6} />
                    ) : (
                      <Eye size={16} strokeWidth={1.6} />
                    )}
                  </button>
                </div>
              </div>

              {isSignup ? (
                <div className="input-group">
                  <label className="input-label">Confirm Password</label>

                  <div className="input-wrapper">
                    <Lock size={18} className="input-icon" />

                    <input
                      type={showPassword ? "text" : "password"}
                      className="input-field"
                      value={form.confirmPassword}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          confirmPassword: e.target.value,
                        })
                      }
                      placeholder="Re-enter your password"
                      autoComplete="new-password"
                      required
                      disabled={loading}
                    />
                  </div>
                </div>
              ) : (
                <div className="input-group remember-group">
                  <label className="remember-label">
                    <input
                      type="checkbox"
                      checked={rememberMe}
                      onChange={(e) => setRememberMe(e.target.checked)}
                      className="remember-checkbox"
                      disabled={loading}
                    />
                    <span>Remember me</span>
                  </label>
                </div>
              )}

              <button
                type="submit"
                className="login-button"
                disabled={loading}
              >
                {loading ? (
                  <>
                    <span className="btn-spinner" />
                    {isSignup ? "Creating accountÃ¢â‚¬Â¦" : "Signing inÃ¢â‚¬Â¦"}
                  </>
                ) : (
                  <>
                    {isSignup ? "Create account" : "Sign in"}
                    {isSignup ? <UserPlus size={16} /> : <ChevronRight size={16} />}
                  </>
                )}
              </button>
            </form>

            {/*<p className="login-switch">
              {isSignup ? "Already have an account?" : "Don't have an account?"}{" "}
              <button
                type="button"
                onClick={() => switchMode(isSignup ? "signin" : "signup")}
                disabled={loading}
              >
                {isSignup ? "Sign in" : "Create one"}
              </button>
            </p>*/}

          </div>
        </div>
      </main>
    </div>
  );
}

function WrenchIcon({
  size,
  strokeWidth,
}: {
  size: number;
  strokeWidth: number;
}) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M17 17l-5.173-5.172 1.414-1.414L17 17z" />
      <path d="M13.586 13.586l7.071-7.071-1.414-1.414-7.071 7.071z" />
      <path d="M15.5 8.5l-3-3 1.414-1.414 3 3z" />
    </svg>
  );
  {/*haloo haloohaloo */ }
}
