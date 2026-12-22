import type { RequestHandler } from "express";
import { getSettings, updateSettings } from "../services/settings.service";

export const getSettingsHandler: RequestHandler = async (_req, res) => {
  try {
    const data = await getSettings();
    res.status(200).json({ success: true, data });
  } catch (error) {
    console.error("Get settings error:", error);
    res.status(500).json({ success: false, message: "Unable to load settings." });
  }
};

export const getPublicBrandingHandler: RequestHandler = async (_req, res) => {
  try {
    const data = await getSettings();
    res.status(200).json({
      success: true,
      data: {
        business: data.business,
        logo: data.logo ?? "",
      },
    });
  } catch (error) {
    console.error("Get public branding error:", error);
    res.status(500).json({ success: false, message: "Unable to load branding." });
  }
};

export const updateSettingsHandler: RequestHandler = async (req, res) => {
  try {
    const data = await updateSettings(req.body ?? {});
    res.status(200).json({ success: true, data, message: "Settings saved successfully." });
  } catch (error) {
    console.error("Update settings error:", error);
    res.status(500).json({ success: false, message: "Unable to save settings." });
  }
};
