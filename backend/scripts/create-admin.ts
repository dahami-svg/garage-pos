
import { input, password } from "@inquirer/prompts";
import { hash } from "bcryptjs";
import { prisma } from "../src/config/prisma";

async function createAdmin() {
  try {
    console.log("\n=== CHAMAL AUTO PARTS – Administrator Setup ===\n");

    // Check that the Administrator role exists.
    const adminRole = await prisma.roles.findUnique({
      where: { role_name: "Administrator" },
    });

    if (!adminRole) {
      throw new Error(
        "Administrator role was not found. Please check the roles table.",
      );
    }

    // Collect administrator details.
    const fullName = (
      await input({
        message: "Enter administrator's full name:",
        validate: (value) =>
          value.trim().length >= 2 || "Please enter a valid full name.",
      })
    ).trim();

    const username = (
      await input({
        message: "Enter administrator username:",
        validate: (value) =>
          value.trim().length >= 3 || "Username must contain at least 3 characters.",
      })
    ).trim();

    const emailInput = await input({
      message: "Enter administrator email:",
      validate: (value) =>
        !value.trim() ||
        /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim()) ||
        "Please enter a valid email address.",
    });

    const email = emailInput.trim().toLowerCase() || null;

    const adminPassword = await password({
      message: "Enter administrator password:",
      mask: "*",
      validate: (value) =>
        value.length >= 12 ||
        "Password must contain at least 12 characters.",
    });

    const confirmPassword = await password({
      message: "Confirm administrator password:",
      mask: "*",
    });

    if (adminPassword !== confirmPassword) {
      throw new Error("Passwords do not match. Please run the script again.");
    }

    // Check for existing accounts.
    const existingUser = await prisma.users.findFirst({
      where: {
        OR: [
          { username },
          ...(email ? [{ email }] : []),
        ],
      },
    });

    if (existingUser) {
      throw new Error(
        "That username or email is already registered.",
      );
    }

    // Hash the password before saving.
    const passwordHash = await hash(adminPassword, 12);

    // Create the administrator and assign the Administrator role.
    const newAdmin = await prisma.users.create({
      data: {
        user_code: `ADM-${Date.now()}`,
        username,
        email,
        password_hash: passwordHash,
        full_name: fullName,
        is_active: true,
        user_roles: {
          create: {
            roles: {
              connect: {
                id: adminRole.id,
              },
            },
          },
        },
      },
      select: {
        id: true,
        user_code: true,
        username: true,
        email: true,
        full_name: true,
        is_active: true,
      },
    });

    console.log("\nAdministrator account created successfully!");
    console.log("--------------------------------------------");
    console.log(`User ID:   ${newAdmin.id.toString()}`);
    console.log(`Username:  ${newAdmin.username}`);
    console.log(`Email:     ${newAdmin.email ?? "Not provided"}`);
    console.log(`Full Name: ${newAdmin.full_name}`);
    console.log("Role:      Administrator");
    console.log("--------------------------------------------");
    console.log("You can now use this account to sign in.");
  } catch (error) {
    console.error("\nAdministrator setup failed:");
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  } finally {
    await prisma.$disconnect();
  }
}

createAdmin();
