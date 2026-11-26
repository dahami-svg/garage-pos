import { useState } from "react";
import { Mail, Lock, Eye, EyeOff, ChevronRight } from "lucide-react";

export default function LoginPage({ onLogin }: { onLogin: () => void }) {
  const [form, setForm] = useState({ username: "", password: "" });
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (!form.username || !form.password) {
      setError("Please enter both username and password.");
      return;
    }

    setLoading(true);
    // Simulate authentication delay; replace with real auth logic here.
    setTimeout(() => {
      setLoading(false);
      onLogin();
    }, 1200);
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
            <div className="login-mark">
              <WrenchIcon size={24} strokeWidth={2.4} />
            </div>
            <div>
              <strong>CHAMAL AUTO PARTS</strong>
              <span>Garage Point of Sale</span>
            </div>
          </div>

          <div className="login-form-container">
            <h2 className="login-heading">Sign in to your account</h2>
            <p className="login-description">
              Enter your credentials to access the garage workshop system.
            </p>

            {error && (
              <div className="login-error">
                <span role="alert">{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="login-form" noValidate>
              <div className="input-group">
                <label className="input-label">Username or Email</label>
                <div className="input-wrapper">
                  <Mail size={18} className="input-icon" />
                  <input
                    type="text"
                    className="input-field"
                    value={form.username}
                    onChange={(e) => setForm({ ...form, username: e.target.value })}
                    placeholder="admin@chamalautoparts.lk"
                    autoComplete="username"
                    required
                  />
                </div>
              </div>

              <div className="input-group">
                <label className="input-label">Password</label>
                <div className="input-wrapper">
                  <Lock size={18} className="input-icon" />
                  <input
                    type={showPassword ? "text" : "password"}
                    className="input-field"
                    value={form.password}
                    onChange={(e) => setForm({ ...form, password: e.target.value })}
                    placeholder="••••••••"
                    autoComplete="current-password"
                    required
                  />
                  <button
                    type="button"
                    className="input-toggle"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? <EyeOff size={16} strokeWidth={1.6} /> : <Eye size={16} strokeWidth={1.6} />}
                  </button>
                </div>
              </div>

              <div className="input-group remember-group">
                <label className="remember-label">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={() => setRememberMe(!rememberMe)}
                    className="remember-checkbox"
                  />
                  <span>Remember me</span>
                </label>
                <a href="#" className="forgot-link">Forgot password?</a>
              </div>

              <button
                type="submit"
                className="login-button"
                disabled={loading}
              >
                {loading ? (
                  <>
                    <span className="btn-spinner"></span>
                    Signing in…
                  </>
                ) : (
                  <>
                    Sign in <ChevronRight size={16} />
                  </>
                )}
              </button>
            </form>

            <p className="login-footer">
              &copy; 2024 Chamal Auto Parts · Colombo, Sri Lanka
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}

function WrenchIcon({ size, strokeWidth }: { size: number; strokeWidth: number }) {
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
}
