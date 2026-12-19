import fs from "fs";
import path from "path";
import { prisma } from "../config/prisma";

const LEGACY_SETTINGS_FILE = path.join(process.cwd(), "backend", "system-settings.json");
const COLLECTION = "system_settings";
const DOCUMENT_ID = "global";

const defaultSettings = {
  business: "Chamal Auto Parts (Pvt) Ltd",
  address: "wakwella, Sri Lanka",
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
  dateFormat: "DD/MM/YYYY",
  timezone: "Asia/Colombo (GMT+5:30)",
  lowStock: "5",
  standardWorkingHours: 8,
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

// Serverless filesystems are read-only and temporary, so settings live in
// MongoDB. Return the old JSON file only when the database has no settings yet.
function readLegacySettings(): Record<string, unknown> {
  try {
    if (fs.existsSync(LEGACY_SETTINGS_FILE)) {
      return JSON.parse(fs.readFileSync(LEGACY_SETTINGS_FILE, "utf8"));
    }
  } catch (error) {
    console.error("Error reading legacy settings file:", error);
  }
  return {};
}

// Prisma returns BSON values as extended JSON, e.g. { $numberInt: "8" }.
function decodeValue(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(decodeValue);
  if (value && typeof value === "object") {
    const object = value as Record<string, unknown>;
    if ("$numberInt" in object || "$numberDouble" in object || "$numberLong" in object || "$numberDecimal" in object) {
      return Number(Object.values(object)[0]);
    }
    const decoded: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(object)) decoded[key] = decodeValue(item);
    return decoded;
  }
  return value;
}

export async function getSettings(): Promise<Record<string, any>> {
  try {
    const result: any = await prisma.$runCommandRaw({
      find: COLLECTION,
      filter: { _id: DOCUMENT_ID },
      limit: 1,
    });
    const document = result?.cursor?.firstBatch?.[0] as Record<string, unknown> | undefined;
    if (document) {
      const { _id, ...stored } = decodeValue(document) as Record<string, unknown>;
      return { ...defaultSettings, ...stored };
    }
  } catch (error) {
    console.error("Error reading settings:", error);
  }
  return { ...defaultSettings, ...readLegacySettings() };
}

const SETTABLE_KEYS = new Set<string>([...Object.keys(defaultSettings), "logo"]);

export async function updateSettings(newSettings: Record<string, any>) {
  try {
    const current = await getSettings();
    const updated: Record<string, any> = { ...current };
    // Only known settings can be persisted. A raw body merge allowed callers
    // to inject arbitrary keys/types into the settings document.
    for (const [key, value] of Object.entries(newSettings ?? {})) {
      if (!SETTABLE_KEYS.has(key) || value === undefined || value === null) continue;
      const defaultValue = (defaultSettings as Record<string, any>)[key];
      if (typeof defaultValue === "boolean") {
        updated[key] = Boolean(value);
      } else if (typeof defaultValue === "number") {
        const number = Number(value);
        if (Number.isFinite(number)) updated[key] = number;
      } else {
        updated[key] = String(value);
      }
    }
    await prisma.$runCommandRaw({
      update: COLLECTION,
      updates: [
        { q: { _id: DOCUMENT_ID }, u: { $set: updated }, upsert: true },
      ],
    });
    return updated;
  } catch (error) {
    console.error("Error saving settings:", error);
    throw new Error("Failed to save settings");
  }
}
