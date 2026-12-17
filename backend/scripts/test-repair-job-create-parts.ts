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
        full_name: `${roleName} Create Parts Tester`,
        password_hash: await hash(PW, 12),
        is_active: true,
        user_roles: { create: { role_id: role.id } },
      },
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
  const admin = await ensureUser("test_admin_create_parts", "Administrator");
  const stamp = Date.now();

  const partA = await prisma.parts.create({
    data: {
      part_code: `TCP-A-${stamp}`,
      part_name: `Create Test Brake Pad ${stamp}`,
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

  const partB = await prisma.parts.create({
    data: {
      part_code: `TCP-B-${stamp}`,
      part_name: `Create Test Filter ${stamp}`,
      selling_price: 500,
      purchase_price: 300,
      is_active: true,
      part_stock: {
        create: [{ condition_type: "BRAND_NEW", quantity: 10 }],
      },
    },
  });

  const jobIds: bigint[] = [];
  const invoiceIds: bigint[] = [];

  try {
    /* 1. Job without spare parts (existing behaviour preserved) */
    const plain = await call("POST", "/repair-jobs", admin.cookie, {
      customer: { fullName: `TCP Plain ${stamp}`, phone: "0771234501" },
      vehicle: { registrationNumber: `TCP-P-${stamp}`, model: "Prius", make: "Toyota" },
      receivedAt: new Date().toISOString(),
      services: "General Repair",
      complaint: "No parts job",
      estimatedCost: 1234,
    });
    const plainJob = plain.json?.data;
    if (plainJob?.numericId) jobIds.push(BigInt(plainJob.numericId));
    check(
      "Create repair job without spare parts",
      plain.status === 201 &&
        Array.isArray(plainJob?.parts) &&
        plainJob.parts.length === 0 &&
        plainJob?.cost === 1234,
      `status ${plain.status}, parts ${plainJob?.parts?.length}, cost ${plainJob?.cost}`,
    );

    /* 2. One spare part, backend must ignore the frontend total */
    const single = await call("POST", "/repair-jobs", admin.cookie, {
      customer: { fullName: `TCP Single ${stamp}`, phone: "0771234502" },
      vehicle: { registrationNumber: `TCP-S-${stamp}`, model: "Civic", make: "Honda" },
      receivedAt: new Date().toISOString(),
      services: "Brake repair",
      complaint: "Brake noise",
      estimatedCost: 999999,
      otherCharges: 100,
      parts: [
        {
          partId: partA.id.toString(),
          condition: "BRAND_NEW",
          quantity: 2,
          unitPrice: 1500,
        },
      ],
    });
    const singleJob = single.json?.data;
    const singleLine = singleJob?.parts?.[0];
    if (singleJob?.numericId) jobIds.push(BigInt(singleJob.numericId));
    check(
      "Create job with one spare part",
      single.status === 201 &&
        singleJob?.parts?.length === 1 &&
        singleLine?.stockStatus === "ISSUED" &&
        singleLine?.conditionCode === "BRAND_NEW" &&
        singleLine?.quantity === 2 &&
        singleLine?.unitPrice === 1500 &&
        singleLine?.subtotal === 3000,
      `status ${single.status}, lines ${singleJob?.parts?.length}, status ${singleLine?.stockStatus}, qty ${singleLine?.quantity}, price ${singleLine?.unitPrice}, subtotal ${singleLine?.subtotal}`,
    );
    check(
      "Backend computes total (parts + other charges, not frontend value)",
      singleJob?.cost === 3100,
      `cost ${singleJob?.cost} (expected 3100)`,
    );
    check(
      "Stock is deducted when parts are added at job creation",
      (await stockOf(partA.id, "BRAND_NEW")) === 3,
      `brand-new stock ${await stockOf(partA.id, "BRAND_NEW")} (expected 3)`,
    );
    check("No invoice is created at job creation", singleJob?.invoice === null, `invoice ${JSON.stringify(singleJob?.invoice)}`);

    /* 3. Multiple parts, both conditions, duplicate merge */
    const multi = await call("POST", "/repair-jobs", admin.cookie, {
      customer: { fullName: `TCP Multi ${stamp}`, phone: "0771234503" },
      vehicle: { registrationNumber: `TCP-M-${stamp}`, model: "L200", make: "Mitsubishi" },
      receivedAt: new Date().toISOString(),
      services: "Full Service",
      complaint: "Multiple parts job",
      estimatedCost: 999999,
      otherCharges: 0,
      parts: [
        { partId: partA.id.toString(), condition: "BRAND_NEW", quantity: 1, unitPrice: 1000 },
        { partId: partA.id.toString(), condition: "RECONDITIONED", quantity: 2, unitPrice: 800 },
        { partId: partB.id.toString(), condition: "BRAND_NEW", quantity: 3, unitPrice: 500 },
        // duplicate of the first line: quantities must be combined
        { partId: partA.id.toString(), condition: "BRAND_NEW", quantity: 2, unitPrice: 1000 },
      ],
    });
    const multiJob = multi.json?.data;
    if (multiJob?.numericId) jobIds.push(BigInt(multiJob.numericId));
    const multiLines: any[] = multiJob?.parts ?? [];
    const newA = multiLines.find(
      (line) => line.partId === partA.id.toString() && line.conditionCode === "BRAND_NEW",
    );
    const reconA = multiLines.find(
      (line) => line.partId === partA.id.toString() && line.conditionCode === "RECONDITIONED",
    );
    const newB = multiLines.find(
      (line) => line.partId === partB.id.toString() && line.conditionCode === "BRAND_NEW",
    );
    check(
      "Create job with multiple parts and conditions",
      multi.status === 201 && multiLines.length === 3 && !!newA && !!reconA && !!newB,
      `status ${multi.status}, lines ${multiLines.length}`,
    );
    check(
      "Duplicate part/condition lines are combined",
      newA?.quantity === 3 && newA?.subtotal === 3000,
      `qty ${newA?.quantity}, subtotal ${newA?.subtotal}`,
    );
    check(
      "Backend total for multiple parts",
      multiJob?.cost === 6100,
      `cost ${multiJob?.cost} (expected 6100)`,
    );
    check(
      "Stock is deducted for every part and condition at job creation",
      (await stockOf(partA.id, "BRAND_NEW")) === 0 &&
        (await stockOf(partA.id, "RECONDITIONED")) === 0 &&
        (await stockOf(partB.id, "BRAND_NEW")) === 7,
      `A new ${await stockOf(partA.id, "BRAND_NEW")}, A recon ${await stockOf(partA.id, "RECONDITIONED")}, B new ${await stockOf(partB.id, "BRAND_NEW")}`,
    );

    const dbLines = await prisma.repair_job_parts.findMany({
      where: { repair_job_id: BigInt(multiJob.numericId) },
    });
    check(
      "New repair job parts are persisted with ISSUED stock status",
      dbLines.length === 3 && dbLines.every((line) => line.stock_status === "ISSUED"),
      `lines ${dbLines.length}, statuses ${[...new Set(dbLines.map((line) => line.stock_status))].join(",")}`,
    );

    /* 4. Validation */
    const badPart = await call("POST", "/repair-jobs", admin.cookie, {
      customer: { fullName: `TCP Bad Part ${stamp}`, phone: "0771234504" },
      vehicle: { registrationNumber: `TCP-BP-${stamp}`, model: "X", make: "Y" },
      parts: [{ partId: "999999999", condition: "BRAND_NEW", quantity: 1, unitPrice: 1 }],
    });
    check(
      "Unknown part id is rejected",
      badPart.status === 400,
      `status ${badPart.status}, message "${badPart.json?.message}"`,
    );

    const badCondition = await call("POST", "/repair-jobs", admin.cookie, {
      customer: { fullName: `TCP Bad Cond ${stamp}`, phone: "0771234505" },
      vehicle: { registrationNumber: `TCP-BC-${stamp}`, model: "X", make: "Y" },
      parts: [{ partId: partA.id.toString(), condition: "USED", quantity: 1, unitPrice: 1 }],
    });
    check(
      "Invalid condition is rejected",
      badCondition.status === 400,
      `status ${badCondition.status}, message "${badCondition.json?.message}"`,
    );

    const badQty = await call("POST", "/repair-jobs", admin.cookie, {
      customer: { fullName: `TCP Bad Qty ${stamp}`, phone: "0771234506" },
      vehicle: { registrationNumber: `TCP-BQ-${stamp}`, model: "X", make: "Y" },
      parts: [{ partId: partA.id.toString(), condition: "BRAND_NEW", quantity: 0, unitPrice: 1 }],
    });
    check(
      "Zero quantity is rejected",
      badQty.status === 400,
      `status ${badQty.status}, message "${badQty.json?.message}"`,
    );

    const badPrice = await call("POST", "/repair-jobs", admin.cookie, {
      customer: { fullName: `TCP Bad Price ${stamp}`, phone: "0771234507" },
      vehicle: { registrationNumber: `TCP-BPR-${stamp}`, model: "X", make: "Y" },
      parts: [{ partId: partA.id.toString(), condition: "BRAND_NEW", quantity: 1, unitPrice: -5 }],
    });
    check(
      "Negative unit price is rejected",
      badPrice.status === 400,
      `status ${badPrice.status}, message "${badPrice.json?.message}"`,
    );

    /* 5. Existing in-progress add/issue/return workflow still works */
    const workflowJobId = multiJob?.numericId;
    if (workflowJobId) {
      const started = await call("PATCH", `/repair-jobs/${workflowJobId}/status`, admin.cookie, {
        status: "In Progress",
        notes: "Workflow regression test",
      });
      check(
        "Move job to IN_PROGRESS",
        started.status === 200 && started.json?.data?.statusCode === "IN_PROGRESS",
        `status ${started.status}, job status ${started.json?.data?.statusCode}`,
      );

      const added = await call("POST", `/repair-jobs/${workflowJobId}/parts`, admin.cookie, {
        partId: partB.id.toString(),
        condition: "BRAND_NEW",
        quantity: 1,
        unitPrice: 500,
        reason: "In-progress add regression",
      });
      const addedLine = added.json?.data?.parts?.find(
        (line: any) => line.partId === partB.id.toString() && line.conditionCode === "BRAND_NEW",
      );
      check(
        "In-progress add-parts workflow issues stock immediately",
        added.status === 201 && addedLine?.stockStatus === "ISSUED",
        `status ${added.status}, line ${addedLine?.stockStatus}`,
      );

      const issued = await call(
        "POST",
        `/repair-jobs/${workflowJobId}/parts/${addedLine?.id}/issue`,
        admin.cookie,
        { quantity: 1 },
      );
      check(
        "Issue endpoint is idempotent after add-time deduction",
        issued.status === 200 &&
          issued.json?.alreadyIssued === true &&
          (await stockOf(partB.id, "BRAND_NEW")) === 6,
        `status ${issued.status}, alreadyIssued ${issued.json?.alreadyIssued}, stock ${await stockOf(partB.id, "BRAND_NEW")} (expected 6)`,
      );

      const returned = await call(
        "POST",
        `/repair-jobs/${workflowJobId}/parts/${addedLine?.id}/return`,
        admin.cookie,
        { quantity: 1 },
      );
      check(
        "Return workflow restores stock",
        returned.status === 200 && (await stockOf(partB.id, "BRAND_NEW")) === 7,
        `status ${returned.status}, stock ${await stockOf(partB.id, "BRAND_NEW")} (expected 7)`,
      );
    } else {
      check("Existing in-progress workflow", false, "multi-part job was not created");
    }

    const invoiceRows = await prisma.invoices.findMany({
      where: { repair_job_id: { in: jobIds } },
      select: { id: true },
    });
    invoiceIds.push(...invoiceRows.map((row) => row.id));
  } finally {
    /* ------------------------------ cleanup ----------------------------- */
    for (const invoiceId of invoiceIds) {
      await prisma.payment_allocations.deleteMany({ where: { invoice_id: invoiceId } });
      await prisma.invoice_items.deleteMany({ where: { invoice_id: invoiceId } });
      await prisma.invoices.delete({ where: { id: invoiceId } });
    }
    for (const jobId of jobIds) {
      await prisma.repair_job_status_history.deleteMany({ where: { repair_job_id: jobId } });
      await prisma.repair_job_parts.deleteMany({ where: { repair_job_id: jobId } });
      await prisma.repair_job_labour.deleteMany({ where: { repair_job_id: jobId } });
      await prisma.repair_jobs.delete({ where: { id: jobId } });
    }

    await prisma.stock_movements.deleteMany({ where: { part_id: { in: [partA.id, partB.id] } } });
    await prisma.part_stock.deleteMany({ where: { part_id: { in: [partA.id, partB.id] } } });
    await prisma.parts.deleteMany({ where: { id: { in: [partA.id, partB.id] } } });

    const testCustomers = await prisma.customers.findMany({
      where: {
        full_name: {
          in: [
            `TCP Plain ${stamp}`,
            `TCP Single ${stamp}`,
            `TCP Multi ${stamp}`,
            `TCP Bad Part ${stamp}`,
            `TCP Bad Cond ${stamp}`,
            `TCP Bad Qty ${stamp}`,
            `TCP Bad Price ${stamp}`,
          ],
        },
      },
      select: { id: true },
    });
    const customerIds = testCustomers.map((customer) => customer.id);
    await prisma.vehicles.deleteMany({ where: { customer_id: { in: customerIds } } });
    await prisma.customers.deleteMany({ where: { id: { in: customerIds } } });

    await prisma.sessions.deleteMany({ where: { user_id: admin.user.id } });
    await prisma.audit_logs.deleteMany({ where: { user_id: admin.user.id } });
    await prisma.user_roles.deleteMany({ where: { user_id: admin.user.id } });
    await prisma.users.delete({ where: { id: admin.user.id } });

    const passed = results.filter((r) => r.pass).length;
    console.log(`\n==== ${passed}/${results.length} repair-job create-parts checks passed ====`);
    await prisma.$disconnect();
    process.exit(passed === results.length ? 0 : 1);
  }
}

main().catch(async (error) => {
  console.error("TEST ERROR:", error instanceof Error ? error.stack : error);
  await prisma.$disconnect();
  process.exit(1);
});
