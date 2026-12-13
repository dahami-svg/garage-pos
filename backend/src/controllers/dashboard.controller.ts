import type { RequestHandler } from "express";
import { getDashboard, type DashboardChart } from "../services/dashboard.service";

type AuthUser = {
  id: string;
  roles?: string[];
  permissions?: string[];
};

function canSee(user: AuthUser, permissionKey: string): boolean {
  if ((user.roles ?? []).includes("Administrator")) return true;
  return (user.permissions ?? []).includes(permissionKey);
}

const EMPTY_CHART: DashboardChart = { labels: [], values: [], total: 0 };

/**
 * Returns every dashboard widget in a single request.
 *
 * Sections the signed-in user is not allowed to see are zeroed/emptied on the
 * server, so a Mechanic (for example) never receives revenue figures even
 * though the dashboard itself is shared by all roles.
 */
export const getDashboardHandler: RequestHandler = async (_req, res) => {
  try {
    const user = (res.locals.authUser as AuthUser | undefined) ?? {
      id: "",
      roles: [],
      permissions: [],
    };
    const data = await getDashboard();

    const canRevenue = canSee(user, "sales.view") || canSee(user, "reports.view");
    const canPayments = canSee(user, "payments.view") || canSee(user, "sales.view");
    const canJobs = canSee(user, "repairs.view");
    const canInventory = canSee(user, "inventory.view");
    const canVehicles = canSee(user, "vehicles.view");

    const payload = {
      ...data,
      summary: {
        ...data.summary,
        ...(canRevenue
          ? {}
          : { todayRevenue: 0, yesterdayRevenue: 0, revenueChangePct: null, todayInvoices: 0 }),
        ...(canPayments ? {} : { pendingPayments: 0, pendingInvoices: 0 }),
        ...(canJobs
          ? {}
          : { activeJobs: 0, activeDueToday: 0, completedJobs: 0, completedAwaitingDelivery: 0 }),
        ...(canVehicles ? {} : { vehiclesToday: 0, vehiclesYesterday: 0 }),
        ...(canInventory ? {} : { lowStockItems: 0, outOfStockItems: 0 }),
      },
      revenue: canRevenue
        ? data.revenue
        : { Daily: EMPTY_CHART, Weekly: EMPTY_CHART, Monthly: EMPTY_CHART },
      jobStatus: canJobs ? data.jobStatus : { total: 0, active: 0, items: [] },
      recentJobs: canJobs ? data.recentJobs : [],
      lowStock: canInventory ? data.lowStock : [],
      transactions: canPayments ? data.transactions : [],
    };

    res.status(200).json({ success: true, data: payload });
  } catch (error) {
    console.error("Dashboard summary error:", error);
    res.status(500).json({ success: false, message: "Unable to load dashboard data." });
  }
};
