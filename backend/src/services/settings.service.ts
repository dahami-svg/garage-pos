import fs from "fs";
import path from "path";

const SETTINGS_FILE = path.join(process.cwd(), "backend", "system-settings.json");

const defaultSettings = {
  business: "Chamal Auto Parts (Pvt) Ltd",
  address: "128, High Level Road, Nugegoda, Colombo, Sri Lanka",
  phone: "011 281 4500",
  email: "service@autocare.lk",
  registration: "PV 00218456",
  invoicePrefix: "INV",
  estimatePrefix: "EST",
  tax: "0",
  discount: "0",
  terms: "14 Days",
  footer: "Thank you for choosing Chamal Auto Parts. We appreciate your business.",
  currency: "LKR — Sri Lankan Rupee",
  language: "English",
  dateFormat: "DD MMM YYYY",
  timezone: "Asia/Colombo (GMT+5:30)",
  lowStock: "5",
  preventNegative: true,
  trackConditions: true,
  autoUpdate: true,
  session: "30 minutes",
  twoFactor: false,
  loginAlerts: true,
  emailNotifications: true,
  stockAlerts: true,
  paymentAlerts: true,
  repairAlerts: true,
  dailySummary: false,
  autoBackup: true,
};

export async function getSettings() {
  try {
    if (fs.existsSync(SETTINGS_FILE)) {
      const data = fs.readFileSync(SETTINGS_FILE, "utf8");
      return { ...defaultSettings, ...JSON.parse(data) };
    }
  } catch (error) {
    console.error("Error reading settings:", error);
  }
  return defaultSettings;
}

export async function updateSettings(newSettings: Record<string, any>) {
  try {
    const current = await getSettings();
    const updated = { ...current, ...newSettings };
    fs.writeFileSync(SETTINGS_FILE, JSON.stringify(updated, null, 2), "utf8");
    return updated;
  } catch (error) {
    console.error("Error saving settings:", error);
    throw new Error("Failed to save settings");
  }
}
