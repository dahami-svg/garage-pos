import { createHash, randomBytes } from "node:crypto";
import { hash } from "bcryptjs";
import { prisma } from "../src/config/prisma";

const API = "http://localhost:5000/api";
const PW = "TestPass!12345";

function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

type Check = { name: string; pass: boolean; detail: string };
const results: Check[] = [];

function check(name: string, pass: boolean, detail: string) {
  results.push({ name, pass, detail });
  console.log(`${pass ? "PASS" : "FAIL"}  ${name} — ${detail}`);
}

async function ensureUser(username: string, roleName: string) {
  const role = await prisma.roles.findUnique({ where: { role_name: roleName } });
  if (!role) throw new Error(`Role ${roleName} is missing.`);

  let user = await prisma.users.findUnique({ where: { username } });
  if (!user) {
    user = await prisma.users.create({
      data: {
        user_code: `TST-${username.toUpperCase()}`,
        username,
        full_name: `${roleName} Parts Tester`,
        password_hash: await hash(PW, 12),
        is_active: true,
        user_roles: { create: { role_id: role.id } },
      },
    });
  } else {
    await prisma.user_roles.upsert({
      where: { user_id_role_id: { user_id: user.id, role_id: role.id } },
      update: {},
      create: { user_id: user.id, role_id: role.id },
    });
  }

  const token = randomBytes(32).toString("hex");
  await prisma.sessions.create({
    data: {
      user_id: user.id,
      session_token_hash: hashToken(token),
      expires_at: new Date(Date.now() + 3600000),
    },
  });
  return { user, cookie: `chamal_session=${token}` };
}

