import { useState, useEffect } from "react";
import { Wrench, Car, Zap, ShieldCheck } from "lucide-react";

const API_URL = "http://localhost:5000/api";

export default function LoadingScreen({ onComplete }: { onComplete: () => void }) {
  const [progress, setProgress] = useState(0);
  const [stage, setStage] = useState("Booting garage system…");

  // Same branding the dashboard sidebar shows (uploaded logo + business name),
  // so the splash and the workspace look identical.
  const [branding, setBranding] = useState({
    business: "CHAMAL AUTO PARTS",
    logo: "",
  });

  useEffect(() => {
    let cancelled = false;

    async function loadBranding() {
      try {
        const res = await fetch(`${API_URL}/settings/branding`, { credentials: "include" });
        const data = await res.json().catch(() => null);
        if (cancelled || !res.ok || !data?.success || !data?.data) return;
        setBranding({
          business:
            typeof data.data.business === "string" && data.data.business.trim()
              ? data.data.business
              : "CHAMAL AUTO PARTS",
          logo: typeof data.data.logo === "string" ? data.data.logo : "",
        });
      } catch (err) {
        console.error("Failed to load loading-screen branding:", err);
      }
    }

    void loadBranding();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const stages = [
      { text: "Booting garage system…", delay: 0 },
      { text: "Loading workshop modules…", delay: 700 },
      { text: "Connecting to vehicle database…", delay: 1500 },
      { text: "Verifying inventory records…", delay: 2300 },
      { text: "Security handshake complete.", delay: 3100 },
    ];

    let progressTimer: ReturnType<typeof setInterval>;
    let stageTimers: ReturnType<typeof setTimeout>[] = [];

    progressTimer = setInterval(() => {
      setProgress((p) => {
        if (p >= 100) {
          clearInterval(progressTimer);
          setTimeout(() => onComplete(), 500);
          return 100;
        }
        return p + 4;
      });
    }, 55);

    stages.forEach((s, i) => {
      const t = setTimeout(() => setStage(s.text), s.delay);
      stageTimers.push(t);
    });

    return () => {
      clearInterval(progressTimer);
      stageTimers.forEach((t) => clearTimeout(t));
    };
  }, [onComplete]);

  return (
    <div className="loading-screen">
      <div className="loading-body">
        <div className="loading-brand">
          <div className={`loading-mark${branding.logo ? " loading-mark-logo" : ""}`}>
            {branding.logo ? (
              <img src={branding.logo} alt="Logo" className="loading-logo-img" />
            ) : (
              <Wrench size={26} strokeWidth={2.6} />
            )}
          </div>
          <div>
            <strong>{branding.business}</strong>
            {/*<span>Garage POS System</span>*/}
          </div>
        </div>

        <div className="loading-content">
          <div className="loading-icon">
            <Car size={46} strokeWidth={1.8} />
          </div>
          <h2 className="loading-title">Welcome to your workshop</h2>
          <p className="loading-subtitle">{stage}</p>

          <div className="loading-progress-wrap">
            <div className="loading-progress-track">
              <div className="loading-progress-bar" style={{ width: `${progress}%` }} />
            </div>
            <span className="loading-progress-text">{progress}%</span>
          </div>

          <div className="loading-features">
            <div className="loading-feature">
              <Zap size={16} strokeWidth={2} />
              {/*<span>Fast job processing</span>
            </div>
            <div className="loading-feature">
              <ShieldCheck size={16} strokeWidth={2} />
              <span>Secure access control</span>*/}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