async function call(method: string, path: string, cookie: string, body?: any) {
  const res = await fetch(`${API}${path}`, {
    method,
    headers: { "Content-Type": "application/json", Cookie: cookie },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  let json: any = null;
  try {
    json = await res.json();
  } catch {
    /* no body */
  }
  return { status: res.status, json };
}

async function stockOf(partId: bigint, condition: "BRAND_NEW" | "RECONDITIONED") {
  const row = await prisma.part_stock.findUnique({
    where: { part_id_condition_type: { part_id: partId, condition_type: condition } },
  });
  return Number(row?.quantity ?? 0);
}

async function main() {
  const admin = await ensureUser("test_admin_rjp", "Administrator");
  const mechanic = await ensureUser("test_mechanic_rjp", "Mechanic");

  const repairsPermission = await prisma.permissions.findUnique({
    where: { permission_key: "repairs.view" },
  });
  const mechanicRole = await prisma.roles.findUnique({ where: { role_name: "Mechanic" } });
  if (repairsPermission && mechanicRole) {
    await prisma.role_permissions.upsert({
      where: {
        role_id_permission_id: {
          role_id: mechanicRole.id,
          permission_id: repairsPermission.id,
        },
      },
      update: {},
      create: { role_id: mechanicRole.id, permission_id: repairsPermission.id },
    });
  }

  const stamp = Date.now();
  const part = await prisma.parts.create({
    data: {
      part_code: `TJ-PART-${stamp}`,
      part_name: `Test Brake Pad ${stamp}`,
      selling_price: 1000,
      purchase_price: 600,
      is_active: true,
      part_stock: {
        create: [
          { condition_type: "BRAND_NEW", quantity: 5 },
          { condition_type: "RECONDITIONED", quantity: 2 },
        ],
      },
    },
  });

  const employee = await prisma.employees.create({
    data: {
      employee_code: `TJ-MECH-${stamp}`,
      full_name: `TJ Mechanic ${stamp}`,
      position: "Mechanic",
      is_active: true,
      user_id: mechanic.user.id,
    },
  });

  const jobIds: bigint[] = [];

  try {
    /* ---------------------------- job setup ----------------------------- */

    const created = await call("POST", "/repair-jobs", admin.cookie, {
      customer: {
        fullName: `TJ Customer ${stamp}`,
        phone: "0771234567",
        email: "tj@test.local",
        address: "Colombo",
      },
      vehicle: {
        registrationNumber: `TJ-${stamp}`,
        model: "Prius",
        make: "Toyota",
        typeName: "Car",
        year: 2018,
        colour: "White",
      },
      receivedAt: new Date().toISOString(),
      expectedCompletion: "2026-12-20",
      priority: "High",
      services: "Brake repair",
      complaint: "Brake noise",
      estimatedCost: 0,
    });
    const jobId = created.json?.data?.numericId as string | undefined;
    check("Create repair job", created.status === 201 && !!jobId, `status ${created.status}, id ${jobId}`);
    if (!jobId) throw new Error("Cannot continue without a repair job id.");
    jobIds.push(BigInt(jobId));

    const started = await call("PATCH", `/repair-jobs/${jobId}/status`, admin.cookie, {
      status: "In Progress",
      notes: "Parts workflow test",
    });
    check(
      "Move job to IN_PROGRESS",
      started.status === 200 && started.json?.data?.statusCode === "IN_PROGRESS",
      `status ${started.status}, job status ${started.json?.data?.statusCode}`,
    );

    /* ----------------------- add parts / stock -------------------------- */

    const firstAdd = await call("POST", `/repair-jobs/${jobId}/parts`, admin.cookie, {
      partId: part.id.toString(),
      condition: "BRAND_NEW",
      quantity: 3,
      reason: "Front brakes worn",
      unitPrice: 1000,
    });
    const firstLine = firstAdd.json?.data?.parts?.[0];
    check(
      "Adding a part deducts stock immediately and marks it ISSUED",
      firstAdd.status === 201 &&
        firstLine?.stockStatus === "ISSUED" &&
        firstLine?.quantity === 3 &&
        (await stockOf(part.id, "BRAND_NEW")) === 2,
      `status ${firstAdd.status}, line ${firstLine?.stockStatus} x${firstLine?.quantity}, stock ${await stockOf(part.id, "BRAND_NEW")} (expected 2)`,
    );
    check(
      "No invoice created just by adding a part",
      firstAdd.json?.data?.invoice === null,
      `invoice ${JSON.stringify(firstAdd.json?.data?.invoice)}`,
    );

    const secondAdd = await call("POST", `/repair-jobs/${jobId}/parts`, admin.cookie, {
      partId: part.id.toString(),
      condition: "BRAND_NEW",
      quantity: 1,
    });
    const secondLine = secondAdd.json?.data?.parts?.find((p: any) => p.quantity === 1);
    check(
      "Each add creates its own ISSUED line and deducts again",
      secondAdd.status === 201 &&
        secondAdd.json?.data?.parts?.length === 2 &&
        secondLine?.stockStatus === "ISSUED" &&
        (await stockOf(part.id, "BRAND_NEW")) === 1,
      `lines ${secondAdd.json?.data?.parts?.length}, stock ${await stockOf(part.id, "BRAND_NEW")} (expected 1)`,
    );

    const edited = await call(
      "PATCH",
      `/repair-jobs/${jobId}/parts/${firstLine.id}`,
      admin.cookie,
      { quantity: 2, unitPrice: 1200 },
    );
    check(
      "Reducing quantity returns the removed stock",
      edited.status === 200 &&
        edited.json?.data?.parts?.[0]?.quantity === 2 &&
        edited.json?.data?.parts?.[0]?.unitPrice === 1200 &&
        (await stockOf(part.id, "BRAND_NEW")) === 2,
      `status ${edited.status}, qty ${edited.json?.data?.parts?.[0]?.quantity}, stock ${await stockOf(part.id, "BRAND_NEW")} (expected 2)`,
    );

    const issue = await call(
      "POST",
      `/repair-jobs/${jobId}/parts/${firstLine.id}/issue`,
      admin.cookie,
      { quantity: 1 },
    );
    check(
      "Issue endpoint does not deduct twice after add-time deduction",
      issue.status === 200 &&
        issue.json?.alreadyIssued === true &&
        (await stockOf(part.id, "BRAND_NEW")) === 2,
      `status ${issue.status}, alreadyIssued ${issue.json?.alreadyIssued}, stock ${await stockOf(part.id, "BRAND_NEW")} (expected 2)`,
    );

    const conditionEdit = await call(
      "PATCH",
      `/repair-jobs/${jobId}/parts/${secondLine.id}`,
      admin.cookie,
      { condition: "RECONDITIONED" },
    );
    check(
      "Changing condition returns old stock and deducts new stock",
      conditionEdit.status === 200 &&
        (await stockOf(part.id, "BRAND_NEW")) === 3 &&
        (await stockOf(part.id, "RECONDITIONED")) === 1,
      `brand-new ${await stockOf(part.id, "BRAND_NEW")} (expected 3), reconditioned ${await stockOf(part.id, "RECONDITIONED")} (expected 1)`,
    );

    const removed = await call(
      "DELETE",
      `/repair-jobs/${jobId}/parts/${secondLine.id}`,
      admin.cookie,
    );
    check(
      "Removing a part returns its stock",
      removed.status === 200 && (await stockOf(part.id, "RECONDITIONED")) === 2,
      `status ${removed.status}, reconditioned stock ${await stockOf(part.id, "RECONDITIONED")} (expected 2)`,
    );

    const overStock = await call("POST", `/repair-jobs/${jobId}/parts`, admin.cookie, {
      partId: part.id.toString(),
      condition: "RECONDITIONED",
      quantity: 5,
      reason: "Availability guard test",
    });
    const reconditionedLines = await prisma.repair_job_parts.count({
      where: { repair_job_id: BigInt(jobId), condition_type: "RECONDITIONED" },
    });
    check(
      "Adding more than available stock is rejected with no saved line",
      overStock.status === 400 &&
        reconditionedLines === 0 &&
        (await stockOf(part.id, "RECONDITIONED")) === 2,
      `status ${overStock.status}, lines ${reconditionedLines}, stock ${await stockOf(part.id, "RECONDITIONED")} (expected 2)`,
    );

    /* -------------------------- invoice totals -------------------------- */

    const invoiceUpdate = await call("PATCH", `/repair-jobs/${jobId}/invoice`, admin.cookie, {
      discount: 200,
      additionalCharges: 100,
      notes: "Parts workflow test invoice",
    });
    const updatedInvoice = invoiceUpdate.json?.invoice;
    check(
      "Invoice discount/additional charges recalculate totals",
      invoiceUpdate.status === 200 &&
        updatedInvoice?.subtotal === 2400 &&
        updatedInvoice?.total === 2300 &&
        updatedInvoice?.balance === 2300 &&
        updatedInvoice?.status === "UNPAID",
      `status ${invoiceUpdate.status}, subtotal ${updatedInvoice?.subtotal}, total ${updatedInvoice?.total}, balance ${updatedInvoice?.balance}, status ${updatedInvoice?.status}`,
    );

    /* --------------------------- mechanic RBAC -------------------------- */

    const assign = await call("PATCH", `/repair-jobs/${jobId}`, admin.cookie, {
      mechanicId: employee.id.toString(),
    });
    check("Assign mechanic to job", assign.status === 200, `status ${assign.status}`);

    const mechanicView = await call("GET", `/repair-jobs/${jobId}`, mechanic.cookie);
    check("Assigned mechanic can view job", mechanicView.status === 200, `status ${mechanicView.status}`);

    const mechanicAdd = await call("POST", `/repair-jobs/${jobId}/parts`, mechanic.cookie, {
      partId: part.id.toString(),
      condition: "RECONDITIONED",
      quantity: 1,
      reason: "Mechanic add",
    });
    check(
      "Assigned mechanic can add a part and stock is deducted",
      mechanicAdd.status === 201 && (await stockOf(part.id, "RECONDITIONED")) === 1,
      `status ${mechanicAdd.status}, reconditioned stock ${await stockOf(part.id, "RECONDITIONED")} (expected 1)`,
    );

    const mechanicIssue = await call(
      "POST",
      `/repair-jobs/${jobId}/parts/${firstLine.id}/issue`,
      mechanic.cookie,
      {},
    );
    check(
      "Mechanic cannot issue stock through the issue endpoint (RBAC)",
      mechanicIssue.status === 403,
      `status ${mechanicIssue.status}`,
    );

    const otherJob = await call("POST", "/repair-jobs", admin.cookie, {
      customer: { fullName: `TJ Other ${stamp}`, phone: "0771234568" },
      vehicle: { registrationNumber: `TJ2-${stamp}`, model: "Civic", make: "Honda", typeName: "Car" },
      receivedAt: new Date().toISOString(),
      services: "Other job",
      complaint: "Other",
    });
    const otherJobId = otherJob.json?.data?.numericId as string | undefined;
    if (otherJobId) {
      jobIds.push(BigInt(otherJobId));
      await call("PATCH", `/repair-jobs/${otherJobId}/status`, admin.cookie, { status: "In Progress" });
      const hidden = await call("GET", `/repair-jobs/${otherJobId}`, mechanic.cookie);
      check("Mechanic cannot view unassigned job", hidden.status === 404, `status ${hidden.status}`);
      const blocked = await call("POST", `/repair-jobs/${otherJobId}/parts`, mechanic.cookie, {
        partId: part.id.toString(),
        condition: "BRAND_NEW",
        quantity: 1,
      });
      check(
        "Mechanic cannot add parts to an unassigned job",
        blocked.status === 400,
        `status ${blocked.status}, message "${blocked.json?.message}"`,
      );
    } else {
      check("Create secondary job", false, `status ${otherJob.status}`);
    }
  } finally {
    /* ------------------------------ cleanup ----------------------------- */

    for (const id of jobIds) {
      const invoices = await prisma.invoices.findMany({
        where: { repair_job_id: id },
        select: { id: true },
      });
      for (const invoice of invoices) {
        await prisma.payment_allocations.deleteMany({ where: { invoice_id: invoice.id } });
        await prisma.invoice_items.deleteMany({ where: { invoice_id: invoice.id } });
        await prisma.invoices.delete({ where: { id: invoice.id } });
      }
      await prisma.repair_job_status_history.deleteMany({ where: { repair_job_id: id } });
      await prisma.repair_job_parts.deleteMany({ where: { repair_job_id: id } });
      await prisma.repair_job_labour.deleteMany({ where: { repair_job_id: id } });
      await prisma.repair_jobs.delete({ where: { id } });
    }

    await prisma.stock_movements.deleteMany({ where: { part_id: part.id } });
    await prisma.part_stock.deleteMany({ where: { part_id: part.id } });
    await prisma.parts.delete({ where: { id: part.id } });

    await prisma.employees.deleteMany({ where: { id: employee.id } });
    const testUserIds = [admin.user.id, mechanic.user.id];
    await prisma.sessions.deleteMany({ where: { user_id: { in: testUserIds } } });
    await prisma.audit_logs.deleteMany({ where: { user_id: { in: testUserIds } } });
    await prisma.user_roles.deleteMany({ where: { user_id: { in: testUserIds } } });
    await prisma.users.deleteMany({ where: { id: { in: testUserIds } } });

    const testCustomers = await prisma.customers.findMany({
      where: { full_name: { in: [`TJ Customer ${stamp}`, `TJ Other ${stamp}`] } },
      select: { id: true },
    });
    const testCustomerIds = testCustomers.map((customer) => customer.id);
    await prisma.vehicles.deleteMany({ where: { customer_id: { in: testCustomerIds } } });
    await prisma.customers.deleteMany({ where: { id: { in: testCustomerIds } } });

    const passed = results.filter((r) => r.pass).length;
    console.log(`\n==== ${passed}/${results.length} repair-job parts checks passed ====`);
    await prisma.$disconnect();
    process.exit(passed === results.length ? 0 : 1);
  }
}

main().catch(async (error) => {
  console.error("TEST ERROR:", error instanceof Error ? error.stack : error);
  await prisma.$disconnect();
  process.exit(1);
});
