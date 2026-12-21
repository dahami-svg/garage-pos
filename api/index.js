// backend/src/server.ts
import cookieParser from "cookie-parser";

// backend/src/routes/auth.routes.ts
import { Router } from "express";
import { rateLimit } from "express-rate-limit";

// backend/src/controllers/auth.controller.ts
import { compare, hash } from "bcryptjs";

// backend/src/config/prisma.ts
import "dotenv/config";
import fs from "node:fs";
import path2 from "node:path";

// generated/prisma/client.ts
import * as process2 from "node:process";
import * as path from "node:path";
import { fileURLToPath } from "node:url";

// generated/prisma/internal/class.ts
import * as runtime from "@prisma/client/runtime/library";
var config = {
  "generator": {
    "name": "client",
    "provider": {
      "fromEnvVar": null,
      "value": "prisma-client"
    },
    "output": {
      "value": "D:\\Chamal garage pos & web\\garage-pos\\generated\\prisma",
      "fromEnvVar": null
    },
    "config": {
      "engineType": "library"
    },
    "binaryTargets": [
      {
        "fromEnvVar": null,
        "value": "windows",
        "native": true
      }
    ],
    "previewFeatures": [],
    "sourceFilePath": "D:\\Chamal garage pos & web\\garage-pos\\prisma\\schema.prisma",
    "isCustomOutput": true
  },
  "relativePath": "../../prisma",
  "clientVersion": "6.19.3",
  "engineVersion": "c2990dca591cba766e3b7ef5d9e8a84796e47ab7",
  "datasourceNames": [
    "db"
  ],
  "activeProvider": "mongodb",
  "postinstall": false,
  "inlineDatasources": {
    "db": {
      "url": {
        "fromEnvVar": "DATABASE_URL",
        "value": null
      }
    }
  },
  "inlineSchema": 'generator client {\n  provider = "prisma-client"\n  output   = "../generated/prisma"\n}\n\ndatasource db {\n  provider = "mongodb"\n  url      = env("DATABASE_URL")\n}\n\nmodel audit_logs {\n  id          BigInt   @id @map("_id")\n  user_id     BigInt?\n  action      String\n  table_name  String?\n  record_id   BigInt?\n  description String?\n  ip_address  String?\n  created_at  DateTime @default(now())\n  users       users?   @relation(fields: [user_id], references: [id], onDelete: Restrict, onUpdate: Restrict)\n\n  @@index([table_name, record_id])\n  @@index([user_id])\n}\n\nmodel attendances {\n  id              BigInt    @id @map("_id")\n  attendance_code String    @unique\n  employee_id     BigInt\n  employee_name   String\n  attendance_date DateTime\n  time_in         DateTime?\n  time_out        DateTime?\n  remarks         String?\n  created_by      BigInt?\n  updated_by      BigInt?\n  created_at      DateTime  @default(now())\n  updated_at      DateTime  @default(now())\n  employees       employees @relation(fields: [employee_id], references: [id], onDelete: Restrict, onUpdate: Restrict)\n  creator         users?    @relation("attendances_created_by", fields: [created_by], references: [id], onDelete: Restrict, onUpdate: Restrict)\n  updater         users?    @relation("attendances_updated_by", fields: [updated_by], references: [id], onDelete: Restrict, onUpdate: Restrict)\n\n  @@unique([employee_id, attendance_date])\n  @@index([employee_id])\n  @@index([attendance_date])\n  @@index([created_by])\n  @@index([updated_by])\n}\n\nmodel employees {\n  id                   BigInt                 @id @map("_id")\n  employee_code        String                 @unique\n  full_name            String\n  phone                String?\n  email                String?\n  address              String?\n  position             String?\n  department           String?\n  is_active            Boolean                @default(true)\n  user_id              BigInt?\n  created_at           DateTime               @default(now())\n  updated_at           DateTime               @default(now())\n  users                users?                 @relation(fields: [user_id], references: [id], onDelete: Restrict, onUpdate: Restrict)\n  attendances          attendances[]\n  repair_jobs          repair_jobs[]          @relation("repair_job_mechanic")\n  repair_job_mechanics repair_job_mechanics[] @relation("repair_job_mechanic_assignments")\n\n  @@index([user_id])\n  @@index([phone])\n}\n\nmodel customers {\n  id            BigInt        @id @map("_id")\n  customer_code String        @unique\n  full_name     String\n  phone         String\n  alt_phone     String?\n  email         String?\n  address       String?\n  city          String?\n  customer_type String        @default("Individual")\n  is_active     Boolean       @default(true)\n  notes         String?\n  created_at    DateTime      @default(now())\n  updated_at    DateTime      @default(now())\n  invoices      invoices[]\n  payments      payments[]\n  sales         sales[]\n  vehicles      vehicles[]\n  repair_jobs   repair_jobs[]\n\n  @@index([phone])\n}\n\nmodel expense_categories {\n  id            BigInt     @id @map("_id")\n  category_name String     @unique\n  description   String?\n  expenses      expenses[]\n}\n\nmodel expenses {\n  id                 BigInt                  @id @map("_id")\n  expense_code       String                  @unique\n  category_id        BigInt\n  expense_date       DateTime\n  description        String\n  amount             Float\n  payment_method     expenses_payment_method @default(CASH)\n  paid_to            String?\n  expense_status     String                  @default("PAID")\n  receipt            String?\n  reference_number   String?\n  notes              String?\n  created_by         BigInt?\n  created_at         DateTime                @default(now())\n  expense_categories expense_categories      @relation(fields: [category_id], references: [id], onUpdate: Restrict)\n  users              users?                  @relation(fields: [created_by], references: [id], onDelete: Restrict, onUpdate: Restrict)\n\n  @@index([category_id])\n  @@index([created_by])\n}\n\nmodel invoice_items {\n  id          BigInt                  @id @map("_id")\n  invoice_id  BigInt\n  part_id     BigInt?\n  description String\n  item_type   invoice_items_item_type\n  quantity    Float                   @default(1.00)\n  unit_price  Float\n  subtotal    Float\n  invoices    invoices                @relation(fields: [invoice_id], references: [id], onUpdate: Restrict)\n  parts       parts?                  @relation(fields: [part_id], references: [id], onDelete: Restrict, onUpdate: Restrict)\n\n  @@index([invoice_id])\n  @@index([part_id])\n}\n\nmodel invoices {\n  id                  BigInt                  @id @map("_id")\n  invoice_code        String                  @unique\n  customer_id         BigInt\n  repair_job_id       BigInt?\n  sale_id             BigInt?\n  invoice_type        String                  @default("Repair Invoice")\n  vehicle_number      String?\n  payment_method      String?\n  invoice_date        DateTime\n  due_date            DateTime?\n  subtotal            Float                   @default(0.00)\n  discount            Float                   @default(0.00)\n  additional_charges  Float                   @default(0.00)\n  total_amount        Float                   @default(0.00)\n  paid_amount         Float                   @default(0.00)\n  balance_amount      Float                   @default(0.00)\n  invoice_status      invoices_invoice_status @default(UNPAID)\n  notes               String?\n  created_by          BigInt?\n  created_at          DateTime                @default(now())\n  invoice_items       invoice_items[]\n  customers           customers               @relation(fields: [customer_id], references: [id], onUpdate: Restrict)\n  repair_jobs         repair_jobs?            @relation(fields: [repair_job_id], references: [id], onDelete: Restrict, onUpdate: Restrict)\n  sales               sales?                  @relation(fields: [sale_id], references: [id], onDelete: Restrict, onUpdate: Restrict)\n  users               users?                  @relation(fields: [created_by], references: [id], onDelete: Restrict, onUpdate: Restrict)\n  payment_allocations payment_allocations[]\n\n  @@index([created_by])\n  @@index([customer_id])\n  @@index([invoice_date])\n  @@index([repair_job_id])\n  @@index([sale_id])\n}\n\nmodel login_attempts {\n  id                BigInt   @id @map("_id")\n  username_or_email String\n  successful        Boolean  @default(false)\n  attempted_at      DateTime @default(now())\n  ip_address        String?\n}\n\nmodel part_stock {\n  id             BigInt                    @id @map("_id")\n  part_id        BigInt\n  condition_type part_stock_condition_type\n  quantity       Int                       @default(0)\n  rack_number    String?\n  parts          parts                     @relation(fields: [part_id], references: [id], onUpdate: Restrict)\n\n  @@unique([part_id, condition_type])\n}\n\nmodel parts {\n  id                     BigInt                   @id @map("_id")\n  part_code              String                   @unique\n  part_name              String\n  category               String?\n  brand                  String?\n  description            String?\n  vehicle_compatibility  String?\n  compatible_models      String?\n  purchase_price         Float                    @default(0.00)\n  selling_price          Float                    @default(0.00)\n  minimum_stock          Int                      @default(0)\n  supplier_id            BigInt?\n  is_active              Boolean                  @default(true)\n  created_at             DateTime                 @default(now())\n  updated_at             DateTime                 @default(now())\n  supplier               suppliers?               @relation(fields: [supplier_id], references: [id], onDelete: SetNull, onUpdate: Restrict)\n  invoice_items          invoice_items[]\n  part_stock             part_stock[]\n  purchase_items         purchase_items[]\n  repair_job_parts       repair_job_parts[]\n  sale_items             sale_items[]\n  stock_adjustment_items stock_adjustment_items[]\n  stock_movements        stock_movements[]\n\n  @@index([supplier_id])\n}\n\nmodel password_reset_tokens {\n  id         BigInt    @id @map("_id")\n  user_id    BigInt\n  token_hash String    @unique\n  expires_at DateTime\n  used_at    DateTime?\n  created_at DateTime  @default(now())\n  users      users     @relation(fields: [user_id], references: [id], onUpdate: Restrict)\n\n  @@index([user_id])\n}\n\nmodel payment_allocations {\n  id               BigInt   @id @map("_id")\n  payment_id       BigInt\n  invoice_id       BigInt\n  allocated_amount Float\n  created_at       DateTime @default(now())\n  payments         payments @relation(fields: [payment_id], references: [id], onUpdate: Restrict)\n  invoices         invoices @relation(fields: [invoice_id], references: [id], onUpdate: Restrict)\n\n  @@index([invoice_id])\n  @@index([payment_id])\n}\n\nmodel payments {\n  id                  BigInt                  @id @map("_id")\n  payment_code        String                  @unique\n  customer_id         BigInt\n  payment_date        DateTime\n  amount              Float\n  payment_method      payments_payment_method @default(CASH)\n  payment_status      String                  @default("COMPLETED")\n  reference_number    String?\n  notes               String?\n  received_by         BigInt?\n  created_at          DateTime                @default(now())\n  payment_allocations payment_allocations[]\n  customers           customers               @relation(fields: [customer_id], references: [id], onUpdate: Restrict)\n  users               users?                  @relation(fields: [received_by], references: [id], onDelete: Restrict, onUpdate: Restrict)\n\n  @@index([customer_id])\n  @@index([received_by])\n}\n\nmodel purchase_items {\n  id             BigInt                        @id @map("_id")\n  purchase_id    BigInt\n  part_id        BigInt\n  condition_type purchase_items_condition_type\n  quantity       Int\n  unit_cost      Float\n  selling_price  Float                         @default(0.00)\n  subtotal       Float\n  created_at     DateTime                      @default(now())\n  purchases      purchases                     @relation(fields: [purchase_id], references: [id], onUpdate: Restrict)\n  parts          parts                         @relation(fields: [part_id], references: [id], onUpdate: Restrict)\n\n  @@index([part_id])\n  @@index([purchase_id])\n}\n\nmodel purchase_payments {\n  id               BigInt                           @id @map("_id")\n  payment_code     String                           @unique\n  purchase_id      BigInt\n  amount           Float\n  payment_method   purchase_payments_payment_method @default(CASH)\n  payment_date     DateTime\n  reference_number String?\n  notes            String?\n  received_by      BigInt?\n  created_at       DateTime                         @default(now())\n  purchases        purchases                        @relation(fields: [purchase_id], references: [id], onUpdate: Restrict)\n  users            users?                           @relation(fields: [received_by], references: [id], onDelete: Restrict, onUpdate: Restrict)\n\n  @@index([purchase_id])\n  @@index([received_by])\n}\n\nmodel purchases {\n  id                 BigInt                    @id @map("_id")\n  purchase_code      String                    @unique\n  purchase_type      String                    @default("SUPPLIER")\n  supplier_id        BigInt\n  invoice_number     String?\n  purchase_date      DateTime\n  due_date           DateTime?\n  subtotal           Float                     @default(0.00)\n  discount           Float                     @default(0.00)\n  additional_charges Float                     @default(0.00)\n  total_amount       Float                     @default(0.00)\n  paid_amount        Float                     @default(0.00)\n  balance_amount     Float                     @default(0.00)\n  payment_status     purchases_payment_status  @default(UNPAID)\n  purchase_status    purchases_purchase_status @default(RECEIVED)\n  notes              String?\n  created_by         BigInt?\n  created_at         DateTime                  @default(now())\n  updated_at         DateTime                  @default(now())\n  purchase_items     purchase_items[]\n  purchase_payments  purchase_payments[]\n  suppliers          suppliers                 @relation(fields: [supplier_id], references: [id], onUpdate: Restrict)\n  users              users?                    @relation(fields: [created_by], references: [id], onDelete: Restrict, onUpdate: Restrict)\n\n  @@index([created_by])\n  @@index([purchase_date])\n  @@index([supplier_id])\n}\n\nmodel repair_job_labour {\n  id            BigInt      @id @map("_id")\n  repair_job_id BigInt\n  description   String\n  quantity      Float       @default(1.00)\n  unit_price    Float\n  subtotal      Float\n  created_at    DateTime    @default(now())\n  repair_jobs   repair_jobs @relation(fields: [repair_job_id], references: [id], onUpdate: Restrict)\n\n  @@index([repair_job_id])\n}\n\nmodel repair_job_parts {\n  id             BigInt                          @id @map("_id")\n  repair_job_id  BigInt\n  part_id        BigInt\n  condition_type repair_job_parts_condition_type\n  quantity       Int\n  unit_price     Float\n  subtotal       Float\n  stock_status   repair_job_parts_stock_status   @default(REQUESTED)\n  created_at     DateTime                        @default(now())\n  repair_jobs    repair_jobs                     @relation(fields: [repair_job_id], references: [id], onUpdate: Restrict)\n  parts          parts                           @relation(fields: [part_id], references: [id], onUpdate: Restrict)\n\n  @@index([part_id])\n  @@index([repair_job_id])\n}\n\nmodel repair_job_status_history {\n  id            BigInt      @id @map("_id")\n  repair_job_id BigInt\n  old_status    String?\n  new_status    String\n  notes         String?\n  changed_by    BigInt?\n  changed_at    DateTime    @default(now())\n  repair_jobs   repair_jobs @relation(fields: [repair_job_id], references: [id], onUpdate: Restrict)\n  users         users?      @relation(fields: [changed_by], references: [id], onDelete: Restrict, onUpdate: Restrict)\n\n  @@index([changed_by])\n  @@index([repair_job_id])\n}\n\nmodel repair_jobs {\n  id                        BigInt                      @id @map("_id")\n  job_code                  String                      @unique\n  vehicle_number            String\n  job_status                String                      @default("RECEIVED")\n  description               String?\n  customer_id               BigInt?\n  vehicle_id                BigInt?\n  mechanic_id               BigInt?\n  priority                  String                      @default("MEDIUM")\n  complaint                 String?\n  inspection_notes          String?\n  additional_notes          String?\n  estimated_completion      DateTime?\n  estimated_cost            Float                       @default(0.00)\n  created_at                DateTime                    @default(now())\n  updated_at                DateTime                    @default(now())\n  customers                 customers?                  @relation(fields: [customer_id], references: [id], onDelete: SetNull, onUpdate: Restrict)\n  vehicles                  vehicles?                   @relation(fields: [vehicle_id], references: [id], onDelete: SetNull, onUpdate: Restrict)\n  mechanic                  employees?                  @relation("repair_job_mechanic", fields: [mechanic_id], references: [id], onDelete: SetNull, onUpdate: Restrict)\n  invoices                  invoices[]\n  repair_job_labour         repair_job_labour[]\n  repair_job_parts          repair_job_parts[]\n  repair_job_status_history repair_job_status_history[]\n  repair_job_mechanics      repair_job_mechanics[]\n\n  @@index([customer_id])\n  @@index([vehicle_id])\n  @@index([mechanic_id])\n  @@index([job_status])\n}\n\nmodel repair_job_mechanics {\n  id            BigInt      @id @map("_id")\n  repair_job_id BigInt\n  employee_id   BigInt\n  assigned_at   DateTime    @default(now())\n  repair_jobs   repair_jobs @relation(fields: [repair_job_id], references: [id], onDelete: Cascade, onUpdate: Restrict)\n  employees     employees   @relation("repair_job_mechanic_assignments", fields: [employee_id], references: [id], onUpdate: Restrict)\n\n  @@unique([repair_job_id, employee_id])\n  @@index([employee_id])\n  @@index([repair_job_id])\n}\n\nmodel roles {\n  id               BigInt             @id @map("_id")\n  role_name        String             @unique\n  description      String?\n  created_at       DateTime           @default(now())\n  user_roles       user_roles[]\n  role_permissions role_permissions[]\n}\n\nmodel sale_items {\n  id             BigInt                    @id @map("_id")\n  sale_id        BigInt\n  part_id        BigInt\n  condition_type sale_items_condition_type\n  quantity       Int\n  unit_price     Float\n  subtotal       Float\n  sales          sales                     @relation(fields: [sale_id], references: [id], onUpdate: Restrict)\n  parts          parts                     @relation(fields: [part_id], references: [id], onUpdate: Restrict)\n\n  @@index([part_id])\n  @@index([sale_id])\n}\n\nmodel sales {\n  id             BigInt            @id @map("_id")\n  sale_code      String            @unique\n  customer_id    BigInt?\n  sale_date      DateTime\n  subtotal       Float             @default(0.00)\n  discount       Float             @default(0.00)\n  total_amount   Float             @default(0.00)\n  paid_amount    Float             @default(0.00)\n  balance_amount Float             @default(0.00)\n  sale_status    sales_sale_status @default(COMPLETED)\n  notes          String?\n  created_by     BigInt?\n  created_at     DateTime          @default(now())\n  invoices       invoices[]\n  sale_items     sale_items[]\n  customers      customers?        @relation(fields: [customer_id], references: [id], onDelete: Restrict, onUpdate: Restrict)\n  users          users?            @relation(fields: [created_by], references: [id], onDelete: Restrict, onUpdate: Restrict)\n\n  @@index([created_by])\n  @@index([customer_id])\n}\n\nmodel sessions {\n  id                 BigInt   @id @map("_id")\n  user_id            BigInt\n  session_token_hash String   @unique\n  expires_at         DateTime\n  created_at         DateTime @default(now())\n  users              users    @relation(fields: [user_id], references: [id], onUpdate: Restrict)\n\n  @@index([user_id])\n}\n\nmodel stock_adjustment_items {\n  id                  BigInt                                 @id @map("_id")\n  adjustment_id       BigInt\n  part_id             BigInt\n  condition_type      stock_adjustment_items_condition_type\n  previous_quantity   Int\n  adjustment_type     stock_adjustment_items_adjustment_type\n  adjustment_quantity Int\n  new_quantity        Int\n  stock_adjustments   stock_adjustments                      @relation(fields: [adjustment_id], references: [id], onUpdate: Restrict)\n  parts               parts                                  @relation(fields: [part_id], references: [id], onUpdate: Restrict)\n\n  @@index([adjustment_id])\n  @@index([part_id])\n}\n\nmodel stock_adjustments {\n  id                     BigInt                   @id @map("_id")\n  adjustment_code        String                   @unique\n  adjustment_date        DateTime\n  reason                 String\n  notes                  String?\n  created_by             BigInt?\n  created_at             DateTime                 @default(now())\n  stock_adjustment_items stock_adjustment_items[]\n  users                  users?                   @relation(fields: [created_by], references: [id], onDelete: Restrict, onUpdate: Restrict)\n\n  @@index([created_by])\n}\n\nmodel stock_movements {\n  id                BigInt                         @id @map("_id")\n  movement_code     String                         @unique\n  part_id           BigInt\n  condition_type    stock_movements_condition_type\n  movement_type     stock_movements_movement_type\n  quantity_change   Int\n  previous_quantity Int\n  new_quantity      Int\n  reference_type    String?\n  reference_id      BigInt?\n  reason            String?\n  created_by        BigInt?\n  created_at        DateTime                       @default(now())\n  parts             parts                          @relation(fields: [part_id], references: [id], onUpdate: Restrict)\n  users             users?                         @relation(fields: [created_by], references: [id], onDelete: Restrict, onUpdate: Restrict)\n\n  @@index([created_by])\n  @@index([part_id, condition_type])\n  @@index([reference_type, reference_id])\n}\n\nmodel suppliers {\n  id                  BigInt      @id @map("_id")\n  supplier_code       String      @unique\n  supplier_name       String\n  contact_person      String?\n  phone               String?\n  email               String?\n  address             String?\n  registration_number String?\n  categories          String?\n  payment_terms       String?\n  tax_number          String?\n  opening_balance     Float       @default(0.00)\n  notes               String?\n  is_active           Boolean     @default(true)\n  created_at          DateTime    @default(now())\n  updated_at          DateTime    @default(now())\n  purchases           purchases[]\n  parts               parts[]\n}\n\nmodel user_roles {\n  id      BigInt @id @map("_id")\n  user_id BigInt\n  role_id BigInt\n  users   users  @relation(fields: [user_id], references: [id], onUpdate: Restrict)\n  roles   roles  @relation(fields: [role_id], references: [id], onUpdate: Restrict)\n\n  @@unique([user_id, role_id])\n  @@index([role_id])\n}\n\nmodel users {\n  id                        BigInt                      @id @map("_id")\n  user_code                 String                      @unique\n  username                  String                      @unique\n  email                     String?                     @unique\n  password_hash             String\n  full_name                 String\n  phone                     String?\n  is_active                 Boolean                     @default(true)\n  last_login_at             DateTime?\n  created_at                DateTime                    @default(now())\n  updated_at                DateTime                    @default(now())\n  audit_logs                audit_logs[]\n  expenses                  expenses[]\n  invoices                  invoices[]\n  password_reset_tokens     password_reset_tokens[]\n  payments                  payments[]\n  purchase_payments         purchase_payments[]\n  purchases                 purchases[]\n  repair_job_status_history repair_job_status_history[]\n  sales                     sales[]\n  sessions                  sessions[]\n  stock_adjustments         stock_adjustments[]\n  stock_movements           stock_movements[]\n  attendances               attendances[]               @relation("attendances_created_by")\n  attendances_updated       attendances[]               @relation("attendances_updated_by")\n  employees                 employees[]\n  user_roles                user_roles[]\n  permission_overrides      user_permission_overrides[] @relation("permission_override_user")\n  permission_changes        user_permission_overrides[] @relation("permission_override_changed_by")\n}\n\nmodel vehicle_types {\n  id        BigInt     @id @map("_id")\n  type_name String     @unique\n  vehicles  vehicles[]\n}\n\nmodel vehicles {\n  id                  BigInt        @id @map("_id")\n  vehicle_code        String        @unique\n  customer_id         BigInt\n  vehicle_type_id     BigInt\n  registration_number String        @unique\n  make                String?\n  model               String?\n  year                Int?\n  colour              String?\n  fuel_type           String?\n  mileage             Int?\n  chassis_number      String?\n  engine_number       String?\n  notes               String?\n  created_at          DateTime      @default(now())\n  updated_at          DateTime      @default(now())\n  customers           customers     @relation(fields: [customer_id], references: [id], onUpdate: Restrict)\n  vehicle_types       vehicle_types @relation(fields: [vehicle_type_id], references: [id], onUpdate: Restrict)\n  repair_jobs         repair_jobs[]\n\n  @@index([customer_id])\n  @@index([vehicle_type_id])\n}\n\nenum part_stock_condition_type {\n  BRAND_NEW\n  RECONDITIONED\n}\n\nenum purchase_items_condition_type {\n  BRAND_NEW\n  RECONDITIONED\n}\n\nenum repair_job_parts_condition_type {\n  BRAND_NEW\n  RECONDITIONED\n}\n\nenum sale_items_condition_type {\n  BRAND_NEW\n  RECONDITIONED\n}\n\nenum stock_adjustment_items_condition_type {\n  BRAND_NEW\n  RECONDITIONED\n}\n\nenum stock_movements_condition_type {\n  BRAND_NEW\n  RECONDITIONED\n}\n\nenum invoice_items_item_type {\n  PART\n  LABOUR\n  SERVICE\n  OTHER\n}\n\nenum purchase_payments_payment_method {\n  CASH\n  CARD\n  BANK_TRANSFER\n  CHEQUE\n  OTHER\n}\n\nenum stock_movements_movement_type {\n  PURCHASE\n  SALE\n  REPAIR_ISSUE\n  REPAIR_RETURN\n  ADJUSTMENT_IN\n  ADJUSTMENT_OUT\n  PURCHASE_RETURN\n  SALE_RETURN\n}\n\nenum payments_payment_method {\n  CASH\n  CARD\n  BANK_TRANSFER\n  CHEQUE\n  OTHER\n}\n\nenum stock_adjustment_items_adjustment_type {\n  INCREASE\n  DECREASE\n}\n\nenum expenses_payment_method {\n  CASH\n  CARD\n  BANK_TRANSFER\n  CHEQUE\n  OTHER\n}\n\nenum repair_job_parts_stock_status {\n  REQUESTED\n  ISSUED\n  RETURNED\n}\n\nenum sales_sale_status {\n  COMPLETED\n  CANCELLED\n}\n\nenum purchases_payment_status {\n  UNPAID\n  PARTIAL\n  PAID\n}\n\nenum invoices_invoice_status {\n  UNPAID\n  PARTIAL\n  PAID\n  CANCELLED\n}\n\nenum purchases_purchase_status {\n  DRAFT\n  RECEIVED\n  CANCELLED\n}\n\nenum permission_override_effect {\n  ALLOW\n  DENY\n}\n\nmodel permissions {\n  id              BigInt   @id @map("_id")\n  permission_key  String   @unique\n  permission_name String\n  module_name     String\n  description     String?\n  created_at      DateTime @default(now())\n\n  role_permissions          role_permissions[]\n  user_permission_overrides user_permission_overrides[]\n}\n\nmodel role_permissions {\n  id            BigInt @id @map("_id")\n  role_id       BigInt\n  permission_id BigInt\n\n  roles       roles       @relation(fields: [role_id], references: [id], onDelete: Cascade)\n  permissions permissions @relation(fields: [permission_id], references: [id], onDelete: Cascade)\n\n  @@unique([role_id, permission_id])\n  @@index([permission_id])\n}\n\nmodel user_permission_overrides {\n  id            BigInt                     @id @map("_id")\n  user_id       BigInt\n  permission_id BigInt\n  effect        permission_override_effect\n  changed_by    BigInt?\n  created_at    DateTime                   @default(now())\n  updated_at    DateTime                   @default(now()) @updatedAt\n\n  users       users       @relation("permission_override_user", fields: [user_id], references: [id], onDelete: Cascade)\n  permissions permissions @relation(fields: [permission_id], references: [id], onDelete: Cascade)\n  changer     users?      @relation("permission_override_changed_by", fields: [changed_by], references: [id], onDelete: SetNull)\n\n  @@unique([user_id, permission_id])\n  @@index([permission_id])\n  @@index([changed_by])\n}\n\nmodel id_sequences {\n  name       String @id @map("_id")\n  next_value BigInt @default(1)\n}\n',
  "inlineSchemaHash": "1ae39ef99bc674a7167b33a0e8800d6fa1a498a3c348d3d1640da24cf8dfe83b",
  "copyEngine": true,
  "runtimeDataModel": {
    "models": {},
    "enums": {},
    "types": {}
  },
  "dirname": ""
};
config.runtimeDataModel = JSON.parse('{"models":{"audit_logs":{"dbName":null,"schema":null,"fields":[{"name":"id","dbName":"_id","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":true,"isReadOnly":false,"hasDefaultValue":false,"type":"BigInt","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"user_id","kind":"scalar","isList":false,"isRequired":false,"isUnique":false,"isId":false,"isReadOnly":true,"hasDefaultValue":false,"type":"BigInt","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"action","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"String","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"table_name","kind":"scalar","isList":false,"isRequired":false,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"String","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"record_id","kind":"scalar","isList":false,"isRequired":false,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"BigInt","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"description","kind":"scalar","isList":false,"isRequired":false,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"String","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"ip_address","kind":"scalar","isList":false,"isRequired":false,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"String","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"created_at","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":true,"type":"DateTime","nativeType":null,"default":{"name":"now","args":[]},"isGenerated":false,"isUpdatedAt":false},{"name":"users","kind":"object","isList":false,"isRequired":false,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"users","nativeType":null,"relationName":"audit_logsTousers","relationFromFields":["user_id"],"relationToFields":["id"],"relationOnDelete":"Restrict","relationOnUpdate":"Restrict","isGenerated":false,"isUpdatedAt":false}],"primaryKey":null,"uniqueFields":[],"uniqueIndexes":[],"isGenerated":false},"attendances":{"dbName":null,"schema":null,"fields":[{"name":"id","dbName":"_id","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":true,"isReadOnly":false,"hasDefaultValue":false,"type":"BigInt","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"attendance_code","kind":"scalar","isList":false,"isRequired":true,"isUnique":true,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"String","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"employee_id","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":true,"hasDefaultValue":false,"type":"BigInt","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"employee_name","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"String","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"attendance_date","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"DateTime","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"time_in","kind":"scalar","isList":false,"isRequired":false,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"DateTime","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"time_out","kind":"scalar","isList":false,"isRequired":false,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"DateTime","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"remarks","kind":"scalar","isList":false,"isRequired":false,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"String","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"created_by","kind":"scalar","isList":false,"isRequired":false,"isUnique":false,"isId":false,"isReadOnly":true,"hasDefaultValue":false,"type":"BigInt","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"updated_by","kind":"scalar","isList":false,"isRequired":false,"isUnique":false,"isId":false,"isReadOnly":true,"hasDefaultValue":false,"type":"BigInt","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"created_at","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":true,"type":"DateTime","nativeType":null,"default":{"name":"now","args":[]},"isGenerated":false,"isUpdatedAt":false},{"name":"updated_at","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":true,"type":"DateTime","nativeType":null,"default":{"name":"now","args":[]},"isGenerated":false,"isUpdatedAt":false},{"name":"employees","kind":"object","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"employees","nativeType":null,"relationName":"attendancesToemployees","relationFromFields":["employee_id"],"relationToFields":["id"],"relationOnDelete":"Restrict","relationOnUpdate":"Restrict","isGenerated":false,"isUpdatedAt":false},{"name":"creator","kind":"object","isList":false,"isRequired":false,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"users","nativeType":null,"relationName":"attendances_created_by","relationFromFields":["created_by"],"relationToFields":["id"],"relationOnDelete":"Restrict","relationOnUpdate":"Restrict","isGenerated":false,"isUpdatedAt":false},{"name":"updater","kind":"object","isList":false,"isRequired":false,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"users","nativeType":null,"relationName":"attendances_updated_by","relationFromFields":["updated_by"],"relationToFields":["id"],"relationOnDelete":"Restrict","relationOnUpdate":"Restrict","isGenerated":false,"isUpdatedAt":false}],"primaryKey":null,"uniqueFields":[["employee_id","attendance_date"]],"uniqueIndexes":[{"name":null,"fields":["employee_id","attendance_date"]}],"isGenerated":false},"employees":{"dbName":null,"schema":null,"fields":[{"name":"id","dbName":"_id","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":true,"isReadOnly":false,"hasDefaultValue":false,"type":"BigInt","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"employee_code","kind":"scalar","isList":false,"isRequired":true,"isUnique":true,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"String","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"full_name","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"String","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"phone","kind":"scalar","isList":false,"isRequired":false,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"String","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"email","kind":"scalar","isList":false,"isRequired":false,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"String","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"address","kind":"scalar","isList":false,"isRequired":false,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"String","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"position","kind":"scalar","isList":false,"isRequired":false,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"String","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"department","kind":"scalar","isList":false,"isRequired":false,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"String","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"is_active","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":true,"type":"Boolean","nativeType":null,"default":true,"isGenerated":false,"isUpdatedAt":false},{"name":"user_id","kind":"scalar","isList":false,"isRequired":false,"isUnique":false,"isId":false,"isReadOnly":true,"hasDefaultValue":false,"type":"BigInt","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"created_at","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":true,"type":"DateTime","nativeType":null,"default":{"name":"now","args":[]},"isGenerated":false,"isUpdatedAt":false},{"name":"updated_at","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":true,"type":"DateTime","nativeType":null,"default":{"name":"now","args":[]},"isGenerated":false,"isUpdatedAt":false},{"name":"users","kind":"object","isList":false,"isRequired":false,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"users","nativeType":null,"relationName":"employeesTousers","relationFromFields":["user_id"],"relationToFields":["id"],"relationOnDelete":"Restrict","relationOnUpdate":"Restrict","isGenerated":false,"isUpdatedAt":false},{"name":"attendances","kind":"object","isList":true,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"attendances","nativeType":null,"relationName":"attendancesToemployees","relationFromFields":[],"relationToFields":[],"isGenerated":false,"isUpdatedAt":false},{"name":"repair_jobs","kind":"object","isList":true,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"repair_jobs","nativeType":null,"relationName":"repair_job_mechanic","relationFromFields":[],"relationToFields":[],"isGenerated":false,"isUpdatedAt":false},{"name":"repair_job_mechanics","kind":"object","isList":true,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"repair_job_mechanics","nativeType":null,"relationName":"repair_job_mechanic_assignments","relationFromFields":[],"relationToFields":[],"isGenerated":false,"isUpdatedAt":false}],"primaryKey":null,"uniqueFields":[],"uniqueIndexes":[],"isGenerated":false},"customers":{"dbName":null,"schema":null,"fields":[{"name":"id","dbName":"_id","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":true,"isReadOnly":false,"hasDefaultValue":false,"type":"BigInt","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"customer_code","kind":"scalar","isList":false,"isRequired":true,"isUnique":true,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"String","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"full_name","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"String","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"phone","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"String","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"alt_phone","kind":"scalar","isList":false,"isRequired":false,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"String","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"email","kind":"scalar","isList":false,"isRequired":false,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"String","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"address","kind":"scalar","isList":false,"isRequired":false,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"String","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"city","kind":"scalar","isList":false,"isRequired":false,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"String","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"customer_type","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":true,"type":"String","nativeType":null,"default":"Individual","isGenerated":false,"isUpdatedAt":false},{"name":"is_active","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":true,"type":"Boolean","nativeType":null,"default":true,"isGenerated":false,"isUpdatedAt":false},{"name":"notes","kind":"scalar","isList":false,"isRequired":false,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"String","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"created_at","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":true,"type":"DateTime","nativeType":null,"default":{"name":"now","args":[]},"isGenerated":false,"isUpdatedAt":false},{"name":"updated_at","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":true,"type":"DateTime","nativeType":null,"default":{"name":"now","args":[]},"isGenerated":false,"isUpdatedAt":false},{"name":"invoices","kind":"object","isList":true,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"invoices","nativeType":null,"relationName":"customersToinvoices","relationFromFields":[],"relationToFields":[],"isGenerated":false,"isUpdatedAt":false},{"name":"payments","kind":"object","isList":true,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"payments","nativeType":null,"relationName":"customersTopayments","relationFromFields":[],"relationToFields":[],"isGenerated":false,"isUpdatedAt":false},{"name":"sales","kind":"object","isList":true,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"sales","nativeType":null,"relationName":"customersTosales","relationFromFields":[],"relationToFields":[],"isGenerated":false,"isUpdatedAt":false},{"name":"vehicles","kind":"object","isList":true,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"vehicles","nativeType":null,"relationName":"customersTovehicles","relationFromFields":[],"relationToFields":[],"isGenerated":false,"isUpdatedAt":false},{"name":"repair_jobs","kind":"object","isList":true,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"repair_jobs","nativeType":null,"relationName":"customersTorepair_jobs","relationFromFields":[],"relationToFields":[],"isGenerated":false,"isUpdatedAt":false}],"primaryKey":null,"uniqueFields":[],"uniqueIndexes":[],"isGenerated":false},"expense_categories":{"dbName":null,"schema":null,"fields":[{"name":"id","dbName":"_id","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":true,"isReadOnly":false,"hasDefaultValue":false,"type":"BigInt","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"category_name","kind":"scalar","isList":false,"isRequired":true,"isUnique":true,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"String","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"description","kind":"scalar","isList":false,"isRequired":false,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"String","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"expenses","kind":"object","isList":true,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"expenses","nativeType":null,"relationName":"expense_categoriesToexpenses","relationFromFields":[],"relationToFields":[],"isGenerated":false,"isUpdatedAt":false}],"primaryKey":null,"uniqueFields":[],"uniqueIndexes":[],"isGenerated":false},"expenses":{"dbName":null,"schema":null,"fields":[{"name":"id","dbName":"_id","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":true,"isReadOnly":false,"hasDefaultValue":false,"type":"BigInt","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"expense_code","kind":"scalar","isList":false,"isRequired":true,"isUnique":true,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"String","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"category_id","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":true,"hasDefaultValue":false,"type":"BigInt","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"expense_date","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"DateTime","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"description","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"String","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"amount","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"Float","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"payment_method","kind":"enum","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":true,"type":"expenses_payment_method","nativeType":null,"default":"CASH","isGenerated":false,"isUpdatedAt":false},{"name":"paid_to","kind":"scalar","isList":false,"isRequired":false,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"String","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"expense_status","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":true,"type":"String","nativeType":null,"default":"PAID","isGenerated":false,"isUpdatedAt":false},{"name":"receipt","kind":"scalar","isList":false,"isRequired":false,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"String","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"reference_number","kind":"scalar","isList":false,"isRequired":false,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"String","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"notes","kind":"scalar","isList":false,"isRequired":false,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"String","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"created_by","kind":"scalar","isList":false,"isRequired":false,"isUnique":false,"isId":false,"isReadOnly":true,"hasDefaultValue":false,"type":"BigInt","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"created_at","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":true,"type":"DateTime","nativeType":null,"default":{"name":"now","args":[]},"isGenerated":false,"isUpdatedAt":false},{"name":"expense_categories","kind":"object","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"expense_categories","nativeType":null,"relationName":"expense_categoriesToexpenses","relationFromFields":["category_id"],"relationToFields":["id"],"relationOnUpdate":"Restrict","isGenerated":false,"isUpdatedAt":false},{"name":"users","kind":"object","isList":false,"isRequired":false,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"users","nativeType":null,"relationName":"expensesTousers","relationFromFields":["created_by"],"relationToFields":["id"],"relationOnDelete":"Restrict","relationOnUpdate":"Restrict","isGenerated":false,"isUpdatedAt":false}],"primaryKey":null,"uniqueFields":[],"uniqueIndexes":[],"isGenerated":false},"invoice_items":{"dbName":null,"schema":null,"fields":[{"name":"id","dbName":"_id","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":true,"isReadOnly":false,"hasDefaultValue":false,"type":"BigInt","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"invoice_id","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":true,"hasDefaultValue":false,"type":"BigInt","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"part_id","kind":"scalar","isList":false,"isRequired":false,"isUnique":false,"isId":false,"isReadOnly":true,"hasDefaultValue":false,"type":"BigInt","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"description","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"String","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"item_type","kind":"enum","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"invoice_items_item_type","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"quantity","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":true,"type":"Float","nativeType":null,"default":1,"isGenerated":false,"isUpdatedAt":false},{"name":"unit_price","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"Float","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"subtotal","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"Float","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"invoices","kind":"object","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"invoices","nativeType":null,"relationName":"invoice_itemsToinvoices","relationFromFields":["invoice_id"],"relationToFields":["id"],"relationOnUpdate":"Restrict","isGenerated":false,"isUpdatedAt":false},{"name":"parts","kind":"object","isList":false,"isRequired":false,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"parts","nativeType":null,"relationName":"invoice_itemsToparts","relationFromFields":["part_id"],"relationToFields":["id"],"relationOnDelete":"Restrict","relationOnUpdate":"Restrict","isGenerated":false,"isUpdatedAt":false}],"primaryKey":null,"uniqueFields":[],"uniqueIndexes":[],"isGenerated":false},"invoices":{"dbName":null,"schema":null,"fields":[{"name":"id","dbName":"_id","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":true,"isReadOnly":false,"hasDefaultValue":false,"type":"BigInt","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"invoice_code","kind":"scalar","isList":false,"isRequired":true,"isUnique":true,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"String","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"customer_id","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":true,"hasDefaultValue":false,"type":"BigInt","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"repair_job_id","kind":"scalar","isList":false,"isRequired":false,"isUnique":false,"isId":false,"isReadOnly":true,"hasDefaultValue":false,"type":"BigInt","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"sale_id","kind":"scalar","isList":false,"isRequired":false,"isUnique":false,"isId":false,"isReadOnly":true,"hasDefaultValue":false,"type":"BigInt","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"invoice_type","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":true,"type":"String","nativeType":null,"default":"Repair Invoice","isGenerated":false,"isUpdatedAt":false},{"name":"vehicle_number","kind":"scalar","isList":false,"isRequired":false,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"String","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"payment_method","kind":"scalar","isList":false,"isRequired":false,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"String","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"invoice_date","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"DateTime","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"due_date","kind":"scalar","isList":false,"isRequired":false,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"DateTime","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"subtotal","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":true,"type":"Float","nativeType":null,"default":0,"isGenerated":false,"isUpdatedAt":false},{"name":"discount","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":true,"type":"Float","nativeType":null,"default":0,"isGenerated":false,"isUpdatedAt":false},{"name":"additional_charges","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":true,"type":"Float","nativeType":null,"default":0,"isGenerated":false,"isUpdatedAt":false},{"name":"total_amount","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":true,"type":"Float","nativeType":null,"default":0,"isGenerated":false,"isUpdatedAt":false},{"name":"paid_amount","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":true,"type":"Float","nativeType":null,"default":0,"isGenerated":false,"isUpdatedAt":false},{"name":"balance_amount","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":true,"type":"Float","nativeType":null,"default":0,"isGenerated":false,"isUpdatedAt":false},{"name":"invoice_status","kind":"enum","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":true,"type":"invoices_invoice_status","nativeType":null,"default":"UNPAID","isGenerated":false,"isUpdatedAt":false},{"name":"notes","kind":"scalar","isList":false,"isRequired":false,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"String","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"created_by","kind":"scalar","isList":false,"isRequired":false,"isUnique":false,"isId":false,"isReadOnly":true,"hasDefaultValue":false,"type":"BigInt","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"created_at","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":true,"type":"DateTime","nativeType":null,"default":{"name":"now","args":[]},"isGenerated":false,"isUpdatedAt":false},{"name":"invoice_items","kind":"object","isList":true,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"invoice_items","nativeType":null,"relationName":"invoice_itemsToinvoices","relationFromFields":[],"relationToFields":[],"isGenerated":false,"isUpdatedAt":false},{"name":"customers","kind":"object","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"customers","nativeType":null,"relationName":"customersToinvoices","relationFromFields":["customer_id"],"relationToFields":["id"],"relationOnUpdate":"Restrict","isGenerated":false,"isUpdatedAt":false},{"name":"repair_jobs","kind":"object","isList":false,"isRequired":false,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"repair_jobs","nativeType":null,"relationName":"invoicesTorepair_jobs","relationFromFields":["repair_job_id"],"relationToFields":["id"],"relationOnDelete":"Restrict","relationOnUpdate":"Restrict","isGenerated":false,"isUpdatedAt":false},{"name":"sales","kind":"object","isList":false,"isRequired":false,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"sales","nativeType":null,"relationName":"invoicesTosales","relationFromFields":["sale_id"],"relationToFields":["id"],"relationOnDelete":"Restrict","relationOnUpdate":"Restrict","isGenerated":false,"isUpdatedAt":false},{"name":"users","kind":"object","isList":false,"isRequired":false,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"users","nativeType":null,"relationName":"invoicesTousers","relationFromFields":["created_by"],"relationToFields":["id"],"relationOnDelete":"Restrict","relationOnUpdate":"Restrict","isGenerated":false,"isUpdatedAt":false},{"name":"payment_allocations","kind":"object","isList":true,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"payment_allocations","nativeType":null,"relationName":"invoicesTopayment_allocations","relationFromFields":[],"relationToFields":[],"isGenerated":false,"isUpdatedAt":false}],"primaryKey":null,"uniqueFields":[],"uniqueIndexes":[],"isGenerated":false},"login_attempts":{"dbName":null,"schema":null,"fields":[{"name":"id","dbName":"_id","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":true,"isReadOnly":false,"hasDefaultValue":false,"type":"BigInt","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"username_or_email","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"String","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"successful","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":true,"type":"Boolean","nativeType":null,"default":false,"isGenerated":false,"isUpdatedAt":false},{"name":"attempted_at","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":true,"type":"DateTime","nativeType":null,"default":{"name":"now","args":[]},"isGenerated":false,"isUpdatedAt":false},{"name":"ip_address","kind":"scalar","isList":false,"isRequired":false,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"String","nativeType":null,"isGenerated":false,"isUpdatedAt":false}],"primaryKey":null,"uniqueFields":[],"uniqueIndexes":[],"isGenerated":false},"part_stock":{"dbName":null,"schema":null,"fields":[{"name":"id","dbName":"_id","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":true,"isReadOnly":false,"hasDefaultValue":false,"type":"BigInt","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"part_id","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":true,"hasDefaultValue":false,"type":"BigInt","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"condition_type","kind":"enum","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"part_stock_condition_type","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"quantity","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":true,"type":"Int","nativeType":null,"default":0,"isGenerated":false,"isUpdatedAt":false},{"name":"rack_number","kind":"scalar","isList":false,"isRequired":false,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"String","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"parts","kind":"object","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"parts","nativeType":null,"relationName":"part_stockToparts","relationFromFields":["part_id"],"relationToFields":["id"],"relationOnUpdate":"Restrict","isGenerated":false,"isUpdatedAt":false}],"primaryKey":null,"uniqueFields":[["part_id","condition_type"]],"uniqueIndexes":[{"name":null,"fields":["part_id","condition_type"]}],"isGenerated":false},"parts":{"dbName":null,"schema":null,"fields":[{"name":"id","dbName":"_id","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":true,"isReadOnly":false,"hasDefaultValue":false,"type":"BigInt","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"part_code","kind":"scalar","isList":false,"isRequired":true,"isUnique":true,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"String","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"part_name","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"String","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"category","kind":"scalar","isList":false,"isRequired":false,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"String","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"brand","kind":"scalar","isList":false,"isRequired":false,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"String","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"description","kind":"scalar","isList":false,"isRequired":false,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"String","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"vehicle_compatibility","kind":"scalar","isList":false,"isRequired":false,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"String","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"compatible_models","kind":"scalar","isList":false,"isRequired":false,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"String","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"purchase_price","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":true,"type":"Float","nativeType":null,"default":0,"isGenerated":false,"isUpdatedAt":false},{"name":"selling_price","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":true,"type":"Float","nativeType":null,"default":0,"isGenerated":false,"isUpdatedAt":false},{"name":"minimum_stock","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":true,"type":"Int","nativeType":null,"default":0,"isGenerated":false,"isUpdatedAt":false},{"name":"supplier_id","kind":"scalar","isList":false,"isRequired":false,"isUnique":false,"isId":false,"isReadOnly":true,"hasDefaultValue":false,"type":"BigInt","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"is_active","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":true,"type":"Boolean","nativeType":null,"default":true,"isGenerated":false,"isUpdatedAt":false},{"name":"created_at","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":true,"type":"DateTime","nativeType":null,"default":{"name":"now","args":[]},"isGenerated":false,"isUpdatedAt":false},{"name":"updated_at","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":true,"type":"DateTime","nativeType":null,"default":{"name":"now","args":[]},"isGenerated":false,"isUpdatedAt":false},{"name":"supplier","kind":"object","isList":false,"isRequired":false,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"suppliers","nativeType":null,"relationName":"partsTosuppliers","relationFromFields":["supplier_id"],"relationToFields":["id"],"relationOnDelete":"SetNull","relationOnUpdate":"Restrict","isGenerated":false,"isUpdatedAt":false},{"name":"invoice_items","kind":"object","isList":true,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"invoice_items","nativeType":null,"relationName":"invoice_itemsToparts","relationFromFields":[],"relationToFields":[],"isGenerated":false,"isUpdatedAt":false},{"name":"part_stock","kind":"object","isList":true,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"part_stock","nativeType":null,"relationName":"part_stockToparts","relationFromFields":[],"relationToFields":[],"isGenerated":false,"isUpdatedAt":false},{"name":"purchase_items","kind":"object","isList":true,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"purchase_items","nativeType":null,"relationName":"partsTopurchase_items","relationFromFields":[],"relationToFields":[],"isGenerated":false,"isUpdatedAt":false},{"name":"repair_job_parts","kind":"object","isList":true,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"repair_job_parts","nativeType":null,"relationName":"partsTorepair_job_parts","relationFromFields":[],"relationToFields":[],"isGenerated":false,"isUpdatedAt":false},{"name":"sale_items","kind":"object","isList":true,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"sale_items","nativeType":null,"relationName":"partsTosale_items","relationFromFields":[],"relationToFields":[],"isGenerated":false,"isUpdatedAt":false},{"name":"stock_adjustment_items","kind":"object","isList":true,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"stock_adjustment_items","nativeType":null,"relationName":"partsTostock_adjustment_items","relationFromFields":[],"relationToFields":[],"isGenerated":false,"isUpdatedAt":false},{"name":"stock_movements","kind":"object","isList":true,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"stock_movements","nativeType":null,"relationName":"partsTostock_movements","relationFromFields":[],"relationToFields":[],"isGenerated":false,"isUpdatedAt":false}],"primaryKey":null,"uniqueFields":[],"uniqueIndexes":[],"isGenerated":false},"password_reset_tokens":{"dbName":null,"schema":null,"fields":[{"name":"id","dbName":"_id","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":true,"isReadOnly":false,"hasDefaultValue":false,"type":"BigInt","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"user_id","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":true,"hasDefaultValue":false,"type":"BigInt","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"token_hash","kind":"scalar","isList":false,"isRequired":true,"isUnique":true,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"String","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"expires_at","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"DateTime","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"used_at","kind":"scalar","isList":false,"isRequired":false,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"DateTime","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"created_at","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":true,"type":"DateTime","nativeType":null,"default":{"name":"now","args":[]},"isGenerated":false,"isUpdatedAt":false},{"name":"users","kind":"object","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"users","nativeType":null,"relationName":"password_reset_tokensTousers","relationFromFields":["user_id"],"relationToFields":["id"],"relationOnUpdate":"Restrict","isGenerated":false,"isUpdatedAt":false}],"primaryKey":null,"uniqueFields":[],"uniqueIndexes":[],"isGenerated":false},"payment_allocations":{"dbName":null,"schema":null,"fields":[{"name":"id","dbName":"_id","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":true,"isReadOnly":false,"hasDefaultValue":false,"type":"BigInt","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"payment_id","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":true,"hasDefaultValue":false,"type":"BigInt","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"invoice_id","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":true,"hasDefaultValue":false,"type":"BigInt","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"allocated_amount","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"Float","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"created_at","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":true,"type":"DateTime","nativeType":null,"default":{"name":"now","args":[]},"isGenerated":false,"isUpdatedAt":false},{"name":"payments","kind":"object","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"payments","nativeType":null,"relationName":"payment_allocationsTopayments","relationFromFields":["payment_id"],"relationToFields":["id"],"relationOnUpdate":"Restrict","isGenerated":false,"isUpdatedAt":false},{"name":"invoices","kind":"object","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"invoices","nativeType":null,"relationName":"invoicesTopayment_allocations","relationFromFields":["invoice_id"],"relationToFields":["id"],"relationOnUpdate":"Restrict","isGenerated":false,"isUpdatedAt":false}],"primaryKey":null,"uniqueFields":[],"uniqueIndexes":[],"isGenerated":false},"payments":{"dbName":null,"schema":null,"fields":[{"name":"id","dbName":"_id","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":true,"isReadOnly":false,"hasDefaultValue":false,"type":"BigInt","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"payment_code","kind":"scalar","isList":false,"isRequired":true,"isUnique":true,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"String","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"customer_id","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":true,"hasDefaultValue":false,"type":"BigInt","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"payment_date","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"DateTime","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"amount","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"Float","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"payment_method","kind":"enum","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":true,"type":"payments_payment_method","nativeType":null,"default":"CASH","isGenerated":false,"isUpdatedAt":false},{"name":"payment_status","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":true,"type":"String","nativeType":null,"default":"COMPLETED","isGenerated":false,"isUpdatedAt":false},{"name":"reference_number","kind":"scalar","isList":false,"isRequired":false,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"String","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"notes","kind":"scalar","isList":false,"isRequired":false,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"String","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"received_by","kind":"scalar","isList":false,"isRequired":false,"isUnique":false,"isId":false,"isReadOnly":true,"hasDefaultValue":false,"type":"BigInt","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"created_at","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":true,"type":"DateTime","nativeType":null,"default":{"name":"now","args":[]},"isGenerated":false,"isUpdatedAt":false},{"name":"payment_allocations","kind":"object","isList":true,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"payment_allocations","nativeType":null,"relationName":"payment_allocationsTopayments","relationFromFields":[],"relationToFields":[],"isGenerated":false,"isUpdatedAt":false},{"name":"customers","kind":"object","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"customers","nativeType":null,"relationName":"customersTopayments","relationFromFields":["customer_id"],"relationToFields":["id"],"relationOnUpdate":"Restrict","isGenerated":false,"isUpdatedAt":false},{"name":"users","kind":"object","isList":false,"isRequired":false,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"users","nativeType":null,"relationName":"paymentsTousers","relationFromFields":["received_by"],"relationToFields":["id"],"relationOnDelete":"Restrict","relationOnUpdate":"Restrict","isGenerated":false,"isUpdatedAt":false}],"primaryKey":null,"uniqueFields":[],"uniqueIndexes":[],"isGenerated":false},"purchase_items":{"dbName":null,"schema":null,"fields":[{"name":"id","dbName":"_id","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":true,"isReadOnly":false,"hasDefaultValue":false,"type":"BigInt","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"purchase_id","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":true,"hasDefaultValue":false,"type":"BigInt","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"part_id","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":true,"hasDefaultValue":false,"type":"BigInt","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"condition_type","kind":"enum","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"purchase_items_condition_type","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"quantity","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"Int","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"unit_cost","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"Float","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"selling_price","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":true,"type":"Float","nativeType":null,"default":0,"isGenerated":false,"isUpdatedAt":false},{"name":"subtotal","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"Float","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"created_at","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":true,"type":"DateTime","nativeType":null,"default":{"name":"now","args":[]},"isGenerated":false,"isUpdatedAt":false},{"name":"purchases","kind":"object","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"purchases","nativeType":null,"relationName":"purchase_itemsTopurchases","relationFromFields":["purchase_id"],"relationToFields":["id"],"relationOnUpdate":"Restrict","isGenerated":false,"isUpdatedAt":false},{"name":"parts","kind":"object","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"parts","nativeType":null,"relationName":"partsTopurchase_items","relationFromFields":["part_id"],"relationToFields":["id"],"relationOnUpdate":"Restrict","isGenerated":false,"isUpdatedAt":false}],"primaryKey":null,"uniqueFields":[],"uniqueIndexes":[],"isGenerated":false},"purchase_payments":{"dbName":null,"schema":null,"fields":[{"name":"id","dbName":"_id","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":true,"isReadOnly":false,"hasDefaultValue":false,"type":"BigInt","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"payment_code","kind":"scalar","isList":false,"isRequired":true,"isUnique":true,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"String","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"purchase_id","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":true,"hasDefaultValue":false,"type":"BigInt","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"amount","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"Float","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"payment_method","kind":"enum","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":true,"type":"purchase_payments_payment_method","nativeType":null,"default":"CASH","isGenerated":false,"isUpdatedAt":false},{"name":"payment_date","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"DateTime","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"reference_number","kind":"scalar","isList":false,"isRequired":false,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"String","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"notes","kind":"scalar","isList":false,"isRequired":false,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"String","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"received_by","kind":"scalar","isList":false,"isRequired":false,"isUnique":false,"isId":false,"isReadOnly":true,"hasDefaultValue":false,"type":"BigInt","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"created_at","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":true,"type":"DateTime","nativeType":null,"default":{"name":"now","args":[]},"isGenerated":false,"isUpdatedAt":false},{"name":"purchases","kind":"object","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"purchases","nativeType":null,"relationName":"purchase_paymentsTopurchases","relationFromFields":["purchase_id"],"relationToFields":["id"],"relationOnUpdate":"Restrict","isGenerated":false,"isUpdatedAt":false},{"name":"users","kind":"object","isList":false,"isRequired":false,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"users","nativeType":null,"relationName":"purchase_paymentsTousers","relationFromFields":["received_by"],"relationToFields":["id"],"relationOnDelete":"Restrict","relationOnUpdate":"Restrict","isGenerated":false,"isUpdatedAt":false}],"primaryKey":null,"uniqueFields":[],"uniqueIndexes":[],"isGenerated":false},"purchases":{"dbName":null,"schema":null,"fields":[{"name":"id","dbName":"_id","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":true,"isReadOnly":false,"hasDefaultValue":false,"type":"BigInt","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"purchase_code","kind":"scalar","isList":false,"isRequired":true,"isUnique":true,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"String","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"purchase_type","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":true,"type":"String","nativeType":null,"default":"SUPPLIER","isGenerated":false,"isUpdatedAt":false},{"name":"supplier_id","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":true,"hasDefaultValue":false,"type":"BigInt","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"invoice_number","kind":"scalar","isList":false,"isRequired":false,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"String","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"purchase_date","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"DateTime","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"due_date","kind":"scalar","isList":false,"isRequired":false,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"DateTime","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"subtotal","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":true,"type":"Float","nativeType":null,"default":0,"isGenerated":false,"isUpdatedAt":false},{"name":"discount","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":true,"type":"Float","nativeType":null,"default":0,"isGenerated":false,"isUpdatedAt":false},{"name":"additional_charges","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":true,"type":"Float","nativeType":null,"default":0,"isGenerated":false,"isUpdatedAt":false},{"name":"total_amount","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":true,"type":"Float","nativeType":null,"default":0,"isGenerated":false,"isUpdatedAt":false},{"name":"paid_amount","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":true,"type":"Float","nativeType":null,"default":0,"isGenerated":false,"isUpdatedAt":false},{"name":"balance_amount","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":true,"type":"Float","nativeType":null,"default":0,"isGenerated":false,"isUpdatedAt":false},{"name":"payment_status","kind":"enum","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":true,"type":"purchases_payment_status","nativeType":null,"default":"UNPAID","isGenerated":false,"isUpdatedAt":false},{"name":"purchase_status","kind":"enum","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":true,"type":"purchases_purchase_status","nativeType":null,"default":"RECEIVED","isGenerated":false,"isUpdatedAt":false},{"name":"notes","kind":"scalar","isList":false,"isRequired":false,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"String","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"created_by","kind":"scalar","isList":false,"isRequired":false,"isUnique":false,"isId":false,"isReadOnly":true,"hasDefaultValue":false,"type":"BigInt","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"created_at","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":true,"type":"DateTime","nativeType":null,"default":{"name":"now","args":[]},"isGenerated":false,"isUpdatedAt":false},{"name":"updated_at","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":true,"type":"DateTime","nativeType":null,"default":{"name":"now","args":[]},"isGenerated":false,"isUpdatedAt":false},{"name":"purchase_items","kind":"object","isList":true,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"purchase_items","nativeType":null,"relationName":"purchase_itemsTopurchases","relationFromFields":[],"relationToFields":[],"isGenerated":false,"isUpdatedAt":false},{"name":"purchase_payments","kind":"object","isList":true,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"purchase_payments","nativeType":null,"relationName":"purchase_paymentsTopurchases","relationFromFields":[],"relationToFields":[],"isGenerated":false,"isUpdatedAt":false},{"name":"suppliers","kind":"object","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"suppliers","nativeType":null,"relationName":"purchasesTosuppliers","relationFromFields":["supplier_id"],"relationToFields":["id"],"relationOnUpdate":"Restrict","isGenerated":false,"isUpdatedAt":false},{"name":"users","kind":"object","isList":false,"isRequired":false,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"users","nativeType":null,"relationName":"purchasesTousers","relationFromFields":["created_by"],"relationToFields":["id"],"relationOnDelete":"Restrict","relationOnUpdate":"Restrict","isGenerated":false,"isUpdatedAt":false}],"primaryKey":null,"uniqueFields":[],"uniqueIndexes":[],"isGenerated":false},"repair_job_labour":{"dbName":null,"schema":null,"fields":[{"name":"id","dbName":"_id","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":true,"isReadOnly":false,"hasDefaultValue":false,"type":"BigInt","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"repair_job_id","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":true,"hasDefaultValue":false,"type":"BigInt","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"description","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"String","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"quantity","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":true,"type":"Float","nativeType":null,"default":1,"isGenerated":false,"isUpdatedAt":false},{"name":"unit_price","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"Float","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"subtotal","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"Float","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"created_at","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":true,"type":"DateTime","nativeType":null,"default":{"name":"now","args":[]},"isGenerated":false,"isUpdatedAt":false},{"name":"repair_jobs","kind":"object","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"repair_jobs","nativeType":null,"relationName":"repair_job_labourTorepair_jobs","relationFromFields":["repair_job_id"],"relationToFields":["id"],"relationOnUpdate":"Restrict","isGenerated":false,"isUpdatedAt":false}],"primaryKey":null,"uniqueFields":[],"uniqueIndexes":[],"isGenerated":false},"repair_job_parts":{"dbName":null,"schema":null,"fields":[{"name":"id","dbName":"_id","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":true,"isReadOnly":false,"hasDefaultValue":false,"type":"BigInt","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"repair_job_id","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":true,"hasDefaultValue":false,"type":"BigInt","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"part_id","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":true,"hasDefaultValue":false,"type":"BigInt","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"condition_type","kind":"enum","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"repair_job_parts_condition_type","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"quantity","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"Int","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"unit_price","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"Float","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"subtotal","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"Float","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"stock_status","kind":"enum","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":true,"type":"repair_job_parts_stock_status","nativeType":null,"default":"REQUESTED","isGenerated":false,"isUpdatedAt":false},{"name":"created_at","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":true,"type":"DateTime","nativeType":null,"default":{"name":"now","args":[]},"isGenerated":false,"isUpdatedAt":false},{"name":"repair_jobs","kind":"object","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"repair_jobs","nativeType":null,"relationName":"repair_job_partsTorepair_jobs","relationFromFields":["repair_job_id"],"relationToFields":["id"],"relationOnUpdate":"Restrict","isGenerated":false,"isUpdatedAt":false},{"name":"parts","kind":"object","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"parts","nativeType":null,"relationName":"partsTorepair_job_parts","relationFromFields":["part_id"],"relationToFields":["id"],"relationOnUpdate":"Restrict","isGenerated":false,"isUpdatedAt":false}],"primaryKey":null,"uniqueFields":[],"uniqueIndexes":[],"isGenerated":false},"repair_job_status_history":{"dbName":null,"schema":null,"fields":[{"name":"id","dbName":"_id","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":true,"isReadOnly":false,"hasDefaultValue":false,"type":"BigInt","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"repair_job_id","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":true,"hasDefaultValue":false,"type":"BigInt","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"old_status","kind":"scalar","isList":false,"isRequired":false,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"String","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"new_status","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"String","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"notes","kind":"scalar","isList":false,"isRequired":false,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"String","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"changed_by","kind":"scalar","isList":false,"isRequired":false,"isUnique":false,"isId":false,"isReadOnly":true,"hasDefaultValue":false,"type":"BigInt","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"changed_at","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":true,"type":"DateTime","nativeType":null,"default":{"name":"now","args":[]},"isGenerated":false,"isUpdatedAt":false},{"name":"repair_jobs","kind":"object","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"repair_jobs","nativeType":null,"relationName":"repair_job_status_historyTorepair_jobs","relationFromFields":["repair_job_id"],"relationToFields":["id"],"relationOnUpdate":"Restrict","isGenerated":false,"isUpdatedAt":false},{"name":"users","kind":"object","isList":false,"isRequired":false,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"users","nativeType":null,"relationName":"repair_job_status_historyTousers","relationFromFields":["changed_by"],"relationToFields":["id"],"relationOnDelete":"Restrict","relationOnUpdate":"Restrict","isGenerated":false,"isUpdatedAt":false}],"primaryKey":null,"uniqueFields":[],"uniqueIndexes":[],"isGenerated":false},"repair_jobs":{"dbName":null,"schema":null,"fields":[{"name":"id","dbName":"_id","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":true,"isReadOnly":false,"hasDefaultValue":false,"type":"BigInt","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"job_code","kind":"scalar","isList":false,"isRequired":true,"isUnique":true,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"String","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"vehicle_number","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"String","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"job_status","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":true,"type":"String","nativeType":null,"default":"RECEIVED","isGenerated":false,"isUpdatedAt":false},{"name":"description","kind":"scalar","isList":false,"isRequired":false,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"String","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"customer_id","kind":"scalar","isList":false,"isRequired":false,"isUnique":false,"isId":false,"isReadOnly":true,"hasDefaultValue":false,"type":"BigInt","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"vehicle_id","kind":"scalar","isList":false,"isRequired":false,"isUnique":false,"isId":false,"isReadOnly":true,"hasDefaultValue":false,"type":"BigInt","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"mechanic_id","kind":"scalar","isList":false,"isRequired":false,"isUnique":false,"isId":false,"isReadOnly":true,"hasDefaultValue":false,"type":"BigInt","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"priority","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":true,"type":"String","nativeType":null,"default":"MEDIUM","isGenerated":false,"isUpdatedAt":false},{"name":"complaint","kind":"scalar","isList":false,"isRequired":false,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"String","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"inspection_notes","kind":"scalar","isList":false,"isRequired":false,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"String","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"additional_notes","kind":"scalar","isList":false,"isRequired":false,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"String","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"estimated_completion","kind":"scalar","isList":false,"isRequired":false,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"DateTime","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"estimated_cost","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":true,"type":"Float","nativeType":null,"default":0,"isGenerated":false,"isUpdatedAt":false},{"name":"created_at","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":true,"type":"DateTime","nativeType":null,"default":{"name":"now","args":[]},"isGenerated":false,"isUpdatedAt":false},{"name":"updated_at","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":true,"type":"DateTime","nativeType":null,"default":{"name":"now","args":[]},"isGenerated":false,"isUpdatedAt":false},{"name":"customers","kind":"object","isList":false,"isRequired":false,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"customers","nativeType":null,"relationName":"customersTorepair_jobs","relationFromFields":["customer_id"],"relationToFields":["id"],"relationOnDelete":"SetNull","relationOnUpdate":"Restrict","isGenerated":false,"isUpdatedAt":false},{"name":"vehicles","kind":"object","isList":false,"isRequired":false,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"vehicles","nativeType":null,"relationName":"repair_jobsTovehicles","relationFromFields":["vehicle_id"],"relationToFields":["id"],"relationOnDelete":"SetNull","relationOnUpdate":"Restrict","isGenerated":false,"isUpdatedAt":false},{"name":"mechanic","kind":"object","isList":false,"isRequired":false,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"employees","nativeType":null,"relationName":"repair_job_mechanic","relationFromFields":["mechanic_id"],"relationToFields":["id"],"relationOnDelete":"SetNull","relationOnUpdate":"Restrict","isGenerated":false,"isUpdatedAt":false},{"name":"invoices","kind":"object","isList":true,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"invoices","nativeType":null,"relationName":"invoicesTorepair_jobs","relationFromFields":[],"relationToFields":[],"isGenerated":false,"isUpdatedAt":false},{"name":"repair_job_labour","kind":"object","isList":true,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"repair_job_labour","nativeType":null,"relationName":"repair_job_labourTorepair_jobs","relationFromFields":[],"relationToFields":[],"isGenerated":false,"isUpdatedAt":false},{"name":"repair_job_parts","kind":"object","isList":true,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"repair_job_parts","nativeType":null,"relationName":"repair_job_partsTorepair_jobs","relationFromFields":[],"relationToFields":[],"isGenerated":false,"isUpdatedAt":false},{"name":"repair_job_status_history","kind":"object","isList":true,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"repair_job_status_history","nativeType":null,"relationName":"repair_job_status_historyTorepair_jobs","relationFromFields":[],"relationToFields":[],"isGenerated":false,"isUpdatedAt":false},{"name":"repair_job_mechanics","kind":"object","isList":true,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"repair_job_mechanics","nativeType":null,"relationName":"repair_job_mechanicsTorepair_jobs","relationFromFields":[],"relationToFields":[],"isGenerated":false,"isUpdatedAt":false}],"primaryKey":null,"uniqueFields":[],"uniqueIndexes":[],"isGenerated":false},"repair_job_mechanics":{"dbName":null,"schema":null,"fields":[{"name":"id","dbName":"_id","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":true,"isReadOnly":false,"hasDefaultValue":false,"type":"BigInt","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"repair_job_id","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":true,"hasDefaultValue":false,"type":"BigInt","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"employee_id","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":true,"hasDefaultValue":false,"type":"BigInt","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"assigned_at","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":true,"type":"DateTime","nativeType":null,"default":{"name":"now","args":[]},"isGenerated":false,"isUpdatedAt":false},{"name":"repair_jobs","kind":"object","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"repair_jobs","nativeType":null,"relationName":"repair_job_mechanicsTorepair_jobs","relationFromFields":["repair_job_id"],"relationToFields":["id"],"relationOnDelete":"Cascade","relationOnUpdate":"Restrict","isGenerated":false,"isUpdatedAt":false},{"name":"employees","kind":"object","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"employees","nativeType":null,"relationName":"repair_job_mechanic_assignments","relationFromFields":["employee_id"],"relationToFields":["id"],"relationOnUpdate":"Restrict","isGenerated":false,"isUpdatedAt":false}],"primaryKey":null,"uniqueFields":[["repair_job_id","employee_id"]],"uniqueIndexes":[{"name":null,"fields":["repair_job_id","employee_id"]}],"isGenerated":false},"roles":{"dbName":null,"schema":null,"fields":[{"name":"id","dbName":"_id","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":true,"isReadOnly":false,"hasDefaultValue":false,"type":"BigInt","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"role_name","kind":"scalar","isList":false,"isRequired":true,"isUnique":true,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"String","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"description","kind":"scalar","isList":false,"isRequired":false,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"String","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"created_at","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":true,"type":"DateTime","nativeType":null,"default":{"name":"now","args":[]},"isGenerated":false,"isUpdatedAt":false},{"name":"user_roles","kind":"object","isList":true,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"user_roles","nativeType":null,"relationName":"rolesTouser_roles","relationFromFields":[],"relationToFields":[],"isGenerated":false,"isUpdatedAt":false},{"name":"role_permissions","kind":"object","isList":true,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"role_permissions","nativeType":null,"relationName":"role_permissionsToroles","relationFromFields":[],"relationToFields":[],"isGenerated":false,"isUpdatedAt":false}],"primaryKey":null,"uniqueFields":[],"uniqueIndexes":[],"isGenerated":false},"sale_items":{"dbName":null,"schema":null,"fields":[{"name":"id","dbName":"_id","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":true,"isReadOnly":false,"hasDefaultValue":false,"type":"BigInt","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"sale_id","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":true,"hasDefaultValue":false,"type":"BigInt","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"part_id","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":true,"hasDefaultValue":false,"type":"BigInt","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"condition_type","kind":"enum","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"sale_items_condition_type","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"quantity","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"Int","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"unit_price","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"Float","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"subtotal","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"Float","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"sales","kind":"object","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"sales","nativeType":null,"relationName":"sale_itemsTosales","relationFromFields":["sale_id"],"relationToFields":["id"],"relationOnUpdate":"Restrict","isGenerated":false,"isUpdatedAt":false},{"name":"parts","kind":"object","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"parts","nativeType":null,"relationName":"partsTosale_items","relationFromFields":["part_id"],"relationToFields":["id"],"relationOnUpdate":"Restrict","isGenerated":false,"isUpdatedAt":false}],"primaryKey":null,"uniqueFields":[],"uniqueIndexes":[],"isGenerated":false},"sales":{"dbName":null,"schema":null,"fields":[{"name":"id","dbName":"_id","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":true,"isReadOnly":false,"hasDefaultValue":false,"type":"BigInt","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"sale_code","kind":"scalar","isList":false,"isRequired":true,"isUnique":true,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"String","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"customer_id","kind":"scalar","isList":false,"isRequired":false,"isUnique":false,"isId":false,"isReadOnly":true,"hasDefaultValue":false,"type":"BigInt","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"sale_date","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"DateTime","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"subtotal","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":true,"type":"Float","nativeType":null,"default":0,"isGenerated":false,"isUpdatedAt":false},{"name":"discount","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":true,"type":"Float","nativeType":null,"default":0,"isGenerated":false,"isUpdatedAt":false},{"name":"total_amount","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":true,"type":"Float","nativeType":null,"default":0,"isGenerated":false,"isUpdatedAt":false},{"name":"paid_amount","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":true,"type":"Float","nativeType":null,"default":0,"isGenerated":false,"isUpdatedAt":false},{"name":"balance_amount","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":true,"type":"Float","nativeType":null,"default":0,"isGenerated":false,"isUpdatedAt":false},{"name":"sale_status","kind":"enum","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":true,"type":"sales_sale_status","nativeType":null,"default":"COMPLETED","isGenerated":false,"isUpdatedAt":false},{"name":"notes","kind":"scalar","isList":false,"isRequired":false,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"String","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"created_by","kind":"scalar","isList":false,"isRequired":false,"isUnique":false,"isId":false,"isReadOnly":true,"hasDefaultValue":false,"type":"BigInt","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"created_at","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":true,"type":"DateTime","nativeType":null,"default":{"name":"now","args":[]},"isGenerated":false,"isUpdatedAt":false},{"name":"invoices","kind":"object","isList":true,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"invoices","nativeType":null,"relationName":"invoicesTosales","relationFromFields":[],"relationToFields":[],"isGenerated":false,"isUpdatedAt":false},{"name":"sale_items","kind":"object","isList":true,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"sale_items","nativeType":null,"relationName":"sale_itemsTosales","relationFromFields":[],"relationToFields":[],"isGenerated":false,"isUpdatedAt":false},{"name":"customers","kind":"object","isList":false,"isRequired":false,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"customers","nativeType":null,"relationName":"customersTosales","relationFromFields":["customer_id"],"relationToFields":["id"],"relationOnDelete":"Restrict","relationOnUpdate":"Restrict","isGenerated":false,"isUpdatedAt":false},{"name":"users","kind":"object","isList":false,"isRequired":false,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"users","nativeType":null,"relationName":"salesTousers","relationFromFields":["created_by"],"relationToFields":["id"],"relationOnDelete":"Restrict","relationOnUpdate":"Restrict","isGenerated":false,"isUpdatedAt":false}],"primaryKey":null,"uniqueFields":[],"uniqueIndexes":[],"isGenerated":false},"sessions":{"dbName":null,"schema":null,"fields":[{"name":"id","dbName":"_id","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":true,"isReadOnly":false,"hasDefaultValue":false,"type":"BigInt","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"user_id","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":true,"hasDefaultValue":false,"type":"BigInt","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"session_token_hash","kind":"scalar","isList":false,"isRequired":true,"isUnique":true,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"String","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"expires_at","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"DateTime","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"created_at","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":true,"type":"DateTime","nativeType":null,"default":{"name":"now","args":[]},"isGenerated":false,"isUpdatedAt":false},{"name":"users","kind":"object","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"users","nativeType":null,"relationName":"sessionsTousers","relationFromFields":["user_id"],"relationToFields":["id"],"relationOnUpdate":"Restrict","isGenerated":false,"isUpdatedAt":false}],"primaryKey":null,"uniqueFields":[],"uniqueIndexes":[],"isGenerated":false},"stock_adjustment_items":{"dbName":null,"schema":null,"fields":[{"name":"id","dbName":"_id","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":true,"isReadOnly":false,"hasDefaultValue":false,"type":"BigInt","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"adjustment_id","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":true,"hasDefaultValue":false,"type":"BigInt","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"part_id","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":true,"hasDefaultValue":false,"type":"BigInt","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"condition_type","kind":"enum","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"stock_adjustment_items_condition_type","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"previous_quantity","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"Int","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"adjustment_type","kind":"enum","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"stock_adjustment_items_adjustment_type","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"adjustment_quantity","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"Int","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"new_quantity","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"Int","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"stock_adjustments","kind":"object","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"stock_adjustments","nativeType":null,"relationName":"stock_adjustment_itemsTostock_adjustments","relationFromFields":["adjustment_id"],"relationToFields":["id"],"relationOnUpdate":"Restrict","isGenerated":false,"isUpdatedAt":false},{"name":"parts","kind":"object","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"parts","nativeType":null,"relationName":"partsTostock_adjustment_items","relationFromFields":["part_id"],"relationToFields":["id"],"relationOnUpdate":"Restrict","isGenerated":false,"isUpdatedAt":false}],"primaryKey":null,"uniqueFields":[],"uniqueIndexes":[],"isGenerated":false},"stock_adjustments":{"dbName":null,"schema":null,"fields":[{"name":"id","dbName":"_id","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":true,"isReadOnly":false,"hasDefaultValue":false,"type":"BigInt","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"adjustment_code","kind":"scalar","isList":false,"isRequired":true,"isUnique":true,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"String","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"adjustment_date","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"DateTime","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"reason","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"String","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"notes","kind":"scalar","isList":false,"isRequired":false,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"String","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"created_by","kind":"scalar","isList":false,"isRequired":false,"isUnique":false,"isId":false,"isReadOnly":true,"hasDefaultValue":false,"type":"BigInt","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"created_at","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":true,"type":"DateTime","nativeType":null,"default":{"name":"now","args":[]},"isGenerated":false,"isUpdatedAt":false},{"name":"stock_adjustment_items","kind":"object","isList":true,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"stock_adjustment_items","nativeType":null,"relationName":"stock_adjustment_itemsTostock_adjustments","relationFromFields":[],"relationToFields":[],"isGenerated":false,"isUpdatedAt":false},{"name":"users","kind":"object","isList":false,"isRequired":false,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"users","nativeType":null,"relationName":"stock_adjustmentsTousers","relationFromFields":["created_by"],"relationToFields":["id"],"relationOnDelete":"Restrict","relationOnUpdate":"Restrict","isGenerated":false,"isUpdatedAt":false}],"primaryKey":null,"uniqueFields":[],"uniqueIndexes":[],"isGenerated":false},"stock_movements":{"dbName":null,"schema":null,"fields":[{"name":"id","dbName":"_id","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":true,"isReadOnly":false,"hasDefaultValue":false,"type":"BigInt","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"movement_code","kind":"scalar","isList":false,"isRequired":true,"isUnique":true,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"String","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"part_id","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":true,"hasDefaultValue":false,"type":"BigInt","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"condition_type","kind":"enum","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"stock_movements_condition_type","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"movement_type","kind":"enum","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"stock_movements_movement_type","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"quantity_change","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"Int","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"previous_quantity","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"Int","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"new_quantity","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"Int","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"reference_type","kind":"scalar","isList":false,"isRequired":false,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"String","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"reference_id","kind":"scalar","isList":false,"isRequired":false,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"BigInt","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"reason","kind":"scalar","isList":false,"isRequired":false,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"String","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"created_by","kind":"scalar","isList":false,"isRequired":false,"isUnique":false,"isId":false,"isReadOnly":true,"hasDefaultValue":false,"type":"BigInt","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"created_at","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":true,"type":"DateTime","nativeType":null,"default":{"name":"now","args":[]},"isGenerated":false,"isUpdatedAt":false},{"name":"parts","kind":"object","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"parts","nativeType":null,"relationName":"partsTostock_movements","relationFromFields":["part_id"],"relationToFields":["id"],"relationOnUpdate":"Restrict","isGenerated":false,"isUpdatedAt":false},{"name":"users","kind":"object","isList":false,"isRequired":false,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"users","nativeType":null,"relationName":"stock_movementsTousers","relationFromFields":["created_by"],"relationToFields":["id"],"relationOnDelete":"Restrict","relationOnUpdate":"Restrict","isGenerated":false,"isUpdatedAt":false}],"primaryKey":null,"uniqueFields":[],"uniqueIndexes":[],"isGenerated":false},"suppliers":{"dbName":null,"schema":null,"fields":[{"name":"id","dbName":"_id","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":true,"isReadOnly":false,"hasDefaultValue":false,"type":"BigInt","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"supplier_code","kind":"scalar","isList":false,"isRequired":true,"isUnique":true,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"String","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"supplier_name","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"String","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"contact_person","kind":"scalar","isList":false,"isRequired":false,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"String","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"phone","kind":"scalar","isList":false,"isRequired":false,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"String","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"email","kind":"scalar","isList":false,"isRequired":false,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"String","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"address","kind":"scalar","isList":false,"isRequired":false,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"String","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"registration_number","kind":"scalar","isList":false,"isRequired":false,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"String","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"categories","kind":"scalar","isList":false,"isRequired":false,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"String","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"payment_terms","kind":"scalar","isList":false,"isRequired":false,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"String","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"tax_number","kind":"scalar","isList":false,"isRequired":false,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"String","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"opening_balance","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":true,"type":"Float","nativeType":null,"default":0,"isGenerated":false,"isUpdatedAt":false},{"name":"notes","kind":"scalar","isList":false,"isRequired":false,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"String","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"is_active","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":true,"type":"Boolean","nativeType":null,"default":true,"isGenerated":false,"isUpdatedAt":false},{"name":"created_at","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":true,"type":"DateTime","nativeType":null,"default":{"name":"now","args":[]},"isGenerated":false,"isUpdatedAt":false},{"name":"updated_at","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":true,"type":"DateTime","nativeType":null,"default":{"name":"now","args":[]},"isGenerated":false,"isUpdatedAt":false},{"name":"purchases","kind":"object","isList":true,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"purchases","nativeType":null,"relationName":"purchasesTosuppliers","relationFromFields":[],"relationToFields":[],"isGenerated":false,"isUpdatedAt":false},{"name":"parts","kind":"object","isList":true,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"parts","nativeType":null,"relationName":"partsTosuppliers","relationFromFields":[],"relationToFields":[],"isGenerated":false,"isUpdatedAt":false}],"primaryKey":null,"uniqueFields":[],"uniqueIndexes":[],"isGenerated":false},"user_roles":{"dbName":null,"schema":null,"fields":[{"name":"id","dbName":"_id","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":true,"isReadOnly":false,"hasDefaultValue":false,"type":"BigInt","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"user_id","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":true,"hasDefaultValue":false,"type":"BigInt","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"role_id","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":true,"hasDefaultValue":false,"type":"BigInt","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"users","kind":"object","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"users","nativeType":null,"relationName":"user_rolesTousers","relationFromFields":["user_id"],"relationToFields":["id"],"relationOnUpdate":"Restrict","isGenerated":false,"isUpdatedAt":false},{"name":"roles","kind":"object","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"roles","nativeType":null,"relationName":"rolesTouser_roles","relationFromFields":["role_id"],"relationToFields":["id"],"relationOnUpdate":"Restrict","isGenerated":false,"isUpdatedAt":false}],"primaryKey":null,"uniqueFields":[["user_id","role_id"]],"uniqueIndexes":[{"name":null,"fields":["user_id","role_id"]}],"isGenerated":false},"users":{"dbName":null,"schema":null,"fields":[{"name":"id","dbName":"_id","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":true,"isReadOnly":false,"hasDefaultValue":false,"type":"BigInt","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"user_code","kind":"scalar","isList":false,"isRequired":true,"isUnique":true,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"String","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"username","kind":"scalar","isList":false,"isRequired":true,"isUnique":true,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"String","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"email","kind":"scalar","isList":false,"isRequired":false,"isUnique":true,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"String","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"password_hash","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"String","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"full_name","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"String","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"phone","kind":"scalar","isList":false,"isRequired":false,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"String","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"is_active","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":true,"type":"Boolean","nativeType":null,"default":true,"isGenerated":false,"isUpdatedAt":false},{"name":"last_login_at","kind":"scalar","isList":false,"isRequired":false,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"DateTime","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"created_at","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":true,"type":"DateTime","nativeType":null,"default":{"name":"now","args":[]},"isGenerated":false,"isUpdatedAt":false},{"name":"updated_at","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":true,"type":"DateTime","nativeType":null,"default":{"name":"now","args":[]},"isGenerated":false,"isUpdatedAt":false},{"name":"audit_logs","kind":"object","isList":true,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"audit_logs","nativeType":null,"relationName":"audit_logsTousers","relationFromFields":[],"relationToFields":[],"isGenerated":false,"isUpdatedAt":false},{"name":"expenses","kind":"object","isList":true,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"expenses","nativeType":null,"relationName":"expensesTousers","relationFromFields":[],"relationToFields":[],"isGenerated":false,"isUpdatedAt":false},{"name":"invoices","kind":"object","isList":true,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"invoices","nativeType":null,"relationName":"invoicesTousers","relationFromFields":[],"relationToFields":[],"isGenerated":false,"isUpdatedAt":false},{"name":"password_reset_tokens","kind":"object","isList":true,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"password_reset_tokens","nativeType":null,"relationName":"password_reset_tokensTousers","relationFromFields":[],"relationToFields":[],"isGenerated":false,"isUpdatedAt":false},{"name":"payments","kind":"object","isList":true,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"payments","nativeType":null,"relationName":"paymentsTousers","relationFromFields":[],"relationToFields":[],"isGenerated":false,"isUpdatedAt":false},{"name":"purchase_payments","kind":"object","isList":true,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"purchase_payments","nativeType":null,"relationName":"purchase_paymentsTousers","relationFromFields":[],"relationToFields":[],"isGenerated":false,"isUpdatedAt":false},{"name":"purchases","kind":"object","isList":true,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"purchases","nativeType":null,"relationName":"purchasesTousers","relationFromFields":[],"relationToFields":[],"isGenerated":false,"isUpdatedAt":false},{"name":"repair_job_status_history","kind":"object","isList":true,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"repair_job_status_history","nativeType":null,"relationName":"repair_job_status_historyTousers","relationFromFields":[],"relationToFields":[],"isGenerated":false,"isUpdatedAt":false},{"name":"sales","kind":"object","isList":true,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"sales","nativeType":null,"relationName":"salesTousers","relationFromFields":[],"relationToFields":[],"isGenerated":false,"isUpdatedAt":false},{"name":"sessions","kind":"object","isList":true,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"sessions","nativeType":null,"relationName":"sessionsTousers","relationFromFields":[],"relationToFields":[],"isGenerated":false,"isUpdatedAt":false},{"name":"stock_adjustments","kind":"object","isList":true,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"stock_adjustments","nativeType":null,"relationName":"stock_adjustmentsTousers","relationFromFields":[],"relationToFields":[],"isGenerated":false,"isUpdatedAt":false},{"name":"stock_movements","kind":"object","isList":true,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"stock_movements","nativeType":null,"relationName":"stock_movementsTousers","relationFromFields":[],"relationToFields":[],"isGenerated":false,"isUpdatedAt":false},{"name":"attendances","kind":"object","isList":true,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"attendances","nativeType":null,"relationName":"attendances_created_by","relationFromFields":[],"relationToFields":[],"isGenerated":false,"isUpdatedAt":false},{"name":"attendances_updated","kind":"object","isList":true,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"attendances","nativeType":null,"relationName":"attendances_updated_by","relationFromFields":[],"relationToFields":[],"isGenerated":false,"isUpdatedAt":false},{"name":"employees","kind":"object","isList":true,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"employees","nativeType":null,"relationName":"employeesTousers","relationFromFields":[],"relationToFields":[],"isGenerated":false,"isUpdatedAt":false},{"name":"user_roles","kind":"object","isList":true,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"user_roles","nativeType":null,"relationName":"user_rolesTousers","relationFromFields":[],"relationToFields":[],"isGenerated":false,"isUpdatedAt":false},{"name":"permission_overrides","kind":"object","isList":true,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"user_permission_overrides","nativeType":null,"relationName":"permission_override_user","relationFromFields":[],"relationToFields":[],"isGenerated":false,"isUpdatedAt":false},{"name":"permission_changes","kind":"object","isList":true,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"user_permission_overrides","nativeType":null,"relationName":"permission_override_changed_by","relationFromFields":[],"relationToFields":[],"isGenerated":false,"isUpdatedAt":false}],"primaryKey":null,"uniqueFields":[],"uniqueIndexes":[],"isGenerated":false},"vehicle_types":{"dbName":null,"schema":null,"fields":[{"name":"id","dbName":"_id","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":true,"isReadOnly":false,"hasDefaultValue":false,"type":"BigInt","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"type_name","kind":"scalar","isList":false,"isRequired":true,"isUnique":true,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"String","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"vehicles","kind":"object","isList":true,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"vehicles","nativeType":null,"relationName":"vehicle_typesTovehicles","relationFromFields":[],"relationToFields":[],"isGenerated":false,"isUpdatedAt":false}],"primaryKey":null,"uniqueFields":[],"uniqueIndexes":[],"isGenerated":false},"vehicles":{"dbName":null,"schema":null,"fields":[{"name":"id","dbName":"_id","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":true,"isReadOnly":false,"hasDefaultValue":false,"type":"BigInt","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"vehicle_code","kind":"scalar","isList":false,"isRequired":true,"isUnique":true,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"String","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"customer_id","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":true,"hasDefaultValue":false,"type":"BigInt","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"vehicle_type_id","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":true,"hasDefaultValue":false,"type":"BigInt","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"registration_number","kind":"scalar","isList":false,"isRequired":true,"isUnique":true,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"String","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"make","kind":"scalar","isList":false,"isRequired":false,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"String","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"model","kind":"scalar","isList":false,"isRequired":false,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"String","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"year","kind":"scalar","isList":false,"isRequired":false,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"Int","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"colour","kind":"scalar","isList":false,"isRequired":false,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"String","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"fuel_type","kind":"scalar","isList":false,"isRequired":false,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"String","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"mileage","kind":"scalar","isList":false,"isRequired":false,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"Int","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"chassis_number","kind":"scalar","isList":false,"isRequired":false,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"String","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"engine_number","kind":"scalar","isList":false,"isRequired":false,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"String","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"notes","kind":"scalar","isList":false,"isRequired":false,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"String","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"created_at","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":true,"type":"DateTime","nativeType":null,"default":{"name":"now","args":[]},"isGenerated":false,"isUpdatedAt":false},{"name":"updated_at","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":true,"type":"DateTime","nativeType":null,"default":{"name":"now","args":[]},"isGenerated":false,"isUpdatedAt":false},{"name":"customers","kind":"object","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"customers","nativeType":null,"relationName":"customersTovehicles","relationFromFields":["customer_id"],"relationToFields":["id"],"relationOnUpdate":"Restrict","isGenerated":false,"isUpdatedAt":false},{"name":"vehicle_types","kind":"object","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"vehicle_types","nativeType":null,"relationName":"vehicle_typesTovehicles","relationFromFields":["vehicle_type_id"],"relationToFields":["id"],"relationOnUpdate":"Restrict","isGenerated":false,"isUpdatedAt":false},{"name":"repair_jobs","kind":"object","isList":true,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"repair_jobs","nativeType":null,"relationName":"repair_jobsTovehicles","relationFromFields":[],"relationToFields":[],"isGenerated":false,"isUpdatedAt":false}],"primaryKey":null,"uniqueFields":[],"uniqueIndexes":[],"isGenerated":false},"permissions":{"dbName":null,"schema":null,"fields":[{"name":"id","dbName":"_id","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":true,"isReadOnly":false,"hasDefaultValue":false,"type":"BigInt","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"permission_key","kind":"scalar","isList":false,"isRequired":true,"isUnique":true,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"String","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"permission_name","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"String","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"module_name","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"String","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"description","kind":"scalar","isList":false,"isRequired":false,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"String","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"created_at","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":true,"type":"DateTime","nativeType":null,"default":{"name":"now","args":[]},"isGenerated":false,"isUpdatedAt":false},{"name":"role_permissions","kind":"object","isList":true,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"role_permissions","nativeType":null,"relationName":"permissionsTorole_permissions","relationFromFields":[],"relationToFields":[],"isGenerated":false,"isUpdatedAt":false},{"name":"user_permission_overrides","kind":"object","isList":true,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"user_permission_overrides","nativeType":null,"relationName":"permissionsTouser_permission_overrides","relationFromFields":[],"relationToFields":[],"isGenerated":false,"isUpdatedAt":false}],"primaryKey":null,"uniqueFields":[],"uniqueIndexes":[],"isGenerated":false},"role_permissions":{"dbName":null,"schema":null,"fields":[{"name":"id","dbName":"_id","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":true,"isReadOnly":false,"hasDefaultValue":false,"type":"BigInt","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"role_id","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":true,"hasDefaultValue":false,"type":"BigInt","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"permission_id","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":true,"hasDefaultValue":false,"type":"BigInt","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"roles","kind":"object","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"roles","nativeType":null,"relationName":"role_permissionsToroles","relationFromFields":["role_id"],"relationToFields":["id"],"relationOnDelete":"Cascade","isGenerated":false,"isUpdatedAt":false},{"name":"permissions","kind":"object","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"permissions","nativeType":null,"relationName":"permissionsTorole_permissions","relationFromFields":["permission_id"],"relationToFields":["id"],"relationOnDelete":"Cascade","isGenerated":false,"isUpdatedAt":false}],"primaryKey":null,"uniqueFields":[["role_id","permission_id"]],"uniqueIndexes":[{"name":null,"fields":["role_id","permission_id"]}],"isGenerated":false},"user_permission_overrides":{"dbName":null,"schema":null,"fields":[{"name":"id","dbName":"_id","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":true,"isReadOnly":false,"hasDefaultValue":false,"type":"BigInt","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"user_id","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":true,"hasDefaultValue":false,"type":"BigInt","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"permission_id","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":true,"hasDefaultValue":false,"type":"BigInt","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"effect","kind":"enum","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"permission_override_effect","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"changed_by","kind":"scalar","isList":false,"isRequired":false,"isUnique":false,"isId":false,"isReadOnly":true,"hasDefaultValue":false,"type":"BigInt","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"created_at","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":true,"type":"DateTime","nativeType":null,"default":{"name":"now","args":[]},"isGenerated":false,"isUpdatedAt":false},{"name":"updated_at","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":true,"type":"DateTime","nativeType":null,"default":{"name":"now","args":[]},"isGenerated":false,"isUpdatedAt":true},{"name":"users","kind":"object","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"users","nativeType":null,"relationName":"permission_override_user","relationFromFields":["user_id"],"relationToFields":["id"],"relationOnDelete":"Cascade","isGenerated":false,"isUpdatedAt":false},{"name":"permissions","kind":"object","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"permissions","nativeType":null,"relationName":"permissionsTouser_permission_overrides","relationFromFields":["permission_id"],"relationToFields":["id"],"relationOnDelete":"Cascade","isGenerated":false,"isUpdatedAt":false},{"name":"changer","kind":"object","isList":false,"isRequired":false,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":false,"type":"users","nativeType":null,"relationName":"permission_override_changed_by","relationFromFields":["changed_by"],"relationToFields":["id"],"relationOnDelete":"SetNull","isGenerated":false,"isUpdatedAt":false}],"primaryKey":null,"uniqueFields":[["user_id","permission_id"]],"uniqueIndexes":[{"name":null,"fields":["user_id","permission_id"]}],"isGenerated":false},"id_sequences":{"dbName":null,"schema":null,"fields":[{"name":"name","dbName":"_id","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":true,"isReadOnly":false,"hasDefaultValue":false,"type":"String","nativeType":null,"isGenerated":false,"isUpdatedAt":false},{"name":"next_value","kind":"scalar","isList":false,"isRequired":true,"isUnique":false,"isId":false,"isReadOnly":false,"hasDefaultValue":true,"type":"BigInt","nativeType":null,"default":"1","isGenerated":false,"isUpdatedAt":false}],"primaryKey":null,"uniqueFields":[],"uniqueIndexes":[],"isGenerated":false}},"enums":{"part_stock_condition_type":{"values":[{"name":"BRAND_NEW","dbName":null},{"name":"RECONDITIONED","dbName":null}],"dbName":null},"purchase_items_condition_type":{"values":[{"name":"BRAND_NEW","dbName":null},{"name":"RECONDITIONED","dbName":null}],"dbName":null},"repair_job_parts_condition_type":{"values":[{"name":"BRAND_NEW","dbName":null},{"name":"RECONDITIONED","dbName":null}],"dbName":null},"sale_items_condition_type":{"values":[{"name":"BRAND_NEW","dbName":null},{"name":"RECONDITIONED","dbName":null}],"dbName":null},"stock_adjustment_items_condition_type":{"values":[{"name":"BRAND_NEW","dbName":null},{"name":"RECONDITIONED","dbName":null}],"dbName":null},"stock_movements_condition_type":{"values":[{"name":"BRAND_NEW","dbName":null},{"name":"RECONDITIONED","dbName":null}],"dbName":null},"invoice_items_item_type":{"values":[{"name":"PART","dbName":null},{"name":"LABOUR","dbName":null},{"name":"SERVICE","dbName":null},{"name":"OTHER","dbName":null}],"dbName":null},"purchase_payments_payment_method":{"values":[{"name":"CASH","dbName":null},{"name":"CARD","dbName":null},{"name":"BANK_TRANSFER","dbName":null},{"name":"CHEQUE","dbName":null},{"name":"OTHER","dbName":null}],"dbName":null},"stock_movements_movement_type":{"values":[{"name":"PURCHASE","dbName":null},{"name":"SALE","dbName":null},{"name":"REPAIR_ISSUE","dbName":null},{"name":"REPAIR_RETURN","dbName":null},{"name":"ADJUSTMENT_IN","dbName":null},{"name":"ADJUSTMENT_OUT","dbName":null},{"name":"PURCHASE_RETURN","dbName":null},{"name":"SALE_RETURN","dbName":null}],"dbName":null},"payments_payment_method":{"values":[{"name":"CASH","dbName":null},{"name":"CARD","dbName":null},{"name":"BANK_TRANSFER","dbName":null},{"name":"CHEQUE","dbName":null},{"name":"OTHER","dbName":null}],"dbName":null},"stock_adjustment_items_adjustment_type":{"values":[{"name":"INCREASE","dbName":null},{"name":"DECREASE","dbName":null}],"dbName":null},"expenses_payment_method":{"values":[{"name":"CASH","dbName":null},{"name":"CARD","dbName":null},{"name":"BANK_TRANSFER","dbName":null},{"name":"CHEQUE","dbName":null},{"name":"OTHER","dbName":null}],"dbName":null},"repair_job_parts_stock_status":{"values":[{"name":"REQUESTED","dbName":null},{"name":"ISSUED","dbName":null},{"name":"RETURNED","dbName":null}],"dbName":null},"sales_sale_status":{"values":[{"name":"COMPLETED","dbName":null},{"name":"CANCELLED","dbName":null}],"dbName":null},"purchases_payment_status":{"values":[{"name":"UNPAID","dbName":null},{"name":"PARTIAL","dbName":null},{"name":"PAID","dbName":null}],"dbName":null},"invoices_invoice_status":{"values":[{"name":"UNPAID","dbName":null},{"name":"PARTIAL","dbName":null},{"name":"PAID","dbName":null},{"name":"CANCELLED","dbName":null}],"dbName":null},"purchases_purchase_status":{"values":[{"name":"DRAFT","dbName":null},{"name":"RECEIVED","dbName":null},{"name":"CANCELLED","dbName":null}],"dbName":null},"permission_override_effect":{"values":[{"name":"ALLOW","dbName":null},{"name":"DENY","dbName":null}],"dbName":null}},"types":{}}');
config.engineWasm = void 0;
config.compilerWasm = void 0;
function getPrismaClientClass(dirname2) {
  config.dirname = dirname2;
  return runtime.getPrismaClient(config);
}

// generated/prisma/internal/prismaNamespace.ts
import * as runtime2 from "@prisma/client/runtime/library";
var getExtensionContext = runtime2.Extensions.getExtensionContext;
var NullTypes = {
  DbNull: runtime2.objectEnumValues.classes.DbNull,
  JsonNull: runtime2.objectEnumValues.classes.JsonNull,
  AnyNull: runtime2.objectEnumValues.classes.AnyNull
};
var DbNull = runtime2.objectEnumValues.instances.DbNull;
var JsonNull = runtime2.objectEnumValues.instances.JsonNull;
var AnyNull = runtime2.objectEnumValues.instances.AnyNull;
var defineExtension = runtime2.Extensions.defineExtension;

// generated/prisma/client.ts
globalThis["__dirname"] = path.dirname(fileURLToPath(import.meta.url));
var PrismaClient = getPrismaClientClass(__dirname);
path.join(__dirname, "query_engine-windows.dll.node");
path.join(process2.cwd(), "generated/prisma/query_engine-windows.dll.node");

// backend/src/config/prisma.ts
if (process.env.VERCEL === "1" && !process.env.PRISMA_QUERY_ENGINE_LIBRARY) {
  try {
    const engineDir = path2.join(process.cwd(), "generated/prisma");
    const engine = fs.readdirSync(engineDir).find((name) => name.includes("query_engine") && name.endsWith(".node"));
    if (engine) process.env.PRISMA_QUERY_ENGINE_LIBRARY = path2.join(engineDir, engine);
  } catch {
  }
}
var databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
  throw new Error("DATABASE_URL is missing from the .env file");
}
if (!/^mongodb(\+srv)?:\/\//.test(databaseUrl)) {
  throw new Error("DATABASE_URL must be a MongoDB connection string (mongodb:// or mongodb+srv://)");
}
var rawPrisma = new PrismaClient({
  transactionOptions: { maxWait: 15e3, timeout: 2e4 }
});
async function nextId(model) {
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const sequence = await rawPrisma.id_sequences.findUnique({ where: { name: model } });
    if (sequence) {
      const updated = await rawPrisma.id_sequences.update({
        where: { name: model },
        data: { next_value: { increment: 1n } }
      });
      return updated.next_value - 1n;
    }
    const max = await rawPrisma[model].aggregate({ _max: { id: true } });
    const next = BigInt(max?._max?.id ?? 0) + 1n;
    try {
      await rawPrisma.id_sequences.create({
        data: { name: model, next_value: next + 1n }
      });
      return next;
    } catch {
    }
  }
  throw new Error(`Could not allocate an ID for ${model}`);
}
function isModel(name) {
  return typeof rawPrisma[name]?.create === "function";
}
async function ensureIds(model, row) {
  if (!row || typeof row !== "object" || Array.isArray(row)) return row;
  let out = row;
  if (!("id" in out) && isModel(model)) {
    out = { ...out, id: await nextId(model) };
  }
  for (const [key, value] of Object.entries(out)) {
    if (!value || typeof value !== "object") continue;
    const v = value;
    const nestedModel = isModel(key) ? key : null;
    if (nestedModel && v.create !== void 0) {
      if (Array.isArray(v.create)) {
        v.create = await Promise.all(v.create.map((r) => ensureIds(nestedModel, r)));
      } else if (v.create && typeof v.create === "object") {
        v.create = await ensureIds(nestedModel, v.create);
      }
    }
    if (nestedModel && v.createMany?.data !== void 0) {
      const rows = Array.isArray(v.createMany.data) ? v.createMany.data : [v.createMany.data];
      v.createMany.data = await Promise.all(rows.map((r) => ensureIds(nestedModel, r)));
    }
    if (nestedModel && v.connectOrCreate !== void 0) {
      const items = Array.isArray(v.connectOrCreate) ? v.connectOrCreate : [v.connectOrCreate];
      const mapped = await Promise.all(
        items.map(async (it) => ({ ...it, create: await ensureIds(nestedModel, it.create) }))
      );
      v.connectOrCreate = Array.isArray(v.connectOrCreate) ? mapped : mapped[0];
    }
  }
  return out;
}
async function ensureIdsInData(data) {
  if (!data || typeof data !== "object") return data;
  const out = Array.isArray(data) ? [...data] : { ...data };
  for (const [key, value] of Object.entries(out)) {
    if (!value || typeof value !== "object") continue;
    const v = value;
    const nestedModel = isModel(key) ? key : null;
    if (nestedModel && v.create !== void 0) {
      if (Array.isArray(v.create)) {
        v.create = await Promise.all(v.create.map((r) => ensureIds(nestedModel, r)));
      } else if (v.create && typeof v.create === "object") {
        v.create = await ensureIds(nestedModel, v.create);
      }
    }
    if (nestedModel && v.createMany?.data !== void 0) {
      const rows = Array.isArray(v.createMany.data) ? v.createMany.data : [v.createMany.data];
      v.createMany.data = await Promise.all(rows.map((r) => ensureIds(nestedModel, r)));
    }
    if (nestedModel && v.connectOrCreate !== void 0) {
      const items = Array.isArray(v.connectOrCreate) ? v.connectOrCreate : [v.connectOrCreate];
      const mapped = await Promise.all(
        items.map(async (it) => ({ ...it, create: await ensureIds(nestedModel, it.create) }))
      );
      v.connectOrCreate = Array.isArray(v.connectOrCreate) ? mapped : mapped[0];
    }
  }
  return out;
}
var prisma = rawPrisma.$extends({
  query: {
    $allModels: {
      async create({ model, args, query }) {
        const data = args.data;
        if (data && typeof data === "object" && !("id" in data)) {
          args.data = { ...data, id: await nextId(model) };
        }
        args.data = await ensureIdsInData(args.data);
        return query(args);
      },
      async createMany({ model, args, query }) {
        const rows = Array.isArray(args.data) ? args.data : [args.data];
        args.data = await Promise.all(
          rows.map(
            async (row) => row && typeof row === "object" && !("id" in row) ? { ...row, id: await nextId(model) } : row
          )
        );
        return query(args);
      },
      async update({ args, query }) {
        if (args.data && typeof args.data === "object") {
          args.data = await ensureIdsInData(args.data);
        }
        return query(args);
      },
      async updateMany({ args, query }) {
        if (args.data && typeof args.data === "object") {
          args.data = await ensureIdsInData(args.data);
        }
        return query(args);
      },
      async upsert({ model, args, query }) {
        const create = args.create;
        if (create && typeof create === "object" && !("id" in create)) {
          args.create = { ...create, id: await nextId(model) };
        }
        args.create = await ensureIdsInData(args.create);
        if (args.update && typeof args.update === "object") {
          args.update = await ensureIdsInData(args.update);
        }
        return query(args);
      }
    }
  }
});

// backend/src/services/auth.service.ts
import { createHash, randomBytes } from "node:crypto";
var SESSION_COOKIE_NAME = "chamal_session";
function getSessionCookieName() {
  return SESSION_COOKIE_NAME;
}
function hashSessionToken(token) {
  return createHash("sha256").update(token).digest("hex");
}
async function createSession(userId, rememberMe) {
  const token = randomBytes(32).toString("hex");
  const sessionDuration = rememberMe ? 30 * 24 * 60 * 60 * 1e3 : 8 * 60 * 60 * 1e3;
  const expiresAt = new Date(Date.now() + sessionDuration);
  await prisma.sessions.create({
    data: {
      user_id: userId,
      session_token_hash: hashSessionToken(token),
      expires_at: expiresAt
    }
  });
  return { token, expiresAt };
}
async function getSessionUser(token) {
  const session = await prisma.sessions.findFirst({
    where: {
      session_token_hash: hashSessionToken(token),
      expires_at: {
        gt: /* @__PURE__ */ new Date()
      }
    },
    include: {
      users: {
        include: {
          user_roles: {
            include: {
              roles: {
                include: {
                  role_permissions: {
                    include: {
                      permissions: true
                    }
                  }
                }
              }
            }
          },
          permission_overrides: {
            include: {
              permissions: true
            }
          }
        }
      }
    }
  });
  if (!session || !session.users.is_active) {
    return null;
  }
  const roles = session.users.user_roles.map(
    (userRole) => userRole.roles.role_name
  );
  const isAdministrator = roles.includes("Administrator");
  const permissionKeys = /* @__PURE__ */ new Set();
  for (const userRole of session.users.user_roles) {
    for (const rolePermission of userRole.roles.role_permissions) {
      permissionKeys.add(rolePermission.permissions.permission_key);
    }
  }
  for (const override of session.users.permission_overrides) {
    if (override.effect === "ALLOW") {
      permissionKeys.add(override.permissions.permission_key);
    } else if (!isAdministrator) {
      permissionKeys.delete(override.permissions.permission_key);
    }
  }
  return {
    id: session.users.id.toString(),
    userCode: session.users.user_code,
    username: session.users.username,
    email: session.users.email,
    fullName: session.users.full_name,
    roles,
    permissions: Array.from(permissionKeys)
  };
}

// backend/src/controllers/auth.controller.ts
function setSessionCookie(res, token, expiresAt) {
  res.cookie(getSessionCookieName(), token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production" || process.env.VERCEL === "1",
    sameSite: "lax",
    path: "/",
    expires: expiresAt
  });
}
var login = async (req, res) => {
  const identifier = typeof req.body?.username === "string" ? req.body.username.trim() : "";
  const submittedPassword = typeof req.body?.password === "string" ? req.body.password : "";
  const rememberMe = req.body?.rememberMe === true;
  if (!identifier || !submittedPassword) {
    res.status(400).json({
      success: false,
      message: "Please enter both username and password."
    });
    return;
  }
  try {
    const user = await prisma.users.findFirst({
      where: {
        OR: [
          { username: identifier },
          { email: identifier },
          { email: identifier.toLowerCase() }
        ]
      },
      include: {
        user_roles: {
          include: {
            roles: true
          }
        }
      }
    });
    const passwordIsValid = user && user.is_active ? await compare(submittedPassword, user.password_hash) : false;
    await prisma.login_attempts.create({
      data: {
        username_or_email: identifier.slice(0, 150),
        successful: Boolean(passwordIsValid),
        ip_address: req.ip ?? null
      }
    });
    if (!user || !passwordIsValid) {
      res.status(401).json({
        success: false,
        message: "Invalid username/email or password."
      });
      return;
    }
    const session = await createSession(user.id, rememberMe);
    await prisma.users.update({
      where: { id: user.id },
      data: { last_login_at: /* @__PURE__ */ new Date() }
    });
    setSessionCookie(res, session.token, session.expiresAt);
    const sessionUser = await getSessionUser(session.token);
    if (!sessionUser) {
      res.status(401).json({
        success: false,
        message: "Your account is no longer active. Please contact an administrator."
      });
      return;
    }
    res.status(200).json({
      success: true,
      message: "Login successful.",
      user: sessionUser
    });
  } catch (error) {
    console.error("Login error:", error);
    res.status(500).json({
      success: false,
      message: "Unable to sign in. Please try again."
    });
  }
};
var me = (_req, res) => {
  res.status(200).json({
    success: true,
    user: res.locals.authUser
  });
};
var logout = async (req, res) => {
  try {
    const token = req.cookies?.[getSessionCookieName()];
    if (typeof token === "string" && token.length > 0) {
      await prisma.sessions.deleteMany({
        where: {
          session_token_hash: hashSessionToken(token)
        }
      });
    }
    res.clearCookie(getSessionCookieName(), {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production" || process.env.VERCEL === "1",
      sameSite: "lax",
      path: "/"
    });
    res.status(200).json({
      success: true,
      message: "Logged out successfully."
    });
  } catch (error) {
    console.error("Logout error:", error);
    res.status(500).json({
      success: false,
      message: "Unable to log out. Please try again."
    });
  }
};

// backend/src/middleware/auth.middleware.ts
var requireAuth = async (req, res, next) => {
  try {
    const token = req.cookies?.[getSessionCookieName()];
    if (!token || typeof token !== "string") {
      res.status(401).json({
        success: false,
        message: "Please sign in to continue."
      });
      return;
    }
    const user = await getSessionUser(token);
    if (!user) {
      res.clearCookie(getSessionCookieName(), {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        path: "/"
      });
      res.status(401).json({
        success: false,
        message: "Your session has expired. Please sign in again."
      });
      return;
    }
    res.locals.authUser = user;
    next();
  } catch (error) {
    console.error("Authentication middleware error:", error);
    res.status(500).json({
      success: false,
      message: "Authentication could not be completed."
    });
  }
};

// backend/src/config/mongoRateLimitStore.ts
var COLLECTION = "rate_limits";
var DEFAULT_WINDOW_MS = 15 * 60 * 1e3;
function toNumber(value) {
  if (typeof value === "number") return value;
  if (typeof value === "string") return Number(value);
  if (value && typeof value === "object") {
    const first = Object.values(value)[0];
    if (typeof first === "string" || typeof first === "number") return Number(first);
  }
  return 0;
}
function readInfo(document) {
  const count = toNumber(document?.count) || 1;
  const reset = toNumber(document?.expiresAt);
  return {
    totalHits: count,
    resetTime: reset ? new Date(reset) : new Date(Date.now() + DEFAULT_WINDOW_MS)
  };
}
var MongoRateLimitStore = class {
  windowMs = DEFAULT_WINDOW_MS;
  init(options) {
    this.windowMs = options.windowMs;
  }
  async get(key) {
    const result = await prisma.$runCommandRaw({
      find: COLLECTION,
      filter: { _id: key },
      limit: 1
    });
    const document = result?.cursor?.firstBatch?.[0];
    if (!document) return void 0;
    if (toNumber(document.expiresAt) <= Date.now()) return void 0;
    return readInfo(document);
  }
  async increment(key) {
    const now = Date.now();
    const expiresAt = now + this.windowMs;
    const reset = await prisma.$runCommandRaw({
      findAndModify: COLLECTION,
      query: { _id: key, expiresAt: { $lte: now } },
      update: { $set: { count: 1, expiresAt } },
      new: true
    });
    if (reset?.value) return readInfo(reset.value);
    const result = await prisma.$runCommandRaw({
      findAndModify: COLLECTION,
      query: { _id: key },
      update: { $inc: { count: 1 }, $setOnInsert: { expiresAt } },
      upsert: true,
      new: true
    });
    return readInfo(result?.value);
  }
  async decrement(key) {
    await prisma.$runCommandRaw({
      update: COLLECTION,
      updates: [{ q: { _id: key }, u: { $inc: { count: -1 } } }]
    });
  }
  async resetKey(key) {
    await prisma.$runCommandRaw({
      delete: COLLECTION,
      deletes: [{ q: { _id: key }, limit: 1 }]
    });
  }
  async resetAll() {
    await prisma.$runCommandRaw({ deleteMany: COLLECTION });
  }
  shutdown() {
  }
};

// backend/src/routes/auth.routes.ts
var router = Router();
var loginLimiter = rateLimit({
  store: new MongoRateLimitStore(),
  windowMs: 15 * 60 * 1e3,
  limit: 10,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many login attempts. Please try again later."
  }
});
router.post("/login", loginLimiter, login);
router.get("/login", (_req, res) => {
  res.status(405).json({
    success: false,
    message: "Use POST /api/auth/login to sign in."
  });
});
router.post("/logout", logout);
router.get("/me", requireAuth, me);
var auth_routes_default = router;

// backend/src/routes/attendance.routes.ts
import { Router as Router2 } from "express";

// backend/src/services/settings.service.ts
import fs2 from "fs";
import path3 from "path";
var LEGACY_SETTINGS_FILE = path3.join(process.cwd(), "backend", "system-settings.json");
var COLLECTION2 = "system_settings";
var DOCUMENT_ID = "global";
var defaultSettings = {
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
  currency: "LKR \u2014 Sri Lankan Rupee",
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
  autoBackup: true
};
function readLegacySettings() {
  try {
    if (fs2.existsSync(LEGACY_SETTINGS_FILE)) {
      return JSON.parse(fs2.readFileSync(LEGACY_SETTINGS_FILE, "utf8"));
    }
  } catch (error) {
    console.error("Error reading legacy settings file:", error);
  }
  return {};
}
function decodeValue(value) {
  if (Array.isArray(value)) return value.map(decodeValue);
  if (value && typeof value === "object") {
    const object = value;
    if ("$numberInt" in object || "$numberDouble" in object || "$numberLong" in object || "$numberDecimal" in object) {
      return Number(Object.values(object)[0]);
    }
    const decoded = {};
    for (const [key, item] of Object.entries(object)) decoded[key] = decodeValue(item);
    return decoded;
  }
  return value;
}
async function getSettings() {
  try {
    const result = await prisma.$runCommandRaw({
      find: COLLECTION2,
      filter: { _id: DOCUMENT_ID },
      limit: 1
    });
    const document = result?.cursor?.firstBatch?.[0];
    if (document) {
      const { _id, ...stored } = decodeValue(document);
      return { ...defaultSettings, ...stored };
    }
  } catch (error) {
    console.error("Error reading settings:", error);
  }
  return { ...defaultSettings, ...readLegacySettings() };
}
var SETTABLE_KEYS = /* @__PURE__ */ new Set([...Object.keys(defaultSettings), "logo"]);
async function updateSettings(newSettings) {
  try {
    const current = await getSettings();
    const updated = { ...current };
    for (const [key, value] of Object.entries(newSettings ?? {})) {
      if (!SETTABLE_KEYS.has(key) || value === void 0 || value === null) continue;
      const defaultValue = defaultSettings[key];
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
      update: COLLECTION2,
      updates: [
        { q: { _id: DOCUMENT_ID }, u: { $set: updated }, upsert: true }
      ]
    });
    return updated;
  } catch (error) {
    console.error("Error saving settings:", error);
    throw new Error("Failed to save settings");
  }
}

// backend/src/services/attendance.service.ts
var COLOMBO_OFFSET_MINUTES = 5 * 60 + 30;
var DAY_MS = 24 * 60 * 60 * 1e3;
var DEFAULT_STANDARD_HOURS = 8;
function getTimezoneLabel() {
  return "Asia/Colombo";
}
function getColomboNow() {
  const now = /* @__PURE__ */ new Date();
  const utcMs = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate(),
    now.getUTCHours(),
    now.getUTCMinutes(),
    now.getUTCSeconds(),
    now.getUTCMilliseconds()
  );
  return new Date(utcMs + COLOMBO_OFFSET_MINUTES * 60 * 1e3);
}
function shiftToColombo(d) {
  return new Date(d.getTime() + COLOMBO_OFFSET_MINUTES * 60 * 1e3);
}
function formatColomboDate(d) {
  const c = shiftToColombo(d);
  const y = c.getUTCFullYear();
  const m = String(c.getUTCMonth() + 1).padStart(2, "0");
  const day = String(c.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}
function formatColomboTime(d) {
  const c = shiftToColombo(d);
  const h = String(c.getUTCHours()).padStart(2, "0");
  const mi = String(c.getUTCMinutes()).padStart(2, "0");
  return `${h}:${mi}`;
}
function toColomboDateTime(dateStr, timeStr) {
  return `${dateStr}T${timeStr}:00+05:30`;
}
function isValidDateString(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}
function isValidTimeString(value) {
  if (!/^\d{2}:\d{2}$/.test(value)) return false;
  const [hour, minute] = value.split(":").map(Number);
  return hour >= 0 && hour <= 23 && minute >= 0 && minute <= 59;
}
function requireDate(value, field) {
  const date = String(value ?? "").trim();
  if (!isValidDateString(date)) {
    throw new Error(`${field} must be a valid date in YYYY-MM-DD format.`);
  }
  return date;
}
function requireTime(value, field) {
  const time = String(value ?? "").trim();
  if (!isValidTimeString(time)) {
    throw new Error(`${field} must be a valid time in HH:mm format.`);
  }
  return time;
}
function buildDateTime(date, time) {
  return new Date(toColomboDateTime(date, time));
}
function roundHours(milliseconds) {
  return Math.round(milliseconds / 36e5 * 100) / 100;
}
async function getStandardWorkingHours() {
  const settings = await getSettings();
  const configured = Number(settings.standardWorkingHours);
  if (Number.isFinite(configured) && configured > 0 && configured <= 24) {
    return configured;
  }
  return DEFAULT_STANDARD_HOURS;
}
function calculateWorkingHours(timeIn, timeOut, standardHours) {
  if (!timeIn || !timeOut) return { total: 0, regular: 0, overtime: 0 };
  const durationMs = timeOut.getTime() - timeIn.getTime();
  if (durationMs < 0) return { total: 0, regular: 0, overtime: 0 };
  const standardMs = standardHours * 36e5;
  return {
    total: roundHours(durationMs),
    regular: roundHours(Math.min(durationMs, standardMs)),
    overtime: roundHours(Math.max(0, durationMs - standardMs))
  };
}
async function mapAttendance(row) {
  const timeIn = row.time_in ? new Date(row.time_in) : null;
  const timeOut = row.time_out ? new Date(row.time_out) : null;
  const hours = calculateWorkingHours(timeIn, timeOut, await getStandardWorkingHours());
  return {
    id: row.id.toString(),
    attendance_code: row.attendance_code,
    employee_id: row.employee_id.toString(),
    employee_name: row.employee_name,
    attendance_date: formatColomboDate(
      row.attendance_date ? new Date(row.attendance_date) : /* @__PURE__ */ new Date()
    ),
    time_in: timeIn ? formatColomboTime(timeIn) : null,
    time_in_date: timeIn ? formatColomboDate(timeIn) : null,
    time_out: timeOut ? formatColomboTime(timeOut) : null,
    time_out_date: timeOut ? formatColomboDate(timeOut) : null,
    remarks: row.remarks ?? null,
    total_hours: hours.total,
    regular_hours: hours.regular,
    overtime_hours: hours.overtime,
    created_by: row.created_by ? row.created_by.toString() : null,
    created_at: row.created_at ? new Date(row.created_at).toISOString() : "",
    updated_at: row.updated_at ? new Date(row.updated_at).toISOString() : ""
  };
}
async function mapAttendances(rows) {
  const standardHours = await getStandardWorkingHours();
  return rows.map((row) => {
    const timeIn = row.time_in ? new Date(row.time_in) : null;
    const timeOut = row.time_out ? new Date(row.time_out) : null;
    const hours = calculateWorkingHours(timeIn, timeOut, standardHours);
    return {
      id: row.id.toString(),
      attendance_code: row.attendance_code,
      employee_id: row.employee_id.toString(),
      employee_name: row.employee_name,
      attendance_date: formatColomboDate(
        row.attendance_date ? new Date(row.attendance_date) : /* @__PURE__ */ new Date()
      ),
      time_in: timeIn ? formatColomboTime(timeIn) : null,
      time_in_date: timeIn ? formatColomboDate(timeIn) : null,
      time_out: timeOut ? formatColomboTime(timeOut) : null,
      time_out_date: timeOut ? formatColomboDate(timeOut) : null,
      remarks: row.remarks ?? null,
      total_hours: hours.total,
      regular_hours: hours.regular,
      overtime_hours: hours.overtime,
      created_by: row.created_by ? row.created_by.toString() : null,
      created_at: row.created_at ? new Date(row.created_at).toISOString() : "",
      updated_at: row.updated_at ? new Date(row.updated_at).toISOString() : ""
    };
  });
}
async function listAttendances({
  employeeId,
  date,
  from,
  to,
  limit = 100
}) {
  const where = {};
  if (employeeId) where.employee_id = BigInt(employeeId);
  if (date) {
    const day = requireDate(date, "Date");
    const start = (/* @__PURE__ */ new Date(`${day}T00:00:00+05:30`)).getTime();
    where.attendance_date = { gte: new Date(start), lt: new Date(start + DAY_MS) };
  } else {
    if (from) {
      const day = requireDate(from, "From date");
      where.attendance_date = {
        ...where.attendance_date,
        gte: /* @__PURE__ */ new Date(`${day}T00:00:00+05:30`)
      };
    }
    if (to) {
      const day = requireDate(to, "To date");
      const end = (/* @__PURE__ */ new Date(`${day}T00:00:00+05:30`)).getTime();
      where.attendance_date = {
        ...where.attendance_date,
        lt: new Date(end + DAY_MS)
      };
    }
  }
  const rows = await prisma.attendances.findMany({
    where,
    orderBy: [{ attendance_date: "desc" }, { time_in: "desc" }],
    take: Math.min(Math.max(Number(limit) || 100, 1), 5e3)
  });
  return mapAttendances(rows);
}
async function getAttendanceById(id) {
  const row = await prisma.attendances.findUnique({ where: { id } });
  if (!row) return null;
  return mapAttendance(row);
}
async function getAttendanceByEmployeeAndDate(employeeId, date) {
  const day = requireDate(date, "Attendance date");
  const start = (/* @__PURE__ */ new Date(`${day}T00:00:00+05:30`)).getTime();
  const row = await prisma.attendances.findFirst({
    where: {
      employee_id: BigInt(employeeId),
      attendance_date: { gte: new Date(start), lt: new Date(start + DAY_MS) }
    }
  });
  if (!row) return null;
  return mapAttendance(row);
}
async function createAttendance(input) {
  if (!input.employeeId?.trim()) {
    throw new Error("Employee is required.");
  }
  if (!input.employeeName?.trim()) {
    throw new Error("Employee name is required.");
  }
  const attendanceDate = requireDate(input.attendanceDate, "Attendance date");
  const timeInDate = requireDate(input.timeInDate ?? attendanceDate, "Time In date");
  const timeIn = requireTime(input.timeIn, "Time In");
  const timeOutDate = input.timeOut ? requireDate(input.timeOutDate ?? attendanceDate, "Time Out date") : null;
  const timeOut = input.timeOut ? requireTime(input.timeOut, "Time Out") : null;
  const employee = await prisma.employees.findUnique({
    where: { id: BigInt(input.employeeId) },
    select: { id: true, full_name: true, is_active: true }
  });
  if (!employee) throw new Error("Selected employee was not found.");
  if (!employee.is_active) throw new Error("Inactive employees cannot be recorded.");
  const existing = await getAttendanceByEmployeeAndDate(input.employeeId, timeInDate);
  if (existing) {
    throw new Error(
      `An attendance record already exists for ${employee.full_name} on ${timeInDate}. Edit that record instead.`
    );
  }
  const timeInDateTime = buildDateTime(timeInDate, timeIn);
  let timeOutDateTime = null;
  if (timeOut && timeOutDate) {
    timeOutDateTime = buildDateTime(timeOutDate, timeOut);
    if (timeOutDateTime.getTime() < timeInDateTime.getTime()) {
      throw new Error("Time Out must be after Time In. Use the Time Out date for overnight shifts.");
    }
  }
  const max = await prisma.attendances.aggregate({ _max: { id: true } });
  const nextId2 = (max._max.id ? Number(max._max.id) : 0) + 1;
  const attendanceCode = `ATT-${String(nextId2).padStart(4, "0")}`;
  const row = await prisma.attendances.create({
    data: {
      attendance_code: attendanceCode,
      employee_id: BigInt(input.employeeId),
      employee_name: employee.full_name,
      attendance_date: buildDateTime(timeInDate, "00:00"),
      time_in: timeInDateTime,
      time_out: timeOutDateTime,
      remarks: input.remarks?.trim() || null,
      created_by: input.createdBy ?? null
    }
  });
  return mapAttendance(row);
}
async function updateAttendance(id, input) {
  const existing = await prisma.attendances.findUnique({ where: { id } });
  if (!existing) {
    throw new Error("Attendance record not found.");
  }
  let timeIn = existing.time_in ? new Date(existing.time_in) : null;
  if (input.timeIn !== void 0) {
    if (!String(input.timeIn ?? "").trim()) throw new Error("Time In cannot be empty.");
    const date = requireDate(input.timeInDate ?? formatColomboDate(timeIn ?? new Date(existing.attendance_date)), "Time In date");
    timeIn = buildDateTime(date, requireTime(input.timeIn, "Time In"));
  }
  let timeOut = existing.time_out ? new Date(existing.time_out) : null;
  if (input.timeOut !== void 0) {
    if (input.timeOut === null || String(input.timeOut).trim() === "") {
      timeOut = null;
    } else {
      const date = requireDate(
        input.timeOutDate ?? (timeOut ? formatColomboDate(timeOut) : formatColomboDate(timeIn ?? new Date(existing.attendance_date))),
        "Time Out date"
      );
      timeOut = buildDateTime(date, requireTime(input.timeOut, "Time Out"));
    }
  }
  if (timeIn && timeOut && timeOut.getTime() < timeIn.getTime()) {
    throw new Error("Time Out must be after Time In. Use the Time Out date for overnight shifts.");
  }
  const updateData = {
    updated_at: /* @__PURE__ */ new Date()
  };
  if (input.timeIn !== void 0) {
    updateData.time_in = timeIn;
    updateData.attendance_date = buildDateTime(formatColomboDate(timeIn), "00:00");
  }
  if (input.timeOut !== void 0) updateData.time_out = timeOut;
  if (input.remarks !== void 0) {
    updateData.remarks = typeof input.remarks === "string" ? input.remarks.trim() || null : null;
  }
  if (input.updatedBy !== void 0) updateData.updated_by = input.updatedBy;
  const row = await prisma.attendances.update({ where: { id }, data: updateData });
  return mapAttendance(row);
}
async function deleteAttendance(id) {
  await prisma.attendances.delete({ where: { id } });
}
async function getAttendanceSummary({
  view = "daily",
  date,
  month,
  employeeId
}) {
  const standardHours = await getStandardWorkingHours();
  const parsedMonth = month && /^\d{4}-\d{2}$/.test(month) ? month : formatColomboDate(getColomboNow()).slice(0, 7);
  const [year, monthNumber] = parsedMonth.split("-").map(Number);
  const from = `${parsedMonth}-01`;
  const to = `${parsedMonth}-${String(new Date(Date.UTC(year, monthNumber, 0)).getUTCDate()).padStart(2, "0")}`;
  const selectedDate = date && isValidDateString(date) ? date : formatColomboDate(getColomboNow());
  const employeeWhere = employeeId ? { id: BigInt(employeeId) } : {};
  const employees = await prisma.employees.findMany({
    where: employeeWhere,
    orderBy: { full_name: "asc" },
    select: { id: true, full_name: true, is_active: true }
  });
  const range = view === "monthly" ? {
    gte: /* @__PURE__ */ new Date(`${from}T00:00:00+05:30`),
    lt: new Date((/* @__PURE__ */ new Date(`${to}T00:00:00+05:30`)).getTime() + DAY_MS)
  } : {
    gte: /* @__PURE__ */ new Date(`${selectedDate}T00:00:00+05:30`),
    lt: new Date((/* @__PURE__ */ new Date(`${selectedDate}T00:00:00+05:30`)).getTime() + DAY_MS)
  };
  const saved = await prisma.attendances.findMany({
    where: {
      ...employeeId ? { employee_id: BigInt(employeeId) } : {},
      attendance_date: range
    },
    orderBy: [{ attendance_date: "desc" }, { time_in: "desc" }]
  });
  const grouped = /* @__PURE__ */ new Map();
  for (const employee of employees) {
    grouped.set(employee.id.toString(), {
      employeeId: employee.id.toString(),
      employeeName: employee.full_name,
      daysWorked: 0,
      totalHours: 0,
      regularHours: 0,
      overtimeHours: 0
    });
  }
  let totalMs = 0;
  let regularMs = 0;
  let overtimeMs = 0;
  let employeesPresent = 0;
  for (const record of saved) {
    const key = record.employee_id.toString();
    const row = grouped.get(key) ?? {
      employeeId: key,
      employeeName: record.employee_name,
      daysWorked: 0,
      totalHours: 0,
      regularHours: 0,
      overtimeHours: 0
    };
    const hours = calculateWorkingHours(
      record.time_in ? new Date(record.time_in) : null,
      record.time_out ? new Date(record.time_out) : null,
      standardHours
    );
    const durationMs = record.time_in && record.time_out ? new Date(record.time_out).getTime() - new Date(record.time_in).getTime() : 0;
    if (record.time_in) employeesPresent += 1;
    row.daysWorked += 1;
    row.totalHours = roundHours(row.totalHours * 36e5 + durationMs);
    row.regularHours = roundHours(row.regularHours * 36e5 + hours.regular * 36e5);
    row.overtimeHours = roundHours(row.overtimeHours * 36e5 + hours.overtime * 36e5);
    grouped.set(key, row);
    totalMs += durationMs > 0 ? durationMs : 0;
    regularMs += hours.regular * 36e5;
    overtimeMs += hours.overtime * 36e5;
  }
  const rows = [...grouped.values()].sort((a, b) => a.employeeName.localeCompare(b.employeeName));
  return {
    view,
    date: view === "daily" ? selectedDate : null,
    month: parsedMonth,
    standardHours,
    timezone: getTimezoneLabel(),
    totalEmployees: employees.length,
    employeesPresent,
    totalHours: roundHours(totalMs),
    totalOvertimeHours: roundHours(overtimeMs),
    rows,
    records: await mapAttendances(saved)
  };
}

// backend/src/controllers/attendance.controller.ts
function pickString(value) {
  return typeof value === "string" && value.trim() ? value.trim() : void 0;
}
function optionalString(value) {
  if (value === null) return null;
  if (typeof value === "string") return value;
  return void 0;
}
function authUserId(res) {
  const id = res.locals.authUser?.id;
  if (!id) return void 0;
  try {
    return BigInt(id);
  } catch {
    return void 0;
  }
}
function sendValidationError(res, error) {
  const message = error instanceof Error ? error.message : "Unable to process attendance.";
  const status = message.includes("not found") ? 404 : message.includes("already exists") ? 409 : 400;
  res.status(status).json({ success: false, message });
}
var listAttendancesHandler = async (req, res) => {
  try {
    const records = await listAttendances({
      employeeId: pickString(req.query.employee_id),
      date: pickString(req.query.date),
      from: pickString(req.query.from),
      to: pickString(req.query.to),
      limit: req.query.limit ? Number(req.query.limit) : 100
    });
    res.status(200).json({
      success: true,
      data: records,
      count: records.length
    });
  } catch (error) {
    sendValidationError(res, error);
  }
};
var getAttendanceSummaryHandler = async (req, res) => {
  try {
    const view = req.query.view === "monthly" ? "monthly" : "daily";
    const summary = await getAttendanceSummary({
      view,
      date: pickString(req.query.date),
      month: pickString(req.query.month),
      employeeId: pickString(req.query.employee_id)
    });
    res.status(200).json({ success: true, data: summary });
  } catch (error) {
    sendValidationError(res, error);
  }
};
var getStandardHoursHandler = async (_req, res) => {
  try {
    const settings = await getSettings();
    res.status(200).json({
      success: true,
      data: {
        standardHours: Number(settings.standardWorkingHours) || 8,
        timezone: "Asia/Colombo"
      }
    });
  } catch (error) {
    sendValidationError(res, error);
  }
};
var updateStandardHoursHandler = async (req, res) => {
  try {
    const raw2 = req.body?.standardHours ?? req.body?.standardWorkingHours;
    const hours = Number(raw2);
    if (!Number.isFinite(hours) || hours < 1 || hours > 24) {
      res.status(400).json({
        success: false,
        message: "Standard working hours must be between 1 and 24."
      });
      return;
    }
    const settings = await updateSettings({ standardWorkingHours: hours });
    res.status(200).json({
      success: true,
      message: "Standard working hours updated.",
      data: { standardHours: Number(settings.standardWorkingHours) || hours }
    });
  } catch (error) {
    sendValidationError(res, error);
  }
};
var getAttendanceHandler = async (req, res) => {
  try {
    const id = BigInt(String(req.params.id));
    const record = await getAttendanceById(id);
    if (!record) {
      res.status(404).json({ success: false, message: "Attendance record not found." });
      return;
    }
    res.status(200).json({ success: true, data: record });
  } catch (error) {
    sendValidationError(res, error);
  }
};
var createAttendanceHandler = async (req, res) => {
  try {
    const body = req.body;
    const userId = authUserId(res);
    const record = await createAttendance({
      employeeId: pickString(body.employee_id) ?? "",
      employeeName: pickString(body.employee_name) ?? "",
      attendanceDate: pickString(body.attendance_date) ?? "",
      timeIn: pickString(body.time_in) ?? "",
      timeInDate: pickString(body.time_in_date),
      timeOut: pickString(body.time_out),
      timeOutDate: pickString(body.time_out_date),
      remarks: pickString(body.remarks),
      createdBy: userId
    });
    if (userId) {
      try {
        const ip = req.ip || req.socket.remoteAddress || null;
        await prisma.audit_logs.create({
          data: {
            user_id: userId,
            action: "CREATE_ATTENDANCE",
            table_name: "attendances",
            record_id: BigInt(record.id),
            description: `Created attendance record ${record.attendance_code} for employee ${record.employee_id} (${record.employee_name})`,
            ip_address: ip ? String(ip) : null
          }
        });
      } catch (auditErr) {
        console.error("Failed to write audit log for attendance creation:", auditErr);
      }
    }
    res.status(201).json({
      success: true,
      message: "Attendance recorded successfully.",
      data: record
    });
  } catch (error) {
    sendValidationError(res, error);
  }
};
var updateAttendanceHandler = async (req, res) => {
  try {
    const id = BigInt(String(req.params.id));
    const body = req.body;
    const roles = res.locals.authUser?.roles ?? [];
    const isAdministrator = roles.includes("Administrator");
    const userId = authUserId(res);
    const timeOut = optionalString(body.time_out);
    const timeOutDate = pickString(body.time_out_date);
    const timeIn = isAdministrator && typeof body.time_in === "string" && body.time_in !== "" ? body.time_in : void 0;
    const timeInDate = isAdministrator ? pickString(body.time_in_date) : void 0;
    const remarks = isAdministrator && body.remarks !== void 0 ? optionalString(body.remarks) : void 0;
    const record = await updateAttendance(id, {
      timeIn,
      timeInDate,
      timeOut,
      timeOutDate,
      remarks,
      updatedBy: userId
    });
    if (userId) {
      try {
        const ip = req.ip || req.socket.remoteAddress || null;
        await prisma.audit_logs.create({
          data: {
            user_id: userId,
            action: "UPDATE_ATTENDANCE",
            table_name: "attendances",
            record_id: id,
            description: `Corrected attendance record ${record.attendance_code} (Time In: ${record.time_in_date} ${record.time_in}, Time Out: ${record.time_out_date} ${record.time_out}, Remarks: ${record.remarks})`,
            ip_address: ip ? String(ip) : null
          }
        });
      } catch (auditErr) {
        console.error("Failed to write audit log for attendance update:", auditErr);
      }
    }
    res.status(200).json({
      success: true,
      message: "Attendance updated successfully.",
      data: record
    });
  } catch (error) {
    sendValidationError(res, error);
  }
};
var deleteAttendanceHandler = async (req, res) => {
  try {
    const id = BigInt(String(req.params.id));
    const existing = await getAttendanceById(id);
    await deleteAttendance(id);
    const userId = authUserId(res);
    if (userId) {
      try {
        const ip = req.ip || req.socket.remoteAddress || null;
        await prisma.audit_logs.create({
          data: {
            user_id: userId,
            action: "DELETE_ATTENDANCE",
            table_name: "attendances",
            record_id: id,
            description: `Deleted attendance record ${existing ? existing.attendance_code : id}`,
            ip_address: ip ? String(ip) : null
          }
        });
      } catch (auditErr) {
        console.error("Failed to write audit log for attendance deletion:", auditErr);
      }
    }
    res.status(200).json({ success: true, message: "Attendance record deleted." });
  } catch (error) {
    sendValidationError(res, error);
  }
};

// backend/src/middleware/permission.middleware.ts
async function userHasPermission(user, permissionKey) {
  const roles = user.roles ?? [];
  if (roles.includes("Administrator")) {
    return true;
  }
  const permission = await prisma.permissions.findUnique({
    where: { permission_key: permissionKey },
    select: { id: true }
  });
  if (!permission) {
    return false;
  }
  const userId = BigInt(user.id);
  const override = await prisma.user_permission_overrides.findFirst({
    where: {
      user_id: userId,
      permission_id: permission.id
    },
    select: { effect: true }
  });
  if (override) {
    return override.effect === "ALLOW";
  }
  const roleGrant = await prisma.role_permissions.findFirst({
    where: {
      permission_id: permission.id,
      roles: {
        user_roles: {
          some: { user_id: userId }
        }
      }
    },
    select: { role_id: true }
  });
  return Boolean(roleGrant);
}
function requirePermission(permissionKey) {
  return async (_req, res, next) => {
    try {
      const authUser = res.locals.authUser;
      if (!authUser) {
        res.status(401).json({
          success: false,
          message: "Please sign in to continue."
        });
        return;
      }
      const allowed = await userHasPermission(authUser, permissionKey);
      if (!allowed) {
        res.status(403).json({
          success: false,
          message: "Forbidden: You do not have permission to perform this action."
        });
        return;
      }
      next();
    } catch (error) {
      console.error("Permission middleware error:", error);
      res.status(500).json({
        success: false,
        message: "Permission check could not be completed."
      });
    }
  };
}
function requireAnyPermission(permissionKeys) {
  return async (_req, res, next) => {
    try {
      const authUser = res.locals.authUser;
      if (!authUser) {
        res.status(401).json({ success: false, message: "Please sign in to continue." });
        return;
      }
      for (const key of permissionKeys) {
        if (await userHasPermission(authUser, key)) {
          next();
          return;
        }
      }
      res.status(403).json({
        success: false,
        message: "Forbidden: You do not have permission to perform this action."
      });
    } catch (error) {
      console.error("Permission middleware error:", error);
      res.status(500).json({ success: false, message: "Permission check could not be completed." });
    }
  };
}
var requireAdministrator = (_req, res, next) => {
  const authUser = res.locals.authUser;
  if (!authUser) {
    res.status(401).json({
      success: false,
      message: "Please sign in to continue."
    });
    return;
  }
  if (!(authUser.roles ?? []).includes("Administrator")) {
    res.status(403).json({
      success: false,
      message: "Forbidden: You do not have permission to perform this action."
    });
    return;
  }
  next();
};

// backend/src/config/permissions.ts
var PERMISSION_DEFINITIONS = [
  {
    key: "dashboard.view",
    name: "Dashboard",
    module: "Dashboard",
    description: "View the dashboard and summary widgets."
  },
  {
    key: "customers.view",
    name: "Customers",
    module: "Customers",
    description: "View and manage customer records."
  },
  {
    key: "vehicles.view",
    name: "Vehicles",
    module: "Vehicles",
    description: "View and manage vehicle records."
  },
  {
    key: "repairs.view",
    name: "Repairs",
    module: "Repairs",
    description: "View and manage repair jobs."
  },
  {
    key: "inventory.view",
    name: "Inventory",
    module: "Inventory",
    description: "View and manage parts inventory and stock."
  },
  {
    key: "suppliers.view",
    name: "Suppliers",
    module: "Suppliers",
    description: "View and manage supplier records."
  },
  {
    key: "purchases.view",
    name: "Purchases",
    module: "Purchases",
    description: "View and manage purchase orders."
  },
  {
    key: "sales.view",
    name: "Sales",
    module: "Sales",
    description: "View and manage sales and invoices."
  },
  {
    key: "payments.view",
    name: "Payments",
    module: "Payments",
    description: "View and manage payments."
  },
  {
    key: "expenses.view",
    name: "Expenses",
    module: "Expenses",
    description: "View and manage expenses."
  },
  {
    key: "reports.view",
    name: "Reports",
    module: "Reports",
    description: "View business and attendance reports."
  },
  {
    key: "users.view",
    name: "Users",
    module: "Users",
    description: "View and manage system user accounts and permissions."
  },
  {
    key: "employees.view",
    name: "Employees",
    module: "Employees",
    description: "View and manage employee records."
  },
  {
    key: "attendance.view",
    name: "Attendance",
    module: "Attendance",
    description: "View and record employee attendance."
  },
  {
    key: "settings.view",
    name: "Settings",
    module: "Settings",
    description: "View and change application settings."
  }
];
var ROLE_DEFAULT_PERMISSIONS = {
  Administrator: PERMISSION_DEFINITIONS.map((permission) => permission.key),
  Manager: PERMISSION_DEFINITIONS.filter(
    (permission) => permission.key !== "settings.view" && permission.key !== "users.view"
  ).map((permission) => permission.key),
  Cashier: [
    "dashboard.view",
    "customers.view",
    "vehicles.view",
    "sales.view",
    "payments.view",
    "attendance.view"
  ],
  Mechanic: [
    "dashboard.view",
    "customers.view",
    "vehicles.view",
    "repairs.view"
  ],
  Storekeeper: [
    "dashboard.view",
    "inventory.view",
    "purchases.view",
    "reports.view"
  ]
};
var EMPLOYEE_LIST_PERMISSION = "employees.view";
var ATTENDANCE_PERMISSION = "attendance.view";
var SETTINGS_PERMISSION = "settings.view";
var USER_MANAGEMENT_PERMISSION = "users.view";
var CUSTOMERS_PERMISSION = "customers.view";
var VEHICLES_PERMISSION = "vehicles.view";
var REPAIRS_PERMISSION = "repairs.view";
var INVENTORY_PERMISSION = "inventory.view";
var PAYMENTS_PERMISSION = "payments.view";
var PURCHASES_PERMISSION = "purchases.view";
var SUPPLIERS_PERMISSION = "suppliers.view";
var SALES_PERMISSION = "sales.view";
var EXPENSES_PERMISSION = "expenses.view";

// backend/src/routes/attendance.routes.ts
var router2 = Router2();
router2.use(requireAuth, requirePermission(ATTENDANCE_PERMISSION));
router2.get("/", listAttendancesHandler);
router2.get("/summary", getAttendanceSummaryHandler);
router2.get("/settings/standard-hours", getStandardHoursHandler);
router2.put("/settings/standard-hours", requirePermission(SETTINGS_PERMISSION), updateStandardHoursHandler);
router2.get("/:id", getAttendanceHandler);
router2.post("/", createAttendanceHandler);
router2.patch("/:id", updateAttendanceHandler);
router2.delete("/:id", requireAdministrator, deleteAttendanceHandler);
var attendance_routes_default = router2;

// backend/src/routes/customer.routes.ts
import { Router as Router3 } from "express";

// backend/src/utils/http.ts
var PALETTE = [
  "#2563eb",
  "#7c3aed",
  "#0891b2",
  "#db2777",
  "#ea580c",
  "#059669",
  "#4f46e5",
  "#64748b"
];
function toBigIntOrNull(value) {
  if (value === null || value === void 0 || value === "") return null;
  try {
    return BigInt(String(value));
  } catch {
    return null;
  }
}
function parseId(value) {
  return toBigIntOrNull(value);
}
function money(value) {
  if (value === null || value === void 0) return 0;
  return Number(value);
}
function initialsOf(name) {
  return (name ?? "").split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]?.toUpperCase() ?? "").join("") || "??";
}
function paletteColor(seed) {
  const text = String(seed ?? "");
  let hash3 = 0;
  for (let i = 0; i < text.length; i += 1) hash3 = hash3 * 31 + text.charCodeAt(i) >>> 0;
  return PALETTE[hash3 % PALETTE.length];
}
function shiftColombo(value) {
  return new Date(value.getTime() + 5.5 * 60 * 60 * 1e3);
}
function displayDate(value) {
  if (!value) return "";
  return new Date(value).toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: "Asia/Colombo"
  });
}
function displayDateTime(value) {
  if (!value) return "";
  return new Date(value).toLocaleString("en-GB", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "Asia/Colombo"
  });
}
function dateInput(value) {
  if (!value) return "";
  const shifted = shiftColombo(new Date(value));
  return `${shifted.getUTCFullYear()}-${String(shifted.getUTCMonth() + 1).padStart(2, "0")}-${String(
    shifted.getUTCDate()
  ).padStart(2, "0")}`;
}
function isoString(value) {
  if (!value) return "";
  return new Date(value).toISOString();
}
function titleCase(value) {
  if (!value) return "";
  return value.toLowerCase().split(/[\s_]+/).filter(Boolean).map((part) => part.charAt(0).toUpperCase() + part.slice(1)).join(" ");
}
async function nextCode(modelName, field, prefix, startAt = 1) {
  const model = prisma[modelName];
  const max = await model.aggregate({ _max: { id: true } });
  let n = Math.max(Number(max?._max?.id ?? 0) + 1, startAt);
  let code = `${prefix}-${String(n).padStart(4, "0")}`;
  let existing = await model.findUnique({ where: { [field]: code } });
  while (existing) {
    n += 1;
    code = `${prefix}-${String(n).padStart(4, "0")}`;
    existing = await model.findUnique({ where: { [field]: code } });
  }
  return code;
}
async function writeAudit(req, res, action, tableName, recordId, description) {
  const authUser = res.locals.authUser;
  if (!authUser) return;
  try {
    const ip = req.ip || req.socket.remoteAddress || null;
    await prisma.audit_logs.create({
      data: {
        user_id: BigInt(authUser.id),
        action,
        table_name: tableName,
        record_id: recordId,
        description,
        ip_address: ip ? String(ip) : null
      }
    });
  } catch (error) {
    console.error(`Failed to write ${action} audit log:`, error);
  }
}
function sendError(res, error, fallback) {
  const message = error instanceof Error ? error.message : fallback;
  const status = message.toLowerCase().includes("not found") ? 404 : message.toLowerCase().includes("already") ? 409 : 400;
  res.status(status).json({ success: false, message });
}

// backend/src/services/customer.service.ts
function mapCustomer(row, stats) {
  const spent = stats?.spent ?? (row.invoices ?? []).reduce(
    (sum2, invoice) => invoice.invoice_status === "CANCELLED" ? sum2 : sum2 + money(invoice.paid_amount),
    0
  );
  const outstanding = stats?.outstanding ?? (row.invoices ?? []).reduce(
    (sum2, invoice) => invoice.invoice_status === "CANCELLED" ? sum2 : sum2 + money(invoice.balance_amount),
    0
  );
  return {
    numericId: row.id.toString(),
    id: row.customer_code,
    name: row.full_name,
    initials: initialsOf(row.full_name),
    phone: row.phone ?? "",
    altPhone: row.alt_phone ?? "",
    email: row.email ?? "",
    address: row.address ?? "",
    city: row.city ?? "",
    registered: displayDate(row.created_at),
    type: row.customer_type ?? "Individual",
    status: row.is_active ? "Active" : "Inactive",
    vehicles: stats?.vehicles ?? (row.vehicles ?? []).length,
    jobs: stats?.jobs ?? (row.repair_jobs ?? []).length,
    spent,
    outstanding,
    notes: row.notes ?? "",
    color: paletteColor(row.customer_code)
  };
}
async function listCustomers() {
  const rows = await prisma.customers.findMany({
    orderBy: { created_at: "desc" },
    take: 500,
    select: {
      id: true,
      customer_code: true,
      full_name: true,
      phone: true,
      alt_phone: true,
      email: true,
      address: true,
      city: true,
      created_at: true,
      customer_type: true,
      is_active: true,
      notes: true
    }
  });
  if (rows.length === 0) return [];
  const ids = rows.map((r) => r.id);
  const [vehicleGroups, jobGroups, invoiceRows] = await Promise.all([
    prisma.vehicles.groupBy({ by: ["customer_id"], where: { customer_id: { in: ids } }, _count: { _all: true } }),
    prisma.repair_jobs.groupBy({ by: ["customer_id"], where: { customer_id: { in: ids } }, _count: { _all: true } }),
    prisma.invoices.findMany({
      where: { customer_id: { in: ids }, invoice_status: { not: "CANCELLED" } },
      select: { customer_id: true, paid_amount: true, balance_amount: true }
    })
  ]);
  const vehicles = new Map(vehicleGroups.filter((g) => g.customer_id !== null).map((g) => [g.customer_id.toString(), Number(g._count._all ?? 0)]));
  const jobs = new Map(jobGroups.filter((g) => g.customer_id !== null).map((g) => [g.customer_id.toString(), Number(g._count._all ?? 0)]));
  const totals2 = /* @__PURE__ */ new Map();
  for (const inv of invoiceRows) {
    if (!inv.customer_id) continue;
    const key = inv.customer_id.toString();
    const prev = totals2.get(key) ?? { spent: 0, outstanding: 0 };
    prev.spent += money(inv.paid_amount);
    prev.outstanding += money(inv.balance_amount);
    totals2.set(key, prev);
  }
  return rows.map((row) => {
    const key = row.id.toString();
    const t = totals2.get(key);
    return mapCustomer(row, {
      vehicles: vehicles.get(key) ?? 0,
      jobs: jobs.get(key) ?? 0,
      spent: t?.spent ?? 0,
      outstanding: t?.outstanding ?? 0
    });
  });
}
async function getCustomer(id) {
  const row = await prisma.customers.findUnique({
    where: { id },
    include: {
      vehicles: { select: { id: true } },
      repair_jobs: { select: { id: true } },
      invoices: { select: { paid_amount: true, balance_amount: true, invoice_status: true } }
    }
  });
  return row ? mapCustomer(row) : null;
}
async function getCustomerDetail(id) {
  const row = await prisma.customers.findUnique({
    where: { id },
    include: {
      vehicles: { include: { vehicle_types: true } },
      repair_jobs: {
        include: { vehicles: true },
        orderBy: { created_at: "desc" }
      },
      invoices: { orderBy: { invoice_date: "desc" } },
      payments: {
        include: { payment_allocations: { include: { invoices: true } } },
        orderBy: { payment_date: "desc" }
      }
    }
  });
  if (!row) return null;
  const base = mapCustomer(row);
  const vehicles = (row.vehicles ?? []).map((vehicle) => {
    const jobs = (row.repair_jobs ?? []).filter(
      (job) => job.vehicle_id?.toString() === vehicle.id.toString()
    );
    const lastJob = jobs[0];
    return {
      id: vehicle.id.toString(),
      reg: vehicle.registration_number,
      vehicle: [vehicle.make, vehicle.model].filter(Boolean).join(" ") || "Vehicle",
      year: vehicle.year ? String(vehicle.year) : "",
      type: vehicle.vehicle_types?.type_name ?? "Vehicle",
      color: vehicle.colour ?? "",
      mileage: vehicle.mileage != null ? `${vehicle.mileage.toLocaleString()} km` : "",
      jobs: jobs.length,
      lastVisit: lastJob ? displayDate(lastJob.created_at) : "\u2014"
    };
  });
  const repairHistory = (row.repair_jobs ?? []).map((job) => ({
    id: job.job_code,
    numericId: job.id.toString(),
    vehicle: job.vehicle_number,
    date: displayDate(job.created_at),
    service: job.description ?? job.complaint ?? "Repair job",
    status: titleStatus(job.job_status),
    cost: money(job.estimated_cost)
  }));
  const invoices = (row.invoices ?? []).map((invoice) => ({
    number: invoice.invoice_code,
    numericId: invoice.id.toString(),
    date: displayDate(invoice.invoice_date),
    total: money(invoice.total_amount),
    paid: money(invoice.paid_amount),
    balance: money(invoice.balance_amount),
    status: titleStatus(invoice.invoice_status)
  }));
  const payments = (row.payments ?? []).map((payment) => ({
    date: displayDate(payment.payment_date),
    invoice: payment.payment_allocations?.[0]?.invoices?.invoice_code ?? "\u2014",
    amount: money(payment.amount),
    method: titleStatus(payment.payment_method),
    reference: payment.reference_number ?? payment.payment_code,
    status: titleStatus(payment.payment_status)
  }));
  return { ...base, vehiclesList: vehicles, repairHistory, invoices, payments };
}
function titleStatus(value) {
  if (!value) return "";
  return value.toLowerCase().split("_").map((part) => part.charAt(0).toUpperCase() + part.slice(1)).join(" ");
}
async function createCustomer(input) {
  const name = input.name?.trim();
  const phone = input.phone?.trim();
  if (!name) throw new Error("Customer name is required.");
  if (!phone) throw new Error("Customer phone number is required.");
  const created = await prisma.customers.create({
    data: {
      customer_code: await nextCode("customers", "customer_code", "CUS"),
      full_name: name,
      phone,
      alt_phone: input.altPhone?.trim() || null,
      email: input.email?.trim() || null,
      address: input.address?.trim() || null,
      city: input.city?.trim() || null,
      customer_type: input.type?.trim() || "Individual",
      is_active: input.status ? input.status !== "Inactive" : true,
      notes: input.notes?.trim() || null,
      ...input.createdAt ? { created_at: new Date(input.createdAt) } : {}
    },
    include: {
      vehicles: { select: { id: true } },
      repair_jobs: { select: { id: true } },
      invoices: { select: { paid_amount: true, balance_amount: true, invoice_status: true } }
    }
  });
  return mapCustomer(created);
}
async function updateCustomer(id, input) {
  const existing = await prisma.customers.findUnique({ where: { id } });
  if (!existing) throw new Error("Customer not found.");
  const data = { updated_at: /* @__PURE__ */ new Date() };
  if (input.name !== void 0) {
    const name = input.name.trim();
    if (!name) throw new Error("Customer name is required.");
    data.full_name = name;
  }
  if (input.phone !== void 0) {
    const phone = input.phone.trim();
    if (!phone) throw new Error("Customer phone number is required.");
    data.phone = phone;
  }
  if (input.altPhone !== void 0) data.alt_phone = input.altPhone.trim() || null;
  if (input.email !== void 0) data.email = input.email.trim() || null;
  if (input.address !== void 0) data.address = input.address.trim() || null;
  if (input.city !== void 0) data.city = input.city.trim() || null;
  if (input.type !== void 0) data.customer_type = input.type.trim() || "Individual";
  if (input.status !== void 0) data.is_active = input.status !== "Inactive";
  if (input.notes !== void 0) data.notes = input.notes.trim() || null;
  const updated = await prisma.customers.update({
    where: { id },
    data,
    include: {
      vehicles: { select: { id: true } },
      repair_jobs: { select: { id: true } },
      invoices: { select: { paid_amount: true, balance_amount: true, invoice_status: true } }
    }
  });
  return mapCustomer(updated);
}
async function deleteCustomer(id) {
  const existing = await prisma.customers.findUnique({ where: { id } });
  if (!existing) throw new Error("Customer not found.");
  const [vehicles, jobs, invoices, payments, sales] = await Promise.all([
    prisma.vehicles.count({ where: { customer_id: id } }),
    prisma.repair_jobs.count({ where: { customer_id: id } }),
    prisma.invoices.count({ where: { customer_id: id } }),
    prisma.payments.count({ where: { customer_id: id } }),
    prisma.sales.count({ where: { customer_id: id } })
  ]);
  if (vehicles || jobs || invoices || payments || sales) {
    await prisma.customers.update({
      where: { id },
      data: { is_active: false, updated_at: /* @__PURE__ */ new Date() }
    });
    return "deactivated";
  }
  await prisma.customers.delete({ where: { id } });
  return "deleted";
}

// backend/src/controllers/customer.controller.ts
function readInput(body) {
  return {
    name: typeof body.name === "string" ? body.name : void 0,
    phone: typeof body.phone === "string" ? body.phone : void 0,
    altPhone: typeof body.altPhone === "string" ? body.altPhone : void 0,
    email: typeof body.email === "string" ? body.email : void 0,
    address: typeof body.address === "string" ? body.address : void 0,
    city: typeof body.city === "string" ? body.city : void 0,
    type: typeof body.type === "string" ? body.type : void 0,
    status: typeof body.status === "string" ? body.status : void 0,
    notes: typeof body.notes === "string" ? body.notes : void 0,
    createdAt: typeof body.createdAt === "string" ? body.createdAt : void 0
  };
}
var listCustomersHandler = async (_req, res) => {
  try {
    const customers = await listCustomers();
    res.status(200).json({ success: true, data: customers, count: customers.length });
  } catch (error) {
    console.error("List customers error:", error);
    res.status(500).json({ success: false, message: "Unable to load customers." });
  }
};
var getCustomerHandler = async (req, res) => {
  try {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(400).json({ success: false, message: "Invalid customer id." });
      return;
    }
    const customer = await getCustomer(id);
    if (!customer) {
      res.status(404).json({ success: false, message: "Customer not found." });
      return;
    }
    res.status(200).json({ success: true, data: customer });
  } catch (error) {
    console.error("Get customer error:", error);
    res.status(500).json({ success: false, message: "Unable to load customer." });
  }
};
var getCustomerDetailHandler = async (req, res) => {
  try {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(400).json({ success: false, message: "Invalid customer id." });
      return;
    }
    const customer = await getCustomerDetail(id);
    if (!customer) {
      res.status(404).json({ success: false, message: "Customer not found." });
      return;
    }
    res.status(200).json({ success: true, data: customer });
  } catch (error) {
    console.error("Get customer detail error:", error);
    res.status(500).json({ success: false, message: "Unable to load customer details." });
  }
};
var createCustomerHandler = async (req, res) => {
  try {
    const customer = await createCustomer(readInput(req.body ?? {}));
    await writeAudit(
      req,
      res,
      "CREATE_CUSTOMER",
      "customers",
      BigInt(customer.numericId),
      `Created customer ${customer.id} (${customer.name})`
    );
    res.status(201).json({ success: true, message: "Customer created successfully.", data: customer });
  } catch (error) {
    sendError(res, error, "Unable to create customer.");
  }
};
var updateCustomerHandler = async (req, res) => {
  try {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(400).json({ success: false, message: "Invalid customer id." });
      return;
    }
    const customer = await updateCustomer(id, readInput(req.body ?? {}));
    await writeAudit(
      req,
      res,
      "UPDATE_CUSTOMER",
      "customers",
      id,
      `Updated customer ${customer.id} (${customer.name})`
    );
    res.status(200).json({ success: true, message: "Customer updated successfully.", data: customer });
  } catch (error) {
    sendError(res, error, "Unable to update customer.");
  }
};
var deleteCustomerHandler = async (req, res) => {
  try {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(400).json({ success: false, message: "Invalid customer id." });
      return;
    }
    const existing = await getCustomer(id);
    if (!existing) {
      res.status(404).json({ success: false, message: "Customer not found." });
      return;
    }
    const outcome = await deleteCustomer(id);
    const deactivated = outcome === "deactivated";
    await writeAudit(
      req,
      res,
      deactivated ? "DEACTIVATE_CUSTOMER" : "DELETE_CUSTOMER",
      "customers",
      id,
      `${deactivated ? "Deactivated" : "Removed"} customer ${existing.id} (${existing.name})`
    );
    res.status(200).json({
      success: true,
      deactivated,
      message: deactivated ? "Customer deactivated because related records exist." : "Customer removed."
    });
  } catch (error) {
    sendError(res, error, "Unable to remove customer.");
  }
};

// backend/src/middleware/role.middleware.ts
function requireRole(...roles) {
  return (_req, res, next) => {
    const authUser = res.locals.authUser;
    if (!authUser || !Array.isArray(authUser.roles) || !authUser.roles.some((role) => roles.includes(role))) {
      res.status(403).json({
        success: false,
        message: "Forbidden: You do not have permission to perform this action."
      });
      return;
    }
    next();
  };
}

// backend/src/routes/customer.routes.ts
var router3 = Router3();
router3.use(requireAuth, requirePermission(CUSTOMERS_PERMISSION));
router3.get("/", listCustomersHandler);
router3.get("/:id/detail", getCustomerDetailHandler);
router3.get("/:id", getCustomerHandler);
router3.post("/", createCustomerHandler);
router3.patch("/:id", updateCustomerHandler);
router3.delete(
  "/:id",
  requireRole("Administrator", "Manager"),
  deleteCustomerHandler
);
var customer_routes_default = router3;

// backend/src/routes/dashboard.routes.ts
import { Router as Router4 } from "express";

// backend/src/services/dashboard.service.ts
var COLOMBO_OFFSET_MS = 5.5 * 60 * 60 * 1e3;
var ACTIVE_JOB_STATUSES = [
  "RECEIVED",
  "INSPECTION",
  "WAITING_FOR_APPROVAL",
  "IN_PROGRESS",
  "WAITING_FOR_PARTS",
  "QUALITY_CHECK"
];
var STATUS_META = {
  RECEIVED: { label: "Received", color: "#3b82f6" },
  INSPECTION: { label: "Inspection", color: "#8b5cf6" },
  WAITING_FOR_APPROVAL: { label: "Waiting for Approval", color: "#f59e0b" },
  IN_PROGRESS: { label: "In Progress", color: "#2563eb" },
  WAITING_FOR_PARTS: { label: "Waiting for Parts", color: "#ef4444" },
  QUALITY_CHECK: { label: "Quality Check", color: "#0ea5e9" },
  COMPLETED: { label: "Completed", color: "#10b981" },
  DELIVERED: { label: "Delivered", color: "#64748b" },
  CANCELLED: { label: "Cancelled", color: "#94a3b8" }
};
var STATUS_ORDER = Object.keys(STATUS_META);
function colomboNow() {
  return new Date(Date.now() + COLOMBO_OFFSET_MS);
}
function startOfColomboDay(from = /* @__PURE__ */ new Date()) {
  const shifted = new Date(from.getTime() + COLOMBO_OFFSET_MS);
  return new Date(
    Date.UTC(shifted.getUTCFullYear(), shifted.getUTCMonth(), shifted.getUTCDate()) - COLOMBO_OFFSET_MS
  );
}
function addDays(value, days) {
  return new Date(value.getTime() + days * 24 * 60 * 60 * 1e3);
}
function addMonths(value, months) {
  const shifted = new Date(value.getTime() + COLOMBO_OFFSET_MS);
  return new Date(
    Date.UTC(shifted.getUTCFullYear(), shifted.getUTCMonth() + months, 1) - COLOMBO_OFFSET_MS
  );
}
var MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
function dayMonthLabel(value) {
  const shifted = new Date(value.getTime() + COLOMBO_OFFSET_MS);
  return `${shifted.getUTCDate()} ${MONTHS[shifted.getUTCMonth()]}`;
}
function monthLabel(value) {
  const shifted = new Date(value.getTime() + COLOMBO_OFFSET_MS);
  return MONTHS[shifted.getUTCMonth()];
}
function colomboDayOfWeek(value) {
  return new Date(value.getTime() + COLOMBO_OFFSET_MS).getUTCDay();
}
function buildBuckets(period) {
  const today = startOfColomboDay();
  if (period === "Daily") {
    return Array.from({ length: 7 }, (_, index) => {
      const start = addDays(today, index - 6);
      return { label: dayMonthLabel(start), start, end: addDays(start, 1) };
    });
  }
  if (period === "Weekly") {
    const todayDow = colomboDayOfWeek(today);
    const mondayThisWeek = addDays(today, -((todayDow + 6) % 7));
    return Array.from({ length: 7 }, (_, index) => {
      const start = addDays(mondayThisWeek, (index - 6) * 7);
      return { label: dayMonthLabel(start), start, end: addDays(start, 7) };
    });
  }
  const thisMonth = addMonths(colomboNow(), 0);
  return Array.from({ length: 6 }, (_, index) => {
    const start = addMonths(thisMonth, index - 5);
    return { label: monthLabel(start), start, end: addMonths(start, 1) };
  });
}
function round2(value) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}
function initialsOf2(name) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]?.toUpperCase() ?? "").join("") || "??";
}
function invoiceStatusLabel(status) {
  switch (status) {
    case "PAID":
      return "Paid";
    case "PARTIAL":
      return "Partial";
    case "CANCELLED":
      return "Cancelled";
    case "UNPAID":
    default:
      return "Pending";
  }
}
async function getDashboard() {
  const todayStart = startOfColomboDay();
  const tomorrowStart = addDays(todayStart, 1);
  const yesterdayStart = addDays(todayStart, -1);
  const earliestBucketStart = buildBuckets("Monthly")[0].start;
  const [
    revenueInvoices,
    pendingAggregate,
    pendingCount,
    jobStatusGroups,
    jobsCreatedToday,
    jobsCreatedYesterday,
    dueToday,
    recentJobRows,
    partRows,
    recentInvoiceRows
  ] = await Promise.all([
    // Invoice totals over the widest chart window; also used for today's
    // revenue and the daily/weekly/monthly buckets.
    prisma.invoices.findMany({
      where: {
        invoice_date: { gte: earliestBucketStart },
        invoice_status: { not: "CANCELLED" }
      },
      select: { invoice_date: true, total_amount: true },
      orderBy: { invoice_date: "asc" }
    }),
    prisma.invoices.aggregate({
      where: { invoice_status: { in: ["UNPAID", "PARTIAL"] } },
      _sum: { balance_amount: true }
    }),
    prisma.invoices.count({ where: { invoice_status: { in: ["UNPAID", "PARTIAL"] } } }),
    prisma.repair_jobs.groupBy({
      by: ["job_status"],
      _count: { _all: true }
    }),
    prisma.repair_jobs.count({
      where: { created_at: { gte: todayStart, lt: tomorrowStart } }
    }),
    prisma.repair_jobs.count({
      where: { created_at: { gte: yesterdayStart, lt: todayStart } }
    }),
    prisma.repair_jobs.count({
      where: {
        job_status: { in: ACTIVE_JOB_STATUSES },
        estimated_completion: { gte: todayStart, lt: tomorrowStart }
      }
    }),
    prisma.repair_jobs.findMany({
      orderBy: { created_at: "desc" },
      take: 6,
      select: {
        id: true,
        job_code: true,
        vehicle_number: true,
        job_status: true,
        estimated_cost: true,
        created_at: true,
        customers: { select: { full_name: true, phone: true } },
        vehicles: { select: { make: true, model: true } },
        mechanic: { select: { full_name: true } },
        repair_job_parts: { select: { subtotal: true, stock_status: true } },
        repair_job_labour: { select: { subtotal: true } }
      }
    }),
    prisma.parts.findMany({
      where: { is_active: true },
      select: {
        id: true,
        part_code: true,
        part_name: true,
        minimum_stock: true,
        part_stock: { select: { condition_type: true, quantity: true } }
      },
      orderBy: { part_name: "asc" }
    }),
    // Do not include customers: imported invoices can reference deleted
    // customers and MongoDB Prisma throws on an inconsistent required relation.
    prisma.invoices.findMany({
      orderBy: { invoice_date: "desc" },
      take: 6,
      select: {
        id: true,
        invoice_code: true,
        customer_id: true,
        invoice_date: true,
        total_amount: true,
        paid_amount: true,
        invoice_status: true
      }
    })
  ]);
  const recentCustomerIds = Array.from(
    new Set(
      recentInvoiceRows.map((invoice) => invoice.customer_id?.toString()).filter((id) => Boolean(id))
    )
  );
  const recentCustomers = recentCustomerIds.length ? await prisma.customers.findMany({
    where: { id: { in: recentCustomerIds.map((id) => BigInt(id)) } },
    select: { id: true, full_name: true }
  }) : [];
  const dashboardCustomerNames = new Map(
    recentCustomers.map((c) => [c.id.toString(), c.full_name])
  );
  const revenue = {
    Daily: { labels: [], values: [], total: 0 },
    Weekly: { labels: [], values: [], total: 0 },
    Monthly: { labels: [], values: [], total: 0 }
  };
  ["Daily", "Weekly", "Monthly"].forEach((period) => {
    const buckets = buildBuckets(period);
    const values = buckets.map(() => 0);
    for (const invoice of revenueInvoices) {
      const date = new Date(invoice.invoice_date).getTime();
      for (let index = 0; index < buckets.length; index += 1) {
        const bucket = buckets[index];
        if (date >= bucket.start.getTime() && date < bucket.end.getTime()) {
          values[index] += money(invoice.total_amount);
          break;
        }
      }
    }
    const rounded = values.map((value) => round2(value));
    revenue[period] = {
      labels: buckets.map((bucket) => bucket.label),
      values: rounded,
      total: round2(rounded.reduce((sum2, value) => sum2 + value, 0))
    };
  });
  const todayRevenue = round2(
    revenueInvoices.filter((invoice) => {
      const date = new Date(invoice.invoice_date).getTime();
      return date >= todayStart.getTime() && date < tomorrowStart.getTime();
    }).reduce((sum2, invoice) => sum2 + money(invoice.total_amount), 0)
  );
  const yesterdayRevenue = round2(
    revenueInvoices.filter((invoice) => {
      const date = new Date(invoice.invoice_date).getTime();
      return date >= yesterdayStart.getTime() && date < todayStart.getTime();
    }).reduce((sum2, invoice) => sum2 + money(invoice.total_amount), 0)
  );
  const todayInvoices = revenueInvoices.filter((invoice) => {
    const date = new Date(invoice.invoice_date).getTime();
    return date >= todayStart.getTime() && date < tomorrowStart.getTime();
  }).length;
  const statusCounts = /* @__PURE__ */ new Map();
  for (const group of jobStatusGroups) {
    statusCounts.set(String(group.job_status), Number(group._count._all ?? 0));
  }
  const statusItems = STATUS_ORDER.filter(
    (code) => (statusCounts.get(code) ?? 0) > 0
  ).map((code) => ({
    label: STATUS_META[code].label,
    count: statusCounts.get(code) ?? 0,
    color: STATUS_META[code].color
  }));
  const totalJobs = Array.from(statusCounts.values()).reduce((sum2, value) => sum2 + value, 0);
  const activeJobs = ACTIVE_JOB_STATUSES.reduce(
    (sum2, code) => sum2 + (statusCounts.get(code) ?? 0),
    0
  );
  const recentJobs = recentJobRows.map((job) => {
    const customer = job.customers;
    const vehicle = job.vehicles;
    const mechanic = job.mechanic;
    const partsTotal = (job.repair_job_parts ?? []).filter((part) => part.stock_status !== "RETURNED").reduce((sum2, part) => sum2 + money(part.subtotal), 0);
    const labourTotal = (job.repair_job_labour ?? []).reduce(
      (sum2, labour) => sum2 + money(labour.subtotal),
      0
    );
    const estimated = money(job.estimated_cost);
    const statusCode = String(job.job_status ?? "RECEIVED");
    const customerName = customer?.full_name ?? "Walk-in Customer";
    return {
      id: job.job_code,
      numericId: job.id.toString(),
      customer: customerName,
      phone: customer?.phone ?? "",
      vehicle: job.vehicle_number,
      type: vehicle ? [vehicle.make, vehicle.model].filter(Boolean).join(" ") || job.vehicle_number : job.vehicle_number,
      mechanic: mechanic?.full_name ?? "Unassigned",
      initials: initialsOf2(mechanic?.full_name ?? "??"),
      status: STATUS_META[statusCode]?.label ?? statusCode,
      statusCode,
      cost: round2(estimated > 0 ? estimated : partsTotal + labourTotal),
      createdAt: new Date(job.created_at).toISOString()
    };
  });
  const lowStockAll = [];
  let lowStockItems = 0;
  let outOfStockItems = 0;
  for (const part of partRows) {
    const stocks = part.part_stock ?? [];
    const minimum = Number(part.minimum_stock ?? 0);
    for (const stock of stocks) {
      const quantity = Number(stock.quantity ?? 0);
      if (quantity > minimum) continue;
      if (quantity <= 0) outOfStockItems += 1;
      else lowStockItems += 1;
      lowStockAll.push({
        id: `${part.id}-${stock.condition_type}`,
        part: part.part_name,
        code: part.part_code,
        condition: stock.condition_type === "RECONDITIONED" ? "Reconditioned" : "New",
        quantity,
        minimum
      });
    }
  }
  lowStockAll.sort((a, b) => a.quantity - b.quantity);
  const transactions = recentInvoiceRows.map((invoice) => ({
    id: invoice.invoice_code,
    numericId: invoice.id.toString(),
    invoice: invoice.invoice_code,
    customer: dashboardCustomerNames.get(invoice.customer_id?.toString()) ?? "Walk-in Customer",
    date: displayDate(invoice.invoice_date),
    amount: money(invoice.total_amount),
    paid: money(invoice.paid_amount),
    status: invoiceStatusLabel(invoice.invoice_status)
  }));
  const revenueChangePct = yesterdayRevenue > 0 ? round2((todayRevenue - yesterdayRevenue) / yesterdayRevenue * 100) : null;
  return {
    generatedAt: (/* @__PURE__ */ new Date()).toISOString(),
    summary: {
      todayRevenue,
      yesterdayRevenue,
      revenueChangePct,
      pendingPayments: round2(money(pendingAggregate._sum.balance_amount)),
      pendingInvoices: pendingCount,
      activeJobs,
      activeDueToday: dueToday,
      // Finished work: completed jobs plus those already handed over.
      completedJobs: (statusCounts.get("COMPLETED") ?? 0) + (statusCounts.get("DELIVERED") ?? 0),
      // Completed but not yet delivered to the customer.
      completedAwaitingDelivery: statusCounts.get("COMPLETED") ?? 0,
      vehiclesToday: jobsCreatedToday,
      vehiclesYesterday: jobsCreatedYesterday,
      lowStockItems,
      outOfStockItems,
      todayInvoices
    },
    revenue,
    jobStatus: {
      total: totalJobs,
      active: activeJobs,
      items: statusItems
    },
    recentJobs,
    lowStock: lowStockAll.slice(0, 5),
    transactions
  };
}

// backend/src/controllers/dashboard.controller.ts
function canSee(user, permissionKey) {
  if ((user.roles ?? []).includes("Administrator")) return true;
  return (user.permissions ?? []).includes(permissionKey);
}
var EMPTY_CHART = { labels: [], values: [], total: 0 };
var dashboardCache = null;
var DASHBOARD_CACHE_MS = 15e3;
var getDashboardHandler = async (_req, res) => {
  try {
    const user = res.locals.authUser ?? {
      id: "",
      roles: [],
      permissions: []
    };
    const now = Date.now();
    const data = dashboardCache && now - dashboardCache.at < DASHBOARD_CACHE_MS ? dashboardCache.data : await getDashboard();
    if (!dashboardCache || now - dashboardCache.at >= DASHBOARD_CACHE_MS) {
      dashboardCache = { at: now, data };
    }
    const canRevenue = canSee(user, "sales.view") || canSee(user, "reports.view");
    const canPayments = canSee(user, "payments.view") || canSee(user, "sales.view");
    const canJobs = canSee(user, "repairs.view");
    const canInventory = canSee(user, "inventory.view");
    const canVehicles = canSee(user, "vehicles.view");
    const payload = {
      ...data,
      summary: {
        ...data.summary,
        ...canRevenue ? {} : { todayRevenue: 0, yesterdayRevenue: 0, revenueChangePct: null, todayInvoices: 0 },
        ...canPayments ? {} : { pendingPayments: 0, pendingInvoices: 0 },
        ...canJobs ? {} : { activeJobs: 0, activeDueToday: 0, completedJobs: 0, completedAwaitingDelivery: 0 },
        ...canVehicles ? {} : { vehiclesToday: 0, vehiclesYesterday: 0 },
        ...canInventory ? {} : { lowStockItems: 0, outOfStockItems: 0 }
      },
      revenue: canRevenue ? data.revenue : { Daily: EMPTY_CHART, Weekly: EMPTY_CHART, Monthly: EMPTY_CHART },
      jobStatus: canJobs ? data.jobStatus : { total: 0, active: 0, items: [] },
      recentJobs: canJobs ? data.recentJobs : [],
      lowStock: canInventory ? data.lowStock : [],
      transactions: canPayments ? data.transactions : []
    };
    res.status(200).json({ success: true, data: payload });
  } catch (error) {
    console.error("Dashboard summary error:", error);
    res.status(500).json({ success: false, message: "Unable to load dashboard data." });
  }
};

// backend/src/routes/dashboard.routes.ts
var router4 = Router4();
router4.use(requireAuth);
router4.get("/", getDashboardHandler);
var dashboard_routes_default = router4;

// backend/src/routes/employee.routes.ts
import { Router as Router5 } from "express";

// backend/src/services/employee.service.ts
var DESIGNATIONS = [
  "Administrator",
  "Manager",
  "Cashier",
  "Mechanic",
  "Storekeeper",
  "Other"
];
function mapDesignation(value) {
  if (!value) return "Other";
  const match = DESIGNATIONS.find((d) => d.toLowerCase() === value.trim().toLowerCase());
  return match ?? "Other";
}
function displayDate2(value) {
  if (!value) return "";
  return new Date(value).toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: "Asia/Colombo"
  });
}
function mapEmployee(row) {
  return {
    numericId: row.id.toString(),
    id: row.employee_code,
    fullName: row.full_name ?? "",
    phone: row.phone ?? "",
    designation: mapDesignation(row.position),
    status: row.is_active ? "Active" : "Inactive",
    userId: row.user_id ? row.user_id.toString() : null,
    userName: row.users?.full_name ?? "",
    userUsername: row.users?.username ?? "",
    createdDate: displayDate2(row.created_at),
    createdAt: row.created_at ? new Date(row.created_at).toISOString() : ""
  };
}
var include = { users: { select: { id: true, full_name: true, username: true, user_roles: { include: { roles: true } } } } };
function normalizeName(value) {
  const name = String(value ?? "").trim();
  if (!name) throw new Error("Full name is required.");
  return name;
}
function normalizePhone(value) {
  const phone = String(value ?? "").trim();
  if (!phone) throw new Error("Phone number is required.");
  return phone;
}
function normalizeDesignation(value) {
  return mapDesignation(String(value ?? ""));
}
function normalizeStatus(value) {
  return String(value ?? "Active").trim().toLowerCase() !== "inactive";
}
async function resolveUserId(value) {
  const raw2 = String(value ?? "").trim();
  if (!raw2) return null;
  const id = parseId(raw2);
  if (!id) throw new Error("Invalid linked user account.");
  const user = await prisma.users.findUnique({ where: { id }, select: { id: true } });
  if (!user) throw new Error("Linked user account not found.");
  return id;
}
async function ensureEmployeesForUsers() {
  const users = await prisma.users.findMany({
    select: {
      id: true,
      full_name: true,
      phone: true,
      is_active: true,
      user_roles: { include: { roles: { select: { role_name: true } } }, take: 1 },
      employees: { select: { id: true }, take: 1 }
    }
  });
  for (const user of users) {
    if (user.employees.length > 0) continue;
    const roleName = user.user_roles[0]?.roles?.role_name ?? "Other";
    const code = await nextCode("employees", "employee_code", "EMP");
    await prisma.employees.create({
      data: {
        employee_code: code,
        full_name: user.full_name || user.id.toString(),
        phone: user.phone ?? null,
        position: mapDesignation(roleName),
        is_active: Boolean(user.is_active),
        user_id: user.id
      }
    });
  }
}
async function listEmployees() {
  await ensureEmployeesForUsers();
  const rows = await prisma.employees.findMany({ include, orderBy: [{ is_active: "desc" }, { full_name: "asc" }] });
  return rows.map(mapEmployee);
}
async function getEmployeeById(value) {
  const id = parseId(value);
  if (!id) return null;
  const row = await prisma.employees.findUnique({ where: { id }, include });
  return row ? mapEmployee(row) : null;
}
async function createEmployee(input) {
  const fullName = normalizeName(input.fullName ?? input.name);
  const phone = normalizePhone(input.phone);
  const designation = normalizeDesignation(input.designation ?? input.position);
  const isActive = normalizeStatus(input.status);
  const userId = await resolveUserId(input.userId);
  if (userId) {
    const linked = await prisma.employees.findFirst({ where: { user_id: userId }, select: { id: true, employee_code: true } });
    if (linked) throw new Error(`Selected user account is already linked to employee ${linked.employee_code}.`);
  }
  const code = await nextCode("employees", "employee_code", "EMP");
  const row = await prisma.employees.create({
    data: {
      employee_code: code,
      full_name: fullName,
      phone,
      position: designation,
      is_active: isActive,
      user_id: userId,
      email: String(input.email ?? "").trim() || null,
      address: String(input.address ?? "").trim() || null,
      department: String(input.department ?? "").trim() || null
    },
    include
  });
  return mapEmployee(row);
}
async function updateEmployee(value, input) {
  const id = parseId(value);
  if (!id) throw new Error("Invalid employee id.");
  const existing = await prisma.employees.findUnique({ where: { id } });
  if (!existing) throw new Error("Employee not found.");
  const fullName = normalizeName(input.fullName ?? input.name ?? existing.full_name);
  const phone = normalizePhone(input.phone ?? existing.phone);
  const designation = normalizeDesignation(input.designation ?? input.position ?? existing.position);
  const isActive = input.status !== void 0 ? normalizeStatus(input.status) : Boolean(existing.is_active);
  const userId = input.userId !== void 0 ? await resolveUserId(input.userId) : existing.user_id;
  if (userId) {
    const linked = await prisma.employees.findFirst({ where: { user_id: userId, NOT: { id } }, select: { id: true, employee_code: true } });
    if (linked) throw new Error(`Selected user account is already linked to employee ${linked.employee_code}.`);
  }
  const row = await prisma.employees.update({
    where: { id },
    data: {
      full_name: fullName,
      phone,
      position: designation,
      is_active: isActive,
      user_id: userId,
      updated_at: /* @__PURE__ */ new Date()
    },
    include
  });
  return mapEmployee(row);
}
async function setEmployeeStatus(value, active) {
  const id = parseId(value);
  if (!id) throw new Error("Invalid employee id.");
  const existing = await prisma.employees.findUnique({ where: { id } });
  if (!existing) throw new Error("Employee not found.");
  const row = await prisma.employees.update({ where: { id }, data: { is_active: active, updated_at: /* @__PURE__ */ new Date() }, include });
  return mapEmployee(row);
}
async function listLinkableUsers() {
  const rows = await prisma.users.findMany({
    where: { is_active: true },
    select: { id: true, full_name: true, username: true, user_roles: { include: { roles: { select: { role_name: true } } } } },
    orderBy: { full_name: "asc" }
  });
  return rows.map((u) => ({
    id: u.id.toString(),
    name: u.full_name,
    username: u.username,
    role: u.user_roles[0]?.roles?.role_name ?? "User"
  }));
}

// backend/src/controllers/employee.controller.ts
var listEmployeesHandler = async (_req, res) => {
  try {
    const data = await listEmployees();
    res.status(200).json({ success: true, data, count: data.length });
  } catch (error) {
    console.error("List employees error:", error);
    res.status(500).json({ success: false, message: "Unable to load employees." });
  }
};
var getEmployeeHandler = async (req, res) => {
  try {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(400).json({ success: false, message: "Invalid employee id." });
      return;
    }
    const data = await getEmployeeById(id);
    if (!data) {
      res.status(404).json({ success: false, message: "Employee not found." });
      return;
    }
    res.status(200).json({ success: true, data });
  } catch (error) {
    console.error("Get employee error:", error);
    res.status(500).json({ success: false, message: "Unable to load employee." });
  }
};
var listLinkableUsersHandler = async (_req, res) => {
  try {
    const data = await listLinkableUsers();
    res.status(200).json({ success: true, data, count: data.length });
  } catch (error) {
    console.error("List linkable users error:", error);
    res.status(500).json({ success: false, message: "Unable to load users." });
  }
};
var createEmployeeHandler = async (req, res) => {
  try {
    const data = await createEmployee(req.body ?? {});
    await writeAudit(req, res, "CREATE_EMPLOYEE", "employees", BigInt(data.numericId), `Created employee ${data.id} (${data.fullName})`);
    res.status(201).json({ success: true, message: "Employee created successfully.", data });
  } catch (error) {
    sendError(res, error, "Unable to create employee.");
  }
};
var updateEmployeeHandler = async (req, res) => {
  try {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(400).json({ success: false, message: "Invalid employee id." });
      return;
    }
    const data = await updateEmployee(id, req.body ?? {});
    await writeAudit(req, res, "UPDATE_EMPLOYEE", "employees", id, `Updated employee ${data.id} (${data.fullName})`);
    res.status(200).json({ success: true, message: "Employee updated successfully.", data });
  } catch (error) {
    sendError(res, error, "Unable to update employee.");
  }
};
var setEmployeeStatusHandler = async (req, res) => {
  try {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(400).json({ success: false, message: "Invalid employee id." });
      return;
    }
    const active = Boolean((req.body ?? {}).active);
    const data = await setEmployeeStatus(id, active);
    await writeAudit(req, res, active ? "ACTIVATE_EMPLOYEE" : "DEACTIVATE_EMPLOYEE", "employees", id, `${active ? "Activated" : "Deactivated"} employee ${data.id}`);
    res.status(200).json({ success: true, message: `Employee ${active ? "activated" : "deactivated"} successfully.`, data });
  } catch (error) {
    sendError(res, error, "Unable to update employee status.");
  }
};

// backend/src/routes/employee.routes.ts
var router5 = Router5();
router5.use(requireAuth, requirePermission(EMPLOYEE_LIST_PERMISSION));
router5.get("/linkable-users", listLinkableUsersHandler);
router5.get("/", listEmployeesHandler);
router5.get("/:id", getEmployeeHandler);
router5.post("/", createEmployeeHandler);
router5.put("/:id", updateEmployeeHandler);
router5.patch("/:id/status", setEmployeeStatusHandler);
var employee_routes_default = router5;

// backend/src/routes/expense.routes.ts
import { Router as Router6 } from "express";

// backend/src/services/expense.service.ts
var SRI_LANKA_TIME_ZONE = "Asia/Colombo";
var DEFAULT_CATEGORIES = [
  "Rent",
  "Electricity",
  "Water",
  "Salaries",
  "Tools",
  "Maintenance",
  "Transport",
  "Meals",
  "Other"
];
function todayInSriLanka(now = /* @__PURE__ */ new Date()) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: SRI_LANKA_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).format(now);
}
function parseDateOnly(value) {
  const text = String(value ?? "").trim();
  if (!text) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(text);
  if (match) {
    return new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  }
  const parsed = new Date(text);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}
function toDateOnly(value) {
  if (!value) return "";
  if (typeof value === "string") return value.slice(0, 10);
  return value.toISOString().slice(0, 10);
}
function money2(value, label = "Amount") {
  const n = Number(value ?? 0);
  if (!Number.isFinite(n) || n < 0) throw new Error(`${label} cannot be negative.`);
  return Math.round(n * 100) / 100;
}
function normalizeMethod(value) {
  const raw2 = String(value ?? "CASH").trim().toUpperCase().replace(/[\s-]+/g, "_");
  if (raw2 === "BANK" || raw2 === "BANKTRANSFER") return "BANK_TRANSFER";
  if (raw2 === "CASH" || raw2 === "CARD" || raw2 === "BANK_TRANSFER" || raw2 === "CHEQUE" || raw2 === "OTHER") return raw2;
  return "OTHER";
}
function methodLabel(value) {
  switch (String(value ?? "").toUpperCase()) {
    case "CARD":
      return "Card";
    case "BANK_TRANSFER":
      return "Bank Transfer";
    case "CHEQUE":
      return "Cheque";
    case "OTHER":
      return "Other";
    case "CASH":
    default:
      return "Cash";
  }
}
function normalizeStatus2(value) {
  return String(value ?? "PAID").trim().toUpperCase() === "PENDING" ? "PENDING" : "PAID";
}
function statusLabel(value) {
  return String(value ?? "").toUpperCase() === "PENDING" ? "Pending" : "Paid";
}
async function ensureDefaultCategories() {
  for (const name of DEFAULT_CATEGORIES) {
    await prisma.expense_categories.upsert({
      where: { category_name: name },
      update: {},
      create: { category_name: name }
    });
  }
}
async function resolveCategory(input) {
  const idRaw = String(input.categoryId ?? "").trim();
  if (idRaw) {
    const id = parseId(idRaw);
    if (id) {
      const byId = await prisma.expense_categories.findUnique({ where: { id } });
      if (byId) return byId;
    }
  }
  const name = String(input.category ?? input.categoryName ?? "").trim();
  if (!name) throw new Error("Expense category is required.");
  const existing = await prisma.expense_categories.findFirst({ where: { category_name: name } });
  if (existing) return existing;
  return prisma.expense_categories.create({ data: { category_name: name } });
}
function mapExpense(row) {
  return {
    numericId: row.id.toString(),
    id: row.expense_code,
    code: row.expense_code,
    date: toDateOnly(row.expense_date),
    description: row.description ?? "",
    categoryId: row.category_id?.toString() ?? "",
    category: row.expense_categories?.category_name ?? "",
    amount: Number(row.amount ?? 0),
    method: row.payment_method,
    methodLabel: methodLabel(row.payment_method),
    paidTo: row.paid_to ?? "",
    reference: row.reference_number ?? "",
    status: row.expense_status ?? "PAID",
    statusLabel: statusLabel(row.expense_status),
    receipt: row.receipt ?? "",
    notes: row.notes ?? "",
    createdBy: row.users?.full_name ?? "",
    createdAt: row.created_at ? new Date(row.created_at).toISOString() : ""
  };
}
var include2 = { expense_categories: true, users: { select: { full_name: true } } };
async function listExpenses() {
  await ensureDefaultCategories();
  const rows = await prisma.expenses.findMany({ include: include2, orderBy: [{ expense_date: "desc" }, { id: "desc" }] });
  return rows.map(mapExpense);
}
async function listExpenseCategories() {
  await ensureDefaultCategories();
  const rows = await prisma.expense_categories.findMany({ orderBy: { category_name: "asc" } });
  return rows.map((r) => ({ id: r.id.toString(), name: r.category_name }));
}
async function createExpense(input, userId) {
  await ensureDefaultCategories();
  const category = await resolveCategory(input);
  const description = String(input.description ?? "").trim();
  if (!description) throw new Error("Description is required.");
  const amount = money2(input.amount, "Amount");
  if (amount <= 0) throw new Error("Amount must be greater than zero.");
  const paidTo = String(input.paidTo ?? "").trim();
  if (!paidTo) throw new Error("Paid To is required.");
  const expenseDate = parseDateOnly(input.date) ?? parseDateOnly(todayInSriLanka());
  const code = await nextCode("expenses", "expense_code", "EXP");
  const row = await prisma.expenses.create({
    data: {
      expense_code: code,
      category_id: category.id,
      expense_date: expenseDate,
      description,
      amount,
      payment_method: normalizeMethod(input.method),
      paid_to: paidTo,
      expense_status: normalizeStatus2(input.status),
      receipt: String(input.receipt ?? "").trim() || null,
      reference_number: String(input.reference ?? "").trim() || null,
      notes: String(input.notes ?? "").trim() || null,
      created_by: userId ?? null
    },
    include: include2
  });
  return mapExpense(row);
}
async function updateExpense(id, input) {
  const existing = await prisma.expenses.findUnique({ where: { id } });
  if (!existing) throw new Error("Expense not found.");
  await ensureDefaultCategories();
  const category = await resolveCategory(input.category !== void 0 || input.categoryId !== void 0 ? input : { categoryId: existing.category_id.toString() });
  const description = String(input.description ?? existing.description ?? "").trim();
  if (!description) throw new Error("Description is required.");
  const amount = money2(input.amount ?? existing.amount, "Amount");
  if (amount <= 0) throw new Error("Amount must be greater than zero.");
  const paidTo = String(input.paidTo ?? existing.paid_to ?? "").trim();
  if (!paidTo) throw new Error("Paid To is required.");
  const expenseDate = parseDateOnly(input.date) ?? existing.expense_date;
  const row = await prisma.expenses.update({
    where: { id },
    data: {
      category_id: category.id,
      expense_date: expenseDate,
      description,
      amount,
      payment_method: normalizeMethod(input.method ?? existing.payment_method),
      paid_to: paidTo,
      expense_status: normalizeStatus2(input.status ?? existing.expense_status),
      receipt: String(input.receipt ?? existing.receipt ?? "").trim() || null,
      reference_number: String(input.reference ?? existing.reference_number ?? "").trim() || null,
      notes: String(input.notes ?? existing.notes ?? "").trim() || null
    },
    include: include2
  });
  return mapExpense(row);
}
async function deleteExpense(id) {
  const existing = await prisma.expenses.findUnique({ where: { id }, include: include2 });
  if (!existing) throw new Error("Expense not found.");
  await prisma.expenses.delete({ where: { id } });
  return mapExpense(existing);
}

// backend/src/controllers/expense.controller.ts
var listExpensesHandler = async (_req, res) => {
  try {
    const data = await listExpenses();
    res.status(200).json({ success: true, data, count: data.length });
  } catch (error) {
    console.error("List expenses error:", error);
    res.status(500).json({ success: false, message: "Unable to load expenses." });
  }
};
var listExpenseCategoriesHandler = async (_req, res) => {
  try {
    const data = await listExpenseCategories();
    res.status(200).json({ success: true, data, count: data.length });
  } catch (error) {
    console.error("List expense categories error:", error);
    res.status(500).json({ success: false, message: "Unable to load expense categories." });
  }
};
var createExpenseHandler = async (req, res) => {
  try {
    const authUser = res.locals.authUser;
    const userId = authUser ? BigInt(authUser.id) : void 0;
    const data = await createExpense(req.body ?? {}, userId);
    await writeAudit(req, res, "CREATE_EXPENSE", "expenses", BigInt(data.numericId), `Created expense ${data.id} (${data.category})`);
    res.status(201).json({ success: true, message: "Expense added successfully.", data });
  } catch (error) {
    sendError(res, error, "Unable to save expense.");
  }
};
var updateExpenseHandler = async (req, res) => {
  try {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(400).json({ success: false, message: "Invalid expense id." });
      return;
    }
    const data = await updateExpense(id, req.body ?? {});
    await writeAudit(req, res, "UPDATE_EXPENSE", "expenses", id, `Updated expense ${data.id}`);
    res.status(200).json({ success: true, message: "Expense updated successfully.", data });
  } catch (error) {
    sendError(res, error, "Unable to update expense.");
  }
};
var deleteExpenseHandler = async (req, res) => {
  try {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(400).json({ success: false, message: "Invalid expense id." });
      return;
    }
    const data = await deleteExpense(id);
    await writeAudit(req, res, "DELETE_EXPENSE", "expenses", id, `Deleted expense ${data.id}`);
    res.status(200).json({ success: true, message: "Expense deleted successfully.", data });
  } catch (error) {
    sendError(res, error, "Unable to delete expense.");
  }
};

// backend/src/routes/expense.routes.ts
var router6 = Router6();
router6.use(requireAuth, requirePermission(EXPENSES_PERMISSION));
router6.get("/categories", listExpenseCategoriesHandler);
router6.get("/", listExpensesHandler);
router6.post("/", createExpenseHandler);
router6.patch("/:id", updateExpenseHandler);
router6.delete("/:id", deleteExpenseHandler);
var expense_routes_default = router6;

// backend/src/routes/inventory.routes.ts
import { Router as Router7 } from "express";

// backend/src/services/stock.service.ts
function toCondition(value) {
  const raw2 = String(value ?? "").trim().toUpperCase().replace(/[\s-]+/g, "_");
  if (raw2 === "NEW" || raw2 === "BRAND_NEW") return "BRAND_NEW";
  if (raw2 === "RECON" || raw2 === "RECONDITIONED") return "RECONDITIONED";
  throw new Error("Stock condition must be BRAND_NEW or RECONDITIONED.");
}
function conditionLabel(value) {
  return value === "RECONDITIONED" ? "Reconditioned" : "Brand New";
}
function toPositiveInt(value, field) {
  const n = Number(value);
  if (!Number.isInteger(n) || n <= 0) throw new Error(`${field} must be a positive whole number.`);
  return n;
}
function toNonNegativeInt(value, field) {
  const n = Number(value);
  if (!Number.isInteger(n) || n < 0) throw new Error(`${field} must be a non-negative whole number.`);
  return n;
}
function toMoney(value, field = "Amount") {
  const n = Number(value ?? 0);
  if (!Number.isFinite(n) || n < 0) throw new Error(`${field} must be a valid non-negative number.`);
  return Math.round(n * 100) / 100;
}
async function nextCode2(tx, table, field, prefix) {
  const model = tx[table];
  const max = await model.aggregate({ _max: { id: true } });
  let n = Number(max?._max?.id ?? 0) + 1;
  for (; ; ) {
    const code = `${prefix}-${String(n).padStart(4, "0")}`;
    const existing = await model.findUnique({ where: { [field]: code } });
    if (!existing) return code;
    n += 1;
  }
}
async function applyStockDelta(opts) {
  const { tx, partId, condition, delta, movementType, referenceType, referenceId, reason, userId, rackNumber } = opts;
  if (!Number.isInteger(delta) || delta === 0) throw new Error("Stock change must be a non-zero whole number.");
  let row = await tx.part_stock.findUnique({
    where: { part_id_condition_type: { part_id: partId, condition_type: condition } }
  });
  if (!row) {
    try {
      row = await tx.part_stock.create({
        data: { part_id: partId, condition_type: condition, quantity: 0, rack_number: rackNumber ?? null }
      });
    } catch {
      row = await tx.part_stock.findUnique({
        where: { part_id_condition_type: { part_id: partId, condition_type: condition } }
      });
    }
  }
  if (!row) throw new Error("Unable to load stock row.");
  const locked = await tx.part_stock.findUnique({
    where: { id: row.id },
    select: { quantity: true }
  });
  const current = Number(locked?.quantity ?? row.quantity);
  const next = current + delta;
  if (next < 0) {
    const part = await tx.parts.findUnique({ where: { id: partId }, select: { part_code: true, part_name: true } });
    throw new Error(
      `Insufficient ${condition === "BRAND_NEW" ? "brand new" : "reconditioned"} stock for ${part?.part_name ?? "part"} (${part?.part_code ?? partId}). Available: ${current}, requested change: ${delta}.`
    );
  }
  await tx.part_stock.update({
    where: { id: row.id },
    data: { quantity: next, ...rackNumber ? { rack_number: rackNumber } : {} }
  });
  const movementCode = await nextCode2(tx, "stock_movements", "movement_code", "STM");
  await tx.stock_movements.create({
    data: {
      movement_code: movementCode,
      part_id: partId,
      condition_type: condition,
      movement_type: movementType,
      quantity_change: delta,
      previous_quantity: current,
      new_quantity: next,
      reference_type: referenceType,
      reference_id: referenceId,
      reason: reason ?? null,
      created_by: userId ?? null
    }
  });
  return { previous: current, next, movementCode };
}
function mapStockStatus(quantity, minimum, active) {
  if (!active) return "Inactive";
  if (quantity <= 0) return "Out of Stock";
  if (quantity <= minimum) return "Low Stock";
  return "In Stock";
}

// backend/src/services/inventory.service.ts
function mapPart(row) {
  const stocks = row.part_stock ?? [];
  const newStock = stocks.find((s) => s.condition_type === "BRAND_NEW");
  const reconStock = stocks.find((s) => s.condition_type === "RECONDITIONED");
  const newQty = Number(newStock?.quantity ?? 0);
  const reconQty = Number(reconStock?.quantity ?? 0);
  const totalQty = newQty + reconQty;
  return {
    numericId: row.id.toString(),
    id: row.part_code,
    code: row.part_code,
    name: row.part_name,
    category: row.category ?? "",
    brand: row.brand ?? "",
    description: row.description ?? "",
    sellingPrice: Number(row.selling_price ?? 0),
    purchasePrice: Number(row.purchase_price ?? 0),
    minimumStock: Number(row.minimum_stock ?? 0),
    active: Boolean(row.is_active),
    supplierId: row.supplier_id ? row.supplier_id.toString() : null,
    supplierName: row.supplier?.supplier_name ?? "",
    newQty,
    reconQty,
    newRack: newStock?.rack_number ?? "",
    reconRack: reconStock?.rack_number ?? "",
    totalQty,
    availableQty: totalQty,
    stockStatus: mapStockStatus(totalQty, Number(row.minimum_stock ?? 0), Boolean(row.is_active))
  };
}
var partSelect = {
  id: true,
  part_code: true,
  part_name: true,
  category: true,
  brand: true,
  description: true,
  selling_price: true,
  purchase_price: true,
  minimum_stock: true,
  is_active: true,
  supplier_id: true,
  supplier: { select: { supplier_name: true } },
  part_stock: { select: { condition_type: true, quantity: true, rack_number: true } }
};
async function listParts(opts = {}) {
  const where = {};
  if (opts.activeOnly) where.is_active = true;
  if (opts.search?.trim()) {
    const q = opts.search.trim();
    where.OR = [
      { part_code: { contains: q } },
      { part_name: { contains: q } },
      { category: { contains: q } },
      { brand: { contains: q } }
    ];
  }
  const rows = await prisma.parts.findMany({ where, select: partSelect, orderBy: { part_name: "asc" }, take: 1e3 });
  return rows.map(mapPart);
}
async function getPartById(id) {
  const row = await prisma.parts.findUnique({ where: { id }, select: partSelect });
  return row ? mapPart(row) : null;
}
async function createPart(input, userId) {
  const name = String(input.name ?? "").trim();
  if (!name) throw new Error("Part name is required.");
  const codeInput = String(input.code ?? "").trim();
  const partCode = codeInput || await nextCode2(prisma, "parts", "part_code", "PRT");
  const code = codeInput || await (async () => {
    const max = await prisma.parts.aggregate({ _max: { id: true } });
    let n = Number(max?._max?.id ?? 0) + 1;
    for (; ; ) {
      const c = `PRT-${String(n).padStart(4, "0")}`;
      const exists = await prisma.parts.findUnique({ where: { part_code: c } });
      if (!exists) return c;
      n++;
    }
  })();
  const existing = await prisma.parts.findUnique({ where: { part_code: code } });
  if (existing) throw new Error(`Part code ${code} already exists.`);
  const purchasePrice = toMoney(input.purchasePrice ?? 0, "Purchase price");
  const sellingPrice = toMoney(input.sellingPrice ?? 0, "Selling price");
  const minimumStock = toNonNegativeInt(input.minimumStock ?? 0, "Minimum stock");
  const openingQty = toNonNegativeInt(input.openingQty ?? 0, "Opening quantity");
  const condition = input.condition ? toCondition(input.condition) : null;
  const rackNo = String(input.rackNo ?? "").trim() || null;
  const supplierId = input.supplierId ? BigInt(String(input.supplierId)) : null;
  const created = await prisma.$transaction(async (tx) => {
    const part = await tx.parts.create({
      data: {
        part_code: code,
        part_name: name,
        category: String(input.category ?? "").trim() || null,
        brand: String(input.brand ?? "").trim() || null,
        description: String(input.description ?? "").trim() || null,
        purchase_price: purchasePrice,
        selling_price: sellingPrice,
        minimum_stock: minimumStock,
        supplier_id: supplierId,
        is_active: input.active === false ? false : true
      }
    });
    await tx.part_stock.createMany({
      data: [
        { part_id: part.id, condition_type: "BRAND_NEW", quantity: 0, rack_number: input.newRack ? String(input.newRack) : rackNo && condition === "BRAND_NEW" ? rackNo : null },
        { part_id: part.id, condition_type: "RECONDITIONED", quantity: 0, rack_number: input.reconRack ? String(input.reconRack) : rackNo && condition === "RECONDITIONED" ? rackNo : null }
      ]
    });
    if (openingQty > 0 && condition) {
      await applyStockDelta({
        tx,
        partId: part.id,
        condition,
        delta: openingQty,
        movementType: "ADJUSTMENT_IN",
        referenceType: "PART_OPENING_STOCK",
        referenceId: part.id,
        reason: "Opening stock",
        userId: userId ?? null,
        rackNumber: rackNo
      });
    } else if (rackNo && condition) {
      await tx.part_stock.update({
        where: { part_id_condition_type: { part_id: part.id, condition_type: condition } },
        data: { rack_number: rackNo }
      });
    }
    return part;
  });
  return getPartById(created.id);
}
async function updatePart(id, input) {
  const existing = await prisma.parts.findUnique({ where: { id } });
  if (!existing) throw new Error("Part not found.");
  const data = { updated_at: /* @__PURE__ */ new Date() };
  if (input.name !== void 0) {
    const name = String(input.name).trim();
    if (!name) throw new Error("Part name is required.");
    data.part_name = name;
  }
  if (input.category !== void 0) data.category = String(input.category).trim() || null;
  if (input.brand !== void 0) data.brand = String(input.brand).trim() || null;
  if (input.description !== void 0) data.description = String(input.description).trim() || null;
  if (input.purchasePrice !== void 0) data.purchase_price = toMoney(input.purchasePrice, "Purchase price");
  if (input.sellingPrice !== void 0) data.selling_price = toMoney(input.sellingPrice, "Selling price");
  if (input.minimumStock !== void 0) data.minimum_stock = toNonNegativeInt(input.minimumStock, "Minimum stock");
  if (input.supplierId !== void 0) data.supplier_id = input.supplierId ? BigInt(String(input.supplierId)) : null;
  if (input.active !== void 0) data.is_active = Boolean(input.active);
  await prisma.$transaction(async (tx) => {
    await tx.parts.update({ where: { id }, data });
    if (input.newRack !== void 0) {
      await tx.part_stock.upsert({
        where: { part_id_condition_type: { part_id: id, condition_type: "BRAND_NEW" } },
        update: { rack_number: String(input.newRack || "") || null },
        create: { part_id: id, condition_type: "BRAND_NEW", quantity: 0, rack_number: String(input.newRack || "") || null }
      });
    }
    if (input.reconRack !== void 0) {
      await tx.part_stock.upsert({
        where: { part_id_condition_type: { part_id: id, condition_type: "RECONDITIONED" } },
        update: { rack_number: String(input.reconRack || "") || null },
        create: { part_id: id, condition_type: "RECONDITIONED", quantity: 0, rack_number: String(input.reconRack || "") || null }
      });
    }
  });
  return getPartById(id);
}
var recentAdjustmentRequests = /* @__PURE__ */ new Map();
async function adjustStock(input, userId) {
  const partId = BigInt(String(input.partId ?? ""));
  const condition = toCondition(input.condition);
  const direction = String(input.direction ?? "").toUpperCase();
  const quantity = toPositiveInt(input.quantity, "Adjustment quantity");
  const reason = String(input.reason ?? "").trim() || "Manual stock adjustment";
  const notes = String(input.notes ?? "").trim();
  const requestId = String(input.requestId ?? "").trim();
  const normalizedDirection = ["INCREASE", "STOCK_INCREASE", "IN", "ADD"].includes(direction) ? "INCREASE" : ["DECREASE", "STOCK_DECREASE", "OUT", "REMOVE"].includes(direction) ? "DECREASE" : "";
  if (!normalizedDirection) {
    throw new Error("Adjustment direction must be INCREASE or DECREASE.");
  }
  if (requestId) {
    const cached = recentAdjustmentRequests.get(requestId);
    if (cached && Date.now() - cached.at < 6e4) return cached.result;
  }
  const delta = normalizedDirection === "DECREASE" ? -quantity : quantity;
  const movementType = delta > 0 ? "ADJUSTMENT_IN" : "ADJUSTMENT_OUT";
  const result = await prisma.$transaction(async (tx) => {
    const part = await tx.parts.findUnique({ where: { id: partId } });
    if (!part) throw new Error("Part not found.");
    if (!part.is_active) throw new Error("Inactive parts cannot be adjusted.");
    const max = await tx.stock_adjustments.aggregate({ _max: { id: true } });
    let n = Number(max?._max?.id ?? 0) + 1;
    let code = `ADJ-${String(n).padStart(4, "0")}`;
    while (await tx.stock_adjustments.findUnique({ where: { adjustment_code: code } })) {
      n++;
      code = `ADJ-${String(n).padStart(4, "0")}`;
    }
    const adjustment = await tx.stock_adjustments.create({
      data: {
        adjustment_code: code,
        adjustment_date: /* @__PURE__ */ new Date(),
        reason,
        notes: notes || null,
        created_by: userId ?? null
      }
    });
    const movement = await applyStockDelta({
      tx,
      partId,
      condition,
      delta,
      movementType,
      referenceType: "STOCK_ADJUSTMENT",
      referenceId: adjustment.id,
      reason: notes ? `${reason} - ${notes}` : reason,
      userId: userId ?? null
    });
    await tx.stock_adjustment_items.create({
      data: {
        adjustment_id: adjustment.id,
        part_id: partId,
        condition_type: condition,
        previous_quantity: movement.previous,
        adjustment_type: delta > 0 ? "INCREASE" : "DECREASE",
        adjustment_quantity: quantity,
        new_quantity: movement.next
      }
    });
    return { adjustmentId: adjustment.id.toString(), code, ...movement };
  });
  if (requestId) {
    recentAdjustmentRequests.set(requestId, { at: Date.now(), result });
    if (recentAdjustmentRequests.size > 500) {
      const cutoff = Date.now() - 6e4;
      for (const [key, entry] of recentAdjustmentRequests) {
        if (entry.at < cutoff) recentAdjustmentRequests.delete(key);
      }
    }
  }
  return result;
}
async function listSupplierOptions() {
  const rows = await prisma.suppliers.findMany({
    where: { is_active: true },
    orderBy: { supplier_name: "asc" }
  });
  return rows.map((s) => ({
    id: s.id.toString(),
    code: s.supplier_code,
    name: s.supplier_name,
    phone: s.phone ?? ""
  }));
}
async function listStockMovements(opts = {}) {
  const rows = await prisma.stock_movements.findMany({
    where: opts.partId ? { part_id: opts.partId } : void 0,
    include: {
      parts: { select: { part_code: true, part_name: true } },
      users: { select: { full_name: true, username: true } }
    },
    orderBy: [{ created_at: "desc" }, { id: "desc" }],
    take: Math.min(opts.limit ?? 200, 500)
  });
  return rows.map((m) => ({
    id: m.id.toString(),
    code: m.movement_code,
    partId: m.part_id.toString(),
    partCode: m.parts?.part_code ?? "",
    partName: m.parts?.part_name ?? "",
    condition: m.condition_type,
    conditionLabel: conditionLabel(m.condition_type),
    movementType: m.movement_type,
    quantityChange: m.quantity_change,
    previousQuantity: m.previous_quantity,
    newQuantity: m.new_quantity,
    referenceType: m.reference_type ?? "",
    referenceId: m.reference_id ? m.reference_id.toString() : "",
    reason: m.reason ?? "",
    createdBy: m.users?.full_name ?? m.users?.username ?? "System",
    createdAt: m.created_at.toISOString()
  }));
}

// backend/src/controllers/inventory.controller.ts
var listPartsHandler = async (req, res) => {
  try {
    const data = await listParts({
      search: typeof req.query.search === "string" ? req.query.search : void 0,
      activeOnly: req.query.active === "true"
    });
    res.status(200).json({ success: true, data, count: data.length });
  } catch (error) {
    console.error("List parts error:", error);
    res.status(500).json({ success: false, message: "Unable to load inventory parts." });
  }
};
var getPartHandler = async (req, res) => {
  try {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(400).json({ success: false, message: "Invalid part id." });
      return;
    }
    const data = await getPartById(id);
    if (!data) {
      res.status(404).json({ success: false, message: "Part not found." });
      return;
    }
    res.status(200).json({ success: true, data });
  } catch (error) {
    console.error("Get part error:", error);
    res.status(500).json({ success: false, message: "Unable to load part." });
  }
};
var createPartHandler = async (req, res) => {
  try {
    const authUser = res.locals.authUser;
    const userId = authUser ? BigInt(authUser.id) : void 0;
    const data = await createPart(req.body ?? {}, userId);
    if (data) await writeAudit(req, res, "CREATE_PART", "parts", BigInt(data.numericId), `Created part ${data.code} (${data.name})`);
    res.status(201).json({ success: true, message: "Part created successfully.", data });
  } catch (error) {
    sendError(res, error, "Unable to create part.");
  }
};
var updatePartHandler = async (req, res) => {
  try {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(400).json({ success: false, message: "Invalid part id." });
      return;
    }
    const data = await updatePart(id, req.body ?? {});
    if (data) await writeAudit(req, res, "UPDATE_PART", "parts", id, `Updated part ${data.code} (${data.name})`);
    res.status(200).json({ success: true, message: "Part updated successfully.", data });
  } catch (error) {
    sendError(res, error, "Unable to update part.");
  }
};
var adjustStockHandler = async (req, res) => {
  try {
    const authUser = res.locals.authUser;
    const userId = authUser ? BigInt(authUser.id) : void 0;
    const result = await adjustStock(req.body ?? {}, userId);
    await writeAudit(req, res, "STOCK_ADJUSTMENT", "stock_adjustments", BigInt(result.adjustmentId), `Stock adjusted ${result.code}`);
    res.status(201).json({ success: true, message: "Stock adjusted successfully.", data: result });
  } catch (error) {
    sendError(res, error, "Unable to adjust stock.");
  }
};
var listSupplierOptionsHandler = async (_req, res) => {
  try {
    const data = await listSupplierOptions();
    res.status(200).json({ success: true, data, count: data.length });
  } catch (error) {
    console.error("List inventory suppliers error:", error);
    res.status(500).json({ success: false, message: "Unable to load suppliers." });
  }
};
var listStockMovementsHandler = async (req, res) => {
  try {
    const rawPartId = typeof req.query.partId === "string" && req.query.partId ? req.query.partId : "";
    const partId = rawPartId ? parseId(rawPartId) : void 0;
    if (rawPartId && !partId) {
      res.status(400).json({ success: false, message: "Invalid part id." });
      return;
    }
    const limit = req.query.limit ? Number(req.query.limit) : void 0;
    const data = await listStockMovements({ partId: partId ?? void 0, limit });
    res.status(200).json({ success: true, data, count: data.length });
  } catch (error) {
    console.error("List stock movements error:", error);
    res.status(500).json({ success: false, message: "Unable to load stock movements." });
  }
};

// backend/src/routes/inventory.routes.ts
var router7 = Router7();
router7.use(requireAuth, requirePermission(INVENTORY_PERMISSION));
router7.get("/suppliers", listSupplierOptionsHandler);
router7.get("/parts", listPartsHandler);
router7.get("/parts/:id", getPartHandler);
router7.post("/parts", createPartHandler);
router7.patch("/parts/:id", updatePartHandler);
router7.post("/adjustments", adjustStockHandler);
router7.get("/movements", listStockMovementsHandler);
var inventory_routes_default = router7;

// backend/src/routes/payment.routes.ts
import { Router as Router8 } from "express";

// backend/src/services/repairInvoice.service.ts
function round22(n) {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}
async function nextInvoiceCode(tx) {
  const max = await tx.invoices.aggregate({ _max: { id: true } });
  let n = Number(max?._max?.id ?? 0) + 1;
  for (; ; ) {
    const code = `INV-${String(n).padStart(4, "0")}`;
    const existing = await tx.invoices.findUnique({ where: { invoice_code: code } });
    if (!existing) return code;
    n += 1;
  }
}
function computeInvoiceStatus(total, paid, current) {
  if (current === "CANCELLED") return "CANCELLED";
  const t = round22(total);
  const p = round22(paid);
  if (p <= 0) return "UNPAID";
  if (p + 1e-4 >= t) return "PAID";
  return "PARTIAL";
}
async function syncRepairJobInvoice(tx, repairJobId, userId, options = {}) {
  const job = await tx.repair_jobs.findUnique({
    where: { id: repairJobId },
    include: {
      customers: true,
      vehicles: true,
      repair_job_parts: { include: { parts: true } },
      repair_job_labour: true
    }
  });
  if (!job) throw new Error("Repair job not found.");
  if (!job.customer_id) {
    return null;
  }
  let invoice = await tx.invoices.findFirst({
    where: { repair_job_id: repairJobId },
    orderBy: { id: "asc" }
  });
  if (invoice && (invoice.invoice_status === "PAID" || invoice.invoice_status === "CANCELLED") && !options.allowLocked) {
    return { invoice, locked: true };
  }
  if (!invoice) {
    const code = await nextInvoiceCode(tx);
    invoice = await tx.invoices.create({
      data: {
        invoice_code: code,
        customer_id: job.customer_id,
        repair_job_id: repairJobId,
        sale_id: null,
        invoice_type: "Repair Invoice",
        vehicle_number: job.vehicle_number ?? job.vehicles?.registration_number ?? null,
        payment_method: null,
        invoice_date: /* @__PURE__ */ new Date(),
        due_date: null,
        subtotal: 0,
        discount: 0,
        additional_charges: 0,
        total_amount: 0,
        paid_amount: 0,
        balance_amount: 0,
        invoice_status: "UNPAID",
        notes: `Auto-synced from repair job ${job.job_code}`,
        created_by: userId ?? null
      }
    });
  }
  await tx.invoice_items.deleteMany({ where: { invoice_id: invoice.id, item_type: "PART" } });
  const billableParts = (job.repair_job_parts ?? []).filter(
    (p) => p.stock_status !== "RETURNED"
  );
  for (const p of billableParts) {
    const qty = Number(p.quantity ?? 0);
    const unit = Number(p.unit_price ?? 0);
    const subtotal2 = round22(qty * unit);
    const conditionLabel2 = p.condition_type === "RECONDITIONED" ? "Reconditioned" : "Brand New";
    const name = p.parts?.part_name ?? "Part";
    const code = p.parts?.part_code ? ` (${p.parts.part_code})` : "";
    await tx.invoice_items.create({
      data: {
        invoice_id: invoice.id,
        part_id: p.part_id,
        description: `${name}${code} [${conditionLabel2}]`,
        item_type: "PART",
        quantity: qty,
        unit_price: unit,
        subtotal: subtotal2
      }
    });
  }
  await tx.invoice_items.deleteMany({ where: { invoice_id: invoice.id, item_type: "LABOUR" } });
  for (const l of job.repair_job_labour ?? []) {
    const qty = Number(l.quantity ?? 0);
    const unit = Number(l.unit_price ?? 0);
    await tx.invoice_items.create({
      data: {
        invoice_id: invoice.id,
        part_id: null,
        description: l.description,
        item_type: "LABOUR",
        quantity: qty,
        unit_price: unit,
        subtotal: round22(qty * unit)
      }
    });
  }
  const allItems = await tx.invoice_items.findMany({ where: { invoice_id: invoice.id } });
  const subtotal = round22(allItems.reduce((s, it) => s + Number(it.subtotal ?? 0), 0));
  const discount = round22(Number(invoice.discount ?? 0));
  const additional = round22(Number(invoice.additional_charges ?? 0));
  const total = round22(Math.max(0, subtotal - discount + additional));
  const paid = round22(Number(invoice.paid_amount ?? 0));
  const balance = round22(Math.max(0, total - paid));
  const status = computeInvoiceStatus(total, paid, invoice.invoice_status);
  invoice = await tx.invoices.update({
    where: { id: invoice.id },
    data: {
      subtotal,
      discount,
      additional_charges: additional,
      total_amount: total,
      paid_amount: paid,
      balance_amount: balance,
      invoice_status: status,
      vehicle_number: job.vehicle_number ?? job.vehicles?.registration_number ?? invoice.vehicle_number
      // keep notes/payment_method/due_date as-is
    }
  });
  return { invoice, locked: false };
}
function isLockedInvoice(status) {
  return status === "PAID" || status === "CANCELLED";
}
function isManagerOrAdmin(roles) {
  return Array.isArray(roles) && roles.some((role) => ["Administrator", "Manager"].includes(role));
}
async function updateRepairJobInvoice(repairJobId, input, userId, actorRoles) {
  return prisma.$transaction(async (tx) => {
    const existing = await tx.invoices.findFirst({
      where: { repair_job_id: repairJobId },
      orderBy: { id: "asc" }
    });
    const locked = isLockedInvoice(existing?.invoice_status);
    if (locked && !isManagerOrAdmin(actorRoles)) {
      throw new Error("This repair invoice is finalized. Only an Administrator/Manager can amend it.");
    }
    const synced = await syncRepairJobInvoice(tx, repairJobId, userId ?? null, {
      allowLocked: locked
    });
    let invoice = synced?.invoice ?? null;
    if (!invoice) throw new Error("Repair invoice could not be created for this job.");
    const items = await tx.invoice_items.findMany({ where: { invoice_id: invoice.id } });
    const subtotal = round22(items.reduce((sum2, item) => sum2 + Number(item.subtotal ?? 0), 0));
    const discount = input.discount !== void 0 ? round22(Math.max(0, Number(input.discount) || 0)) : round22(Number(invoice.discount ?? 0));
    const additional = input.additionalCharges !== void 0 ? round22(Math.max(0, Number(input.additionalCharges) || 0)) : round22(Number(invoice.additional_charges ?? 0));
    const total = round22(Math.max(0, subtotal - discount + additional));
    const paid = round22(Number(invoice.paid_amount ?? 0));
    const balance = round22(Math.max(0, total - paid));
    const status = computeInvoiceStatus(total, paid, invoice.invoice_status);
    invoice = await tx.invoices.update({
      where: { id: invoice.id },
      data: {
        subtotal,
        discount,
        additional_charges: additional,
        total_amount: total,
        paid_amount: paid,
        balance_amount: balance,
        invoice_status: status,
        ...input.notes !== void 0 ? { notes: input.notes?.trim() || null } : {}
      }
    });
    return invoice;
  });
}

// backend/src/services/payment.service.ts
var PAYMENT_METHODS = ["CASH", "CARD", "BANK_TRANSFER", "CHEQUE", "OTHER"];
var paymentInclude = {
  customers: true,
  users: { select: { full_name: true } },
  payment_allocations: {
    include: { invoices: { include: { customers: true } } },
    orderBy: { id: "asc" }
  }
};
var invoiceGapInclude = {
  customers: true,
  payment_allocations: { select: { allocated_amount: true } }
};
var SRI_LANKA_TIME_ZONE2 = "Asia/Colombo";
function round23(value) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}
function sriLankaDateKey(value) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: SRI_LANKA_TIME_ZONE2,
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).format(new Date(value));
}
function todayInSriLanka2() {
  return sriLankaDateKey(/* @__PURE__ */ new Date());
}
function parseDateOnly2(value) {
  const text = String(value ?? "").trim();
  if (!text) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(text);
  if (match) {
    return new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  }
  const parsed = new Date(text);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}
function normalizePaymentMethod(value) {
  const raw2 = String(value ?? "CASH").trim().toUpperCase().replace(/[\s-]+/g, "_");
  if (raw2 === "BANK" || raw2 === "BANKTRANSFER") return "BANK_TRANSFER";
  return PAYMENT_METHODS.includes(raw2) ? raw2 : "CASH";
}
function paymentMethodCode(value) {
  const raw2 = String(value ?? "CASH").trim().toUpperCase().replace(/[\s-]+/g, "_");
  if (raw2 === "BANK" || raw2 === "BANKTRANSFER") return "BANK_TRANSFER";
  if (PAYMENT_METHODS.includes(raw2)) return raw2;
  throw new Error("Payment method must be Cash, Card, Bank Transfer, Cheque or Other.");
}
function paymentMethodLabel(value) {
  switch (String(value ?? "").toUpperCase()) {
    case "CARD":
      return "Card";
    case "BANK_TRANSFER":
      return "Bank Transfer";
    case "CHEQUE":
      return "Cheque";
    case "OTHER":
      return "Other";
    case "CASH":
    default:
      return "Cash";
  }
}
function paymentStatusLabel(value) {
  switch (String(value ?? "").toUpperCase()) {
    case "PENDING":
      return "Pending";
    case "REVERSED":
      return "Reversed";
    case "COMPLETED":
    default:
      return "Completed";
  }
}
function invoiceStatusLabel2(value) {
  switch (String(value ?? "").toUpperCase()) {
    case "PAID":
      return "Paid";
    case "PARTIAL":
      return "Partially Paid";
    case "CANCELLED":
      return "Cancelled";
    case "UNPAID":
    default:
      return "Unpaid";
  }
}
function invoiceTypeLabel(row) {
  if (!row) return "";
  if (row.sale_id || String(row.invoice_type ?? "").toLowerCase() === "direct sale") {
    return "Direct Sale";
  }
  if (row.repair_job_id || String(row.invoice_type ?? "").toLowerCase().includes("repair")) {
    return "Repair Invoice";
  }
  return row.invoice_type ? String(row.invoice_type) : "Invoice";
}
function paymentTypeLabel(code) {
  return code === "FULL" ? "Full Payment" : "Partial Payment";
}
function resolvePaymentType(invoice, allocations) {
  if (!invoice || !allocations.length) {
    return { prefix: "PARTIAL", amount: 0 };
  }
  const amount = money(allocations.reduce((sum2, row) => sum2 + money(row.allocated_amount), 0));
  const total = money(invoice.total_amount);
  return { prefix: amount + 1e-3 >= total ? "FULL" : "PARTIAL", amount };
}
function mapInvoice(row) {
  if (!row) return null;
  const total = money(row.total_amount);
  const paid = money(row.paid_amount);
  return {
    numericId: row.id.toString(),
    id: row.invoice_code,
    code: row.invoice_code,
    customerId: row.customer_id.toString(),
    customer: row.customers?.full_name ?? "Walk-in Customer",
    phone: row.customers?.phone ?? "",
    vehicle: row.vehicle_number ?? "",
    date: displayDate(row.invoice_date),
    dateInput: dateInput(row.invoice_date),
    dueDate: row.due_date ? dateInput(row.due_date) : "",
    total,
    paid,
    balance: money(row.balance_amount),
    status: row.invoice_status,
    statusLabel: invoiceStatusLabel2(row.invoice_status),
    type: invoiceTypeLabel(row),
    typeLabel: invoiceTypeLabel(row)
  };
}
function mapPayment(row) {
  const allocations = row.payment_allocations ?? [];
  const primary = allocations[0]?.invoices ?? null;
  const { prefix } = resolvePaymentType(primary, allocations);
  return {
    numericId: row.id.toString(),
    id: row.payment_code,
    date: displayDate(row.payment_date),
    dateInput: dateInput(row.payment_date),
    dateTime: displayDateTime(row.payment_date),
    createdAt: isoString(row.payment_date),
    customerId: row.customer_id.toString(),
    customer: row.customers?.full_name ?? "Walk-in Customer",
    phone: row.customers?.phone ?? "",
    method: row.payment_method,
    methodLabel: paymentMethodLabel(row.payment_method),
    amount: money(row.amount),
    reference: row.reference_number ?? "",
    status: row.payment_status,
    statusLabel: paymentStatusLabel(row.payment_status),
    notes: row.notes ?? "",
    receivedBy: row.users?.full_name ?? "",
    paymentType: prefix,
    paymentTypeLabel: paymentTypeLabel(prefix),
    invoiceId: primary ? primary.id.toString() : "",
    invoice: primary?.invoice_code ?? "",
    invoiceType: primary ? invoiceTypeLabel(primary) : "",
    invoiceTotal: money(primary?.total_amount),
    invoicePaid: money(primary?.paid_amount),
    invoiceBalance: money(primary?.balance_amount),
    invoiceStatus: primary?.invoice_status ?? "",
    invoiceStatusLabel: primary ? invoiceStatusLabel2(primary.invoice_status) : "",
    invoices: allocations.map((allocation) => {
      const invoice = mapInvoice(allocation.invoices);
      return invoice ? { ...invoice, allocatedAmount: money(allocation.allocated_amount) } : null;
    }).filter(Boolean)
  };
}
function mapInvoiceGapPayment(invoice, amount) {
  const total = money(invoice.total_amount);
  const paid = money(invoice.paid_amount);
  const balance = money(invoice.balance_amount);
  const method = normalizePaymentMethod(invoice.payment_method ?? "CASH");
  const type = invoiceTypeLabel(invoice);
  const prefix = amount + 1e-3 >= total ? "FULL" : "PARTIAL";
  const receivedAt = invoice.invoice_date ?? /* @__PURE__ */ new Date();
  return {
    numericId: `invoice-${invoice.id}`,
    id: invoice.invoice_code,
    date: displayDate(receivedAt),
    dateInput: dateInput(receivedAt),
    dateTime: displayDateTime(receivedAt),
    createdAt: isoString(receivedAt),
    customerId: invoice.customer_id.toString(),
    customer: invoice.customers?.full_name ?? "Walk-in Customer",
    phone: invoice.customers?.phone ?? "",
    method,
    methodLabel: paymentMethodLabel(method),
    amount: round23(amount),
    reference: invoice.invoice_code,
    status: "COMPLETED",
    statusLabel: "Completed",
    notes: type === "Direct Sale" ? "Payment collected with the direct sale invoice." : "Payment recorded with the invoice.",
    receivedBy: "",
    paymentType: prefix,
    paymentTypeLabel: paymentTypeLabel(prefix),
    invoiceId: invoice.id.toString(),
    invoice: invoice.invoice_code,
    invoiceType: type,
    invoiceTotal: total,
    invoicePaid: paid,
    invoiceBalance: balance,
    invoiceStatus: invoice.invoice_status,
    invoiceStatusLabel: invoiceStatusLabel2(invoice.invoice_status),
    invoices: [
      {
        ...mapInvoice(invoice),
        allocatedAmount: round23(amount)
      }
    ],
    isSynthetic: true,
    source: "INVOICE"
  };
}
function mapSaleGapPayment(sale) {
  const total = money(sale.total_amount);
  const paid = money(sale.paid_amount);
  const balance = money(sale.balance_amount);
  const method = "CASH";
  const prefix = paid + 1e-3 >= total ? "FULL" : "PARTIAL";
  const receivedAt = sale.sale_date ?? /* @__PURE__ */ new Date();
  return {
    numericId: `sale-${sale.id}`,
    id: sale.sale_code,
    date: displayDate(receivedAt),
    dateInput: dateInput(receivedAt),
    dateTime: displayDateTime(receivedAt),
    createdAt: isoString(receivedAt),
    customerId: sale.customer_id ? sale.customer_id.toString() : "",
    customer: sale.customers?.full_name ?? "Walk-in Customer",
    phone: sale.customers?.phone ?? "",
    method,
    methodLabel: paymentMethodLabel(method),
    amount: round23(paid),
    reference: sale.sale_code,
    status: "COMPLETED",
    statusLabel: "Completed",
    notes: "Payment collected with a walk-in direct sale.",
    receivedBy: "",
    paymentType: prefix,
    paymentTypeLabel: paymentTypeLabel(prefix),
    invoiceId: "",
    invoice: "",
    invoiceType: "Direct Sale",
    invoiceTotal: total,
    invoicePaid: paid,
    invoiceBalance: balance,
    invoiceStatus: balance <= 0 ? "PAID" : paid > 0 ? "PARTIAL" : "UNPAID",
    invoiceStatusLabel: balance <= 0 ? "Paid" : paid > 0 ? "Partially Paid" : "Unpaid",
    invoices: [],
    isSynthetic: true,
    source: "SALE"
  };
}
function sortPayments(a, b) {
  const byDate = String(b.dateInput).localeCompare(String(a.dateInput));
  if (byDate !== 0) return byDate;
  return String(b.numericId).localeCompare(String(a.numericId), void 0, { numeric: true });
}
async function loadEffectivePayments() {
  const [paymentRows, invoiceRows, saleRows] = await Promise.all([
    prisma.payments.findMany({
      include: paymentInclude,
      orderBy: [{ payment_date: "desc" }, { id: "desc" }]
    }),
    prisma.invoices.findMany({ include: invoiceGapInclude }),
    prisma.sales.findMany({
      where: { paid_amount: { gt: 0 }, customer_id: null, invoices: { none: {} } },
      include: { customers: true }
    })
  ]);
  const invoiceGaps = invoiceRows.filter((invoice) => String(invoice.invoice_status ?? "").toUpperCase() !== "CANCELLED").flatMap((invoice) => {
    const paid = money(invoice.paid_amount);
    if (paid <= 0) return [];
    const allocated = (invoice.payment_allocations ?? []).reduce(
      (sum2, allocation) => sum2 + money(allocation.allocated_amount),
      0
    );
    const gap = round23(paid - allocated);
    return gap > 9e-3 ? [mapInvoiceGapPayment(invoice, gap)] : [];
  });
  const saleGaps = saleRows.filter((sale) => String(sale.sale_status ?? "").toUpperCase() !== "CANCELLED").flatMap((sale) => {
    const paid = money(sale.paid_amount);
    return paid > 0 ? [mapSaleGapPayment(sale)] : [];
  });
  return [...paymentRows.map(mapPayment), ...invoiceGaps, ...saleGaps].sort(sortPayments);
}
async function listPayments() {
  return loadEffectivePayments();
}
async function getPaymentById(id) {
  const row = await prisma.payments.findUnique({ where: { id }, include: paymentInclude });
  return row ? mapPayment(row) : null;
}
async function listOutstandingInvoices() {
  const rows = await prisma.invoices.findMany({
    where: {
      invoice_status: { in: ["UNPAID", "PARTIAL"] },
      balance_amount: { gt: 0 }
    },
    include: { customers: true },
    orderBy: [{ invoice_date: "desc" }, { id: "desc" }]
  });
  return rows.map(mapInvoice).filter((invoice) => Boolean(invoice));
}
async function getPaymentsSummary() {
  const payments = await loadEffectivePayments();
  const invoiceRows = await prisma.invoices.findMany({
    select: { balance_amount: true, invoice_status: true }
  });
  const today = todayInSriLanka2();
  const month = today.slice(0, 7);
  const activeInvoices = invoiceRows.filter(
    (row) => String(row.invoice_status ?? "").toUpperCase() !== "CANCELLED"
  );
  let totalReceived = 0;
  let allTimeReceived = 0;
  let monthPaymentCount = 0;
  let todayCollections = 0;
  let todayCount = 0;
  let directSaleAmount = 0;
  let directSaleCount = 0;
  let partialPaymentCount = 0;
  const methodTotals = new Map(
    PAYMENT_METHODS.map((method) => [method, { amount: 0, count: 0 }])
  );
  for (const payment of payments) {
    if (String(payment.status ?? "").toUpperCase() !== "COMPLETED") continue;
    const key = payment.dateInput;
    const amount = money(payment.amount);
    const bucket = methodTotals.get(String(payment.method)) ?? { amount: 0, count: 0 };
    bucket.amount += amount;
    bucket.count += 1;
    methodTotals.set(String(payment.method), bucket);
    allTimeReceived += amount;
    if (key.startsWith(month)) {
      totalReceived += amount;
      monthPaymentCount += 1;
    }
    if (key === today) {
      todayCollections += amount;
      todayCount += 1;
    }
    if (payment.invoiceType === "Direct Sale") {
      directSaleAmount += amount;
      directSaleCount += 1;
    }
    if (payment.paymentType !== "FULL") partialPaymentCount += 1;
  }
  const outstandingInvoices = activeInvoices.filter((row) => money(row.balance_amount) > 0);
  const partialInvoices = activeInvoices.filter(
    (row) => String(row.invoice_status).toUpperCase() === "PARTIAL" && money(row.balance_amount) > 0
  );
  return {
    totalReceived: round23(totalReceived),
    allTimeReceived: round23(allTimeReceived),
    monthPaymentCount,
    outstandingAmount: round23(
      outstandingInvoices.reduce((sum2, row) => sum2 + money(row.balance_amount), 0)
    ),
    outstandingInvoiceCount: outstandingInvoices.length,
    partialInvoiceCount: partialInvoices.length,
    unpaidInvoiceCount: outstandingInvoices.length - partialInvoices.length,
    todayCollections: round23(todayCollections),
    todayCount,
    totalPayments: payments.length,
    directSaleAmount: round23(directSaleAmount),
    directSaleCount,
    partialPaymentCount,
    methods: PAYMENT_METHODS.map((method) => {
      const bucket = methodTotals.get(method) ?? { amount: 0, count: 0 };
      return {
        method,
        label: paymentMethodLabel(method),
        amount: round23(bucket.amount),
        count: bucket.count
      };
    })
  };
}
async function nextPaymentCode(tx) {
  const max = await tx.payments.aggregate({ _max: { id: true } });
  let n = Number(max?._max?.id ?? 0) + 1;
  for (; ; ) {
    const code = `PAY-${String(n).padStart(4, "0")}`;
    const existing = await tx.payments.findUnique({ where: { payment_code: code } });
    if (!existing) return code;
    n += 1;
  }
}
async function recordCustomerPayment(input, userId) {
  const rawInvoiceId = String(input.invoiceId ?? input.invoiceNumericId ?? "").trim();
  if (!rawInvoiceId) throw new Error("A valid invoice is required.");
  let invoiceId;
  try {
    invoiceId = BigInt(rawInvoiceId);
  } catch {
    throw new Error("A valid invoice is required.");
  }
  if (invoiceId <= 0n) throw new Error("A valid invoice is required.");
  const method = paymentMethodCode(input.method ?? input.paymentMethod);
  const paymentDate = parseDateOnly2(input.date) ?? /* @__PURE__ */ new Date();
  const reference = String(input.reference ?? "").trim() || null;
  const notes = String(input.notes ?? "").trim() || null;
  const paymentId = await prisma.$transaction(async (tx) => {
    const invoice = await tx.invoices.findUnique({ where: { id: invoiceId } });
    if (!invoice) throw new Error("Invoice not found.");
    if (invoice.invoice_status === "CANCELLED") {
      throw new Error("Cancelled invoices cannot receive payments.");
    }
    const total = round23(money(invoice.total_amount));
    const paid = round23(money(invoice.paid_amount));
    const balance = round23(Math.max(0, total - paid));
    if (balance <= 0) throw new Error("This invoice is already fully paid.");
    const rawAmount = input.amount === void 0 || input.amount === null || input.amount === "" ? balance : Number(input.amount);
    const amount = round23(rawAmount);
    if (!Number.isFinite(amount) || amount <= 0) {
      throw new Error("Payment amount must be greater than zero.");
    }
    if (amount > balance) {
      throw new Error(`Payment exceeds the outstanding balance (${balance.toFixed(2)}).`);
    }
    const code = await nextPaymentCode(tx);
    const payment2 = await tx.payments.create({
      data: {
        payment_code: code,
        customer_id: invoice.customer_id,
        payment_date: paymentDate,
        amount,
        payment_method: method,
        payment_status: "COMPLETED",
        reference_number: reference,
        notes,
        received_by: userId ?? null
      }
    });
    await tx.payment_allocations.create({
      data: {
        payment_id: payment2.id,
        invoice_id: invoiceId,
        allocated_amount: amount
      }
    });
    const newPaid = round23(paid + amount);
    const newBalance = round23(Math.max(0, total - newPaid));
    const status = computeInvoiceStatus(total, newPaid, invoice.invoice_status);
    await tx.invoices.update({
      where: { id: invoiceId },
      data: {
        paid_amount: newPaid,
        balance_amount: newBalance,
        invoice_status: status,
        payment_method: method
      }
    });
    return payment2.id;
  });
  const payment = await getPaymentById(paymentId);
  if (!payment) throw new Error("Payment was recorded but could not be reloaded.");
  return payment;
}

// backend/src/controllers/payment.controller.ts
var listPaymentsHandler = async (_req, res) => {
  try {
    const data = await listPayments();
    res.status(200).json({ success: true, data, count: data.length });
  } catch (error) {
    console.error("List payments error:", error);
    res.status(500).json({ success: false, message: "Unable to load payments." });
  }
};
var getPaymentsSummaryHandler = async (_req, res) => {
  try {
    const data = await getPaymentsSummary();
    res.status(200).json({ success: true, data });
  } catch (error) {
    console.error("Payments summary error:", error);
    res.status(500).json({ success: false, message: "Unable to load payment summary." });
  }
};
var listOutstandingInvoicesHandler = async (_req, res) => {
  try {
    const data = await listOutstandingInvoices();
    res.status(200).json({ success: true, data, count: data.length });
  } catch (error) {
    console.error("List outstanding invoices error:", error);
    res.status(500).json({ success: false, message: "Unable to load outstanding invoices." });
  }
};
var getPaymentHandler = async (req, res) => {
  try {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(400).json({ success: false, message: "Invalid payment id." });
      return;
    }
    const data = await getPaymentById(id);
    if (!data) {
      res.status(404).json({ success: false, message: "Payment not found." });
      return;
    }
    res.status(200).json({ success: true, data });
  } catch (error) {
    console.error("Get payment error:", error);
    res.status(500).json({ success: false, message: "Unable to load payment." });
  }
};
var recordPaymentHandler = async (req, res) => {
  try {
    const authUser = res.locals.authUser;
    const userId = authUser ? BigInt(authUser.id) : void 0;
    const data = await recordCustomerPayment(req.body ?? {}, userId);
    await writeAudit(
      req,
      res,
      "CUSTOMER_PAYMENT",
      "payments",
      BigInt(data.numericId),
      `Recorded payment ${data.id} of ${data.amount} against invoice ${data.invoice}`
    );
    res.status(201).json({ success: true, message: "Payment recorded successfully.", data });
  } catch (error) {
    sendError(res, error, "Unable to record payment.");
  }
};

// backend/src/routes/payment.routes.ts
var router8 = Router8();
router8.use(requireAuth, requirePermission(PAYMENTS_PERMISSION));
router8.get("/summary", getPaymentsSummaryHandler);
router8.get("/outstanding-invoices", listOutstandingInvoicesHandler);
router8.get("/", listPaymentsHandler);
router8.get("/:id", getPaymentHandler);
router8.post("/", recordPaymentHandler);
var payment_routes_default = router8;

// backend/src/routes/purchase.routes.ts
import { Router as Router9 } from "express";

// backend/src/services/supplier.service.ts
function splitCategories(value) {
  return String(value ?? "").split(/[,|]/).map((entry) => entry.trim()).filter(Boolean);
}
function money3(value) {
  return Math.round(Number(value ?? 0) * 100) / 100;
}
function mapSupplier(row, stats) {
  return {
    id: row.id.toString(),
    numericId: row.id.toString(),
    code: row.supplier_code,
    company: row.supplier_name,
    name: row.supplier_name,
    contact: row.contact_person ?? "",
    contactPerson: row.contact_person ?? "",
    phone: row.phone ?? "",
    email: row.email ?? "",
    address: row.address ?? "",
    reg: row.registration_number ?? "",
    registrationNumber: row.registration_number ?? "",
    categories: splitCategories(row.categories),
    categoriesText: row.categories ?? "",
    purchases: stats?.purchases ?? 0,
    purchaseCount: stats?.purchases ?? 0,
    purchaseValue: stats?.purchaseValue ?? 0,
    outstanding: stats?.outstanding ?? 0,
    lastPurchase: stats?.lastPurchase ?? "",
    terms: row.payment_terms ?? "",
    paymentTerms: row.payment_terms ?? "",
    taxNumber: row.tax_number ?? "",
    openingBalance: money3(row.opening_balance),
    status: row.is_active ? "Active" : "Inactive",
    active: Boolean(row.is_active),
    notes: row.notes ?? "",
    createdAt: row.created_at ? new Date(row.created_at).toISOString() : ""
  };
}
async function findSupplier(value) {
  const text = String(value ?? "").trim();
  if (!text) return null;
  if (/^\d+$/.test(text)) {
    const byId = await prisma.suppliers.findUnique({ where: { id: BigInt(text) } });
    if (byId) return byId;
  }
  return prisma.suppliers.findUnique({ where: { supplier_code: text } });
}
async function listSuppliers() {
  const [rows, purchases] = await Promise.all([
    prisma.suppliers.findMany({ orderBy: { supplier_name: "asc" } }),
    prisma.purchases.findMany({
      select: {
        supplier_id: true,
        total_amount: true,
        balance_amount: true,
        purchase_date: true,
        purchase_status: true
      }
    })
  ]);
  const stats = /* @__PURE__ */ new Map();
  for (const purchase of purchases) {
    const key = purchase.supplier_id.toString();
    const current = stats.get(key) ?? { purchases: 0, purchaseValue: 0, outstanding: 0, lastPurchase: "" };
    if (purchase.purchase_status !== "CANCELLED") {
      current.purchases += 1;
      current.purchaseValue += money3(purchase.total_amount);
      current.outstanding += money3(purchase.balance_amount);
    }
    const date = purchase.purchase_date ? new Date(purchase.purchase_date) : null;
    if (date && !Number.isNaN(date.getTime())) {
      const iso = date.toISOString().slice(0, 10);
      if (iso > current.lastPurchase) current.lastPurchase = iso;
    }
    stats.set(key, current);
  }
  return rows.map((row) => mapSupplier(row, stats.get(row.id.toString())));
}
async function getSupplierById(value) {
  const row = await findSupplier(value);
  if (!row) return null;
  const purchases = await prisma.purchases.findMany({
    where: { supplier_id: row.id },
    include: { purchase_items: { include: { parts: true } }, purchase_payments: true },
    orderBy: { purchase_date: "desc" }
  });
  const purchaseValue = purchases.filter((purchase) => purchase.purchase_status !== "CANCELLED").reduce((sum2, purchase) => sum2 + money3(purchase.total_amount), 0);
  const outstanding = purchases.filter((purchase) => purchase.purchase_status !== "CANCELLED").reduce((sum2, purchase) => sum2 + money3(purchase.balance_amount), 0);
  const history = purchases.map((purchase) => ({
    id: purchase.purchase_code,
    code: purchase.purchase_code,
    date: displayDate(purchase.purchase_date),
    items: purchase.purchase_items.length,
    total: money3(purchase.total_amount),
    paid: money3(purchase.paid_amount),
    balance: money3(purchase.balance_amount),
    status: purchase.purchase_status === "CANCELLED" ? "Cancelled" : purchase.payment_status === "PAID" ? "Paid" : purchase.payment_status === "PARTIAL" ? "Partial" : "Unpaid"
  }));
  const partMap = /* @__PURE__ */ new Map();
  for (const purchase of purchases) {
    for (const item of purchase.purchase_items) {
      const key = item.part_id.toString();
      const date = purchase.purchase_date ? new Date(purchase.purchase_date).toISOString().slice(0, 10) : "";
      const existing = partMap.get(key);
      if (!existing || date && date > existing.lastPurchased) {
        partMap.set(key, {
          code: item.parts?.part_code ?? "",
          name: item.parts?.part_name ?? "",
          category: item.parts?.category ?? "",
          condition: item.condition_type === "RECONDITIONED" ? "Reconditioned" : "New",
          purchasePrice: money3(item.unit_cost),
          lastPurchased: date
        });
      }
    }
  }
  const parts = [...partMap.values()].sort((a, b) => a.name.localeCompare(b.name));
  const payments = purchases.flatMap(
    (purchase) => purchase.purchase_payments.map((payment) => ({
      id: payment.payment_code,
      date: displayDate(payment.payment_date),
      reference: payment.reference_number || payment.payment_code,
      purchase: purchase.purchase_code,
      method: String(payment.payment_method).replace(/_/g, " "),
      amount: money3(payment.amount)
    }))
  ).sort((a, b) => a.date < b.date ? 1 : -1);
  const lastPurchase = history[0]?.date ?? "";
  return {
    supplier: mapSupplier(row, {
      purchases: history.filter((entry) => entry.status !== "Cancelled").length,
      purchaseValue,
      outstanding,
      lastPurchase
    }),
    purchases: history,
    parts,
    payments
  };
}
function supplierPayload(input) {
  const data = {};
  const name = input.name ?? input.company;
  if (name !== void 0) data.supplier_name = String(name).trim();
  if (input.contactPerson !== void 0 || input.contact !== void 0) {
    data.contact_person = String(input.contactPerson ?? input.contact ?? "").trim() || null;
  }
  if (input.phone !== void 0) data.phone = String(input.phone).trim() || null;
  if (input.email !== void 0) data.email = String(input.email).trim() || null;
  if (input.address !== void 0) data.address = String(input.address).trim() || null;
  if (input.registrationNumber !== void 0 || input.reg !== void 0) {
    data.registration_number = String(input.registrationNumber ?? input.reg ?? "").trim() || null;
  }
  if (input.categories !== void 0) {
    const categories = Array.isArray(input.categories) ? input.categories.map((x) => String(x).trim()).filter(Boolean).join(", ") : String(input.categories).trim();
    data.categories = categories || null;
  }
  if (input.paymentTerms !== void 0 || input.terms !== void 0) {
    data.payment_terms = String(input.paymentTerms ?? input.terms ?? "").trim() || null;
  }
  if (input.taxNumber !== void 0) data.tax_number = String(input.taxNumber).trim() || null;
  if (input.openingBalance !== void 0) data.opening_balance = money3(input.openingBalance);
  if (input.notes !== void 0) data.notes = String(input.notes).trim() || null;
  if (input.active !== void 0 || input.status !== void 0) {
    const active = input.active !== void 0 ? Boolean(input.active) : String(input.status).toLowerCase() === "active";
    data.is_active = active;
  }
  return data;
}
async function createSupplier(input) {
  const name = String(input.name ?? input.company ?? "").trim();
  if (!name) throw new Error("Supplier name is required.");
  const phone = String(input.phone ?? "").trim();
  if (!phone) throw new Error("Supplier phone number is required.");
  const duplicate = await prisma.suppliers.findFirst({
    where: { supplier_name: name },
    select: { supplier_code: true }
  });
  if (duplicate) {
    throw new Error(
      `A supplier named "${name}" already exists (${duplicate.supplier_code}).`
    );
  }
  const code = await nextCode("suppliers", "supplier_code", "SUP");
  const row = await prisma.suppliers.create({
    data: {
      ...supplierPayload({ ...input, name, phone }),
      supplier_code: code,
      supplier_name: name,
      phone,
      is_active: input.active === void 0 ? true : Boolean(input.active)
    }
  });
  return mapSupplier(row);
}
async function updateSupplier(value, input) {
  const row = await findSupplier(value);
  if (!row) throw new Error("Supplier not found.");
  if (input.name !== void 0 || input.company !== void 0) {
    const name = String(input.name ?? input.company ?? "").trim();
    if (!name) throw new Error("Supplier name is required.");
    const duplicate = await prisma.suppliers.findFirst({
      where: { supplier_name: name, NOT: { id: row.id } },
      select: { supplier_code: true }
    });
    if (duplicate) {
      throw new Error(`Another supplier is already named "${name}" (${duplicate.supplier_code}).`);
    }
  }
  const updated = await prisma.suppliers.update({
    where: { id: row.id },
    data: supplierPayload(input)
  });
  return mapSupplier(updated);
}
async function setSupplierActive(value, active) {
  const row = await findSupplier(value);
  if (!row) throw new Error("Supplier not found.");
  const updated = await prisma.suppliers.update({
    where: { id: row.id },
    data: { is_active: active }
  });
  return mapSupplier(updated);
}

// backend/src/services/purchase.service.ts
var SRI_LANKA_TIME_ZONE3 = "Asia/Colombo";
function todayInSriLanka3(now = /* @__PURE__ */ new Date()) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: SRI_LANKA_TIME_ZONE3,
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).format(now);
}
function parseDateOnly3(value) {
  const text = String(value ?? "").trim();
  if (!text) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(text);
  if (match) {
    return new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  }
  const parsed = new Date(text);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}
function toDateOnly2(value) {
  if (!value) return "";
  if (typeof value === "string") return value.slice(0, 10);
  return value.toISOString().slice(0, 10);
}
function invoiceNumberFor(purchaseCode) {
  return `INV-${purchaseCode}`;
}
async function getNextPurchaseReferences(tx = prisma) {
  const purchaseCode = await nextCode2(tx, "purchases", "purchase_code", "PUR");
  return { purchaseCode, invoiceNumber: invoiceNumberFor(purchaseCode) };
}
var createSupplier2 = createSupplier;
async function createPurchasePart(input, userId) {
  const name = String(input.name ?? "").trim();
  if (!name) throw new Error("Part name is required.");
  const condition = toCondition(input.condition ?? "BRAND_NEW");
  const purchasePrice = toMoney(input.purchasePrice ?? 0, "Purchase price");
  const sellingPrice = toMoney(input.sellingPrice ?? 0, "Selling price");
  const minimumStock = toNonNegativeInt(input.minimumStock ?? 0, "Minimum stock");
  const rackNo = String(input.rackNo ?? "").trim() || null;
  const part = await createPart(
    {
      code: String(input.code ?? "").trim() || void 0,
      name,
      category: input.category,
      brand: input.brand,
      description: input.description,
      purchasePrice,
      sellingPrice,
      minimumStock,
      openingQty: 0,
      condition,
      rackNo: rackNo ?? void 0,
      supplierId: input.supplierId || void 0
    },
    userId
  );
  if (!part) throw new Error("Unable to create the spare part.");
  return {
    id: part.numericId,
    numericId: part.numericId,
    code: part.code,
    name: part.name,
    category: part.category,
    brand: part.brand,
    condition,
    purchasePrice: part.purchasePrice,
    sellingPrice: part.sellingPrice,
    newQty: part.newQty,
    reconQty: part.reconQty,
    newRack: part.newRack,
    reconRack: part.reconRack
  };
}
async function listPurchasePartOptions(search) {
  const parts = await listParts({ search, activeOnly: true });
  return parts.slice(0, 500).map((part) => ({
    id: part.numericId,
    numericId: part.numericId,
    code: part.code,
    name: part.name,
    category: part.category,
    brand: part.brand,
    condition: part.newQty > 0 || part.reconQty === 0 ? "BRAND_NEW" : "RECONDITIONED",
    purchasePrice: part.purchasePrice,
    sellingPrice: part.sellingPrice,
    newQty: part.newQty,
    reconQty: part.reconQty,
    newRack: part.newRack,
    reconRack: part.reconRack
  }));
}
function mapPurchase(row) {
  return {
    numericId: row.id.toString(),
    id: row.purchase_code,
    code: row.purchase_code,
    purchaseType: row.purchase_type === "DIRECT_BUY" ? "DIRECT_BUY" : "SUPPLIER",
    supplierId: row.supplier_id.toString(),
    supplier: row.suppliers?.supplier_name ?? "",
    supplierPhone: row.suppliers?.phone ?? "",
    reference: row.purchase_code,
    invoiceNumber: row.invoice_number ?? "",
    date: toDateOnly2(row.purchase_date),
    dueDate: toDateOnly2(row.due_date),
    subtotal: Number(row.subtotal ?? 0),
    discount: Number(row.discount ?? 0),
    total: Number(row.total_amount ?? 0),
    paid: Number(row.paid_amount ?? 0),
    balance: Number(row.balance_amount ?? 0),
    status: row.purchase_status,
    purchaseStatus: row.purchase_status,
    received: row.purchase_status === "RECEIVED",
    paymentStatus: row.payment_status,
    notes: row.notes ?? "",
    items: (row.purchase_items ?? []).map((it) => ({
      id: it.id.toString(),
      partId: it.part_id.toString(),
      code: it.parts?.part_code ?? "",
      name: it.parts?.part_name ?? "",
      category: it.parts?.category ?? "",
      brand: it.parts?.brand ?? "",
      condition: it.condition_type,
      quantity: Number(it.quantity ?? 0),
      unitCost: Number(it.unit_cost ?? 0),
      sellingPrice: Number(it.selling_price ?? 0),
      subtotal: Number(it.subtotal ?? 0),
      rackNumber: (it.parts?.part_stock ?? []).find((s) => s.condition_type === it.condition_type)?.rack_number ?? ""
    }))
  };
}
var purchaseSelect = {
  id: true,
  purchase_code: true,
  purchase_type: true,
  supplier_id: true,
  invoice_number: true,
  purchase_date: true,
  due_date: true,
  subtotal: true,
  discount: true,
  total_amount: true,
  paid_amount: true,
  balance_amount: true,
  payment_status: true,
  purchase_status: true,
  notes: true,
  suppliers: { select: { supplier_name: true, phone: true } },
  purchase_items: {
    select: {
      id: true,
      part_id: true,
      condition_type: true,
      quantity: true,
      unit_cost: true,
      selling_price: true,
      subtotal: true,
      parts: {
        select: {
          part_code: true,
          part_name: true,
          category: true,
          brand: true,
          part_stock: { select: { condition_type: true, rack_number: true } }
        }
      }
    }
  }
};
async function hasReceivedMovements(tx, purchaseId) {
  const found = await tx.stock_movements.findFirst({
    where: { reference_type: "PURCHASE", reference_id: purchaseId, movement_type: { in: ["PURCHASE", "PURCHASE_RETURN"] } },
    select: { id: true }
  });
  return Boolean(found);
}
function normalizeItems(items) {
  if (!Array.isArray(items) || items.length === 0) throw new Error("At least one purchase item is required.");
  const merged = /* @__PURE__ */ new Map();
  for (const it of items) {
    const rawPartId = String(it.partId ?? "").trim();
    if (!rawPartId) throw new Error("Part is required.");
    let partId;
    try {
      partId = BigInt(rawPartId);
    } catch {
      throw new Error("One or more selected parts are invalid.");
    }
    const quantity = toPositiveInt(it.quantity, "Quantity");
    const unitCost = toMoney(it.unitCost ?? 0, "Unit cost");
    const sellingPrice = toMoney(it.sellingPrice ?? 0, "Selling price");
    const condition = toCondition(it.condition);
    const rackNumber = String(it.rackNumber ?? "").trim() || null;
    const key = `${partId.toString()}|${condition}`;
    const existing = merged.get(key);
    if (existing) {
      existing.quantity += quantity;
      existing.unitCost = unitCost;
      existing.sellingPrice = sellingPrice;
      existing.rackNumber = rackNumber ?? existing.rackNumber;
      existing.subtotal = Math.round(existing.quantity * existing.unitCost * 100) / 100;
    } else {
      merged.set(key, {
        partId,
        condition,
        quantity,
        unitCost,
        sellingPrice,
        subtotal: Math.round(quantity * unitCost * 100) / 100,
        rackNumber
      });
    }
  }
  return Array.from(merged.values());
}
function totals(items, discount, additional, paid) {
  const subtotal = Math.round(items.reduce((s, i) => s + i.subtotal, 0) * 100) / 100;
  const total = Math.max(0, Math.round((subtotal - discount + additional) * 100) / 100);
  const paidAmt = Math.min(total, Math.max(0, paid));
  const balance = Math.round((total - paidAmt) * 100) / 100;
  const paymentStatus = paidAmt <= 0 ? "UNPAID" : paidAmt < total ? "PARTIAL" : "PAID";
  return { subtotal, total, paidAmt, balance, paymentStatus };
}
async function listPurchases() {
  const rows = await prisma.purchases.findMany({ select: purchaseSelect, orderBy: [{ purchase_date: "desc" }, { id: "desc" }], take: 300 });
  return rows.map(mapPurchase);
}
async function getPurchaseById(id) {
  const row = await prisma.purchases.findUnique({ where: { id }, select: purchaseSelect });
  return row ? mapPurchase(row) : null;
}
function normalizePurchaseType(value) {
  return String(value ?? "").trim().toUpperCase() === "DIRECT_BUY" ? "DIRECT_BUY" : "SUPPLIER";
}
async function ensureDirectBuySupplier(tx) {
  const existing = await tx.suppliers.findFirst({
    where: { supplier_name: "Direct Buy (Walk-in Shop)" },
    select: { id: true }
  });
  if (existing) return existing.id;
  const code = await nextCode("suppliers", "supplier_code", "SUP");
  const created = await tx.suppliers.create({
    data: {
      supplier_code: code,
      supplier_name: "Direct Buy (Walk-in Shop)",
      contact_person: null,
      phone: "-",
      email: null,
      address: null,
      is_active: true,
      notes: "System supplier used for direct shop purchases."
    },
    select: { id: true }
  });
  return created.id;
}
async function resolveSupplierId(tx, input, purchaseType, fallback) {
  const raw2 = String(input.supplierId ?? "").trim();
  if (raw2) {
    let supplierId;
    try {
      supplierId = BigInt(raw2);
    } catch {
      throw new Error("Selected supplier is invalid.");
    }
    const supplier = await tx.suppliers.findUnique({ where: { id: supplierId } });
    if (!supplier) throw new Error("Supplier not found.");
    return supplierId;
  }
  if (purchaseType === "DIRECT_BUY") {
    if (fallback) return fallback;
    return ensureDirectBuySupplier(tx);
  }
  throw new Error("Supplier not found.");
}
async function createPurchase(input, userId) {
  const items = normalizeItems(input.items ?? []);
  const discount = toMoney(input.discount ?? 0, "Discount");
  const additional = toMoney(input.additionalCharges ?? 0, "Additional charges");
  const paid = toMoney(input.paidAmount ?? 0, "Paid amount");
  const t = totals(items, discount, additional, paid);
  const receiveNow = Boolean(input.receiveNow);
  const status = receiveNow ? "RECEIVED" : String(input.status ?? "DRAFT").toUpperCase() === "CANCELLED" ? "CANCELLED" : "DRAFT";
  const purchaseType = normalizePurchaseType(input.purchaseType);
  return prisma.$transaction(async (tx) => {
    const supplierId = await resolveSupplierId(tx, input, purchaseType);
    for (const it of items) {
      const part = await tx.parts.findUnique({ where: { id: it.partId } });
      if (!part) throw new Error("One or more selected parts were not found.");
    }
    const { purchaseCode: code, invoiceNumber } = await getNextPurchaseReferences(tx);
    const purchaseDate = parseDateOnly3(input.date) ?? parseDateOnly3(todayInSriLanka3());
    const purchase = await tx.purchases.create({
      data: {
        purchase_code: code,
        purchase_type: purchaseType,
        supplier_id: supplierId,
        invoice_number: invoiceNumber,
        purchase_date: purchaseDate,
        due_date: parseDateOnly3(input.dueDate),
        subtotal: t.subtotal,
        discount,
        additional_charges: additional,
        total_amount: t.total,
        paid_amount: t.paidAmt,
        balance_amount: t.balance,
        payment_status: t.paymentStatus,
        purchase_status: status,
        notes: String(input.notes ?? "").trim() || null,
        created_by: userId ?? null
      }
    });
    await tx.purchase_items.createMany({
      data: items.map((it) => ({
        purchase_id: purchase.id,
        part_id: it.partId,
        condition_type: it.condition,
        quantity: it.quantity,
        unit_cost: it.unitCost,
        selling_price: it.sellingPrice,
        subtotal: it.subtotal
      }))
    });
    if (receiveNow) {
      const rackByKey = /* @__PURE__ */ new Map();
      for (const it of items) {
        rackByKey.set(`${it.partId.toString()}|${it.condition}`, it.rackNumber ?? null);
      }
      await applyReceive(tx, purchase.id, userId, rackByKey);
    }
    const row = await tx.purchases.findUnique({ where: { id: purchase.id }, select: purchaseSelect });
    return mapPurchase(row);
  });
}
async function applyReceive(tx, purchaseId, userId, rackByKey) {
  const purchase = await tx.purchases.findUnique({ where: { id: purchaseId }, include: { purchase_items: true } });
  if (!purchase) throw new Error("Purchase not found.");
  const already = await hasReceivedMovements(tx, purchaseId);
  if (already) return { already: true };
  for (const item of purchase.purchase_items) {
    await applyStockDelta({
      tx,
      partId: item.part_id,
      condition: item.condition_type,
      delta: Number(item.quantity),
      movementType: "PURCHASE",
      referenceType: "PURCHASE",
      referenceId: purchaseId,
      reason: `Purchase received ${purchase.purchase_code}`,
      userId: userId ?? null,
      rackNumber: rackByKey?.get(`${item.part_id.toString()}|${item.condition_type}`) ?? null
    });
    if (Number(item.unit_cost) > 0 || Number(item.selling_price) > 0) {
      await tx.parts.update({ where: { id: item.part_id }, data: {
        ...Number(item.unit_cost) > 0 ? { purchase_price: item.unit_cost } : {},
        ...Number(item.selling_price) > 0 ? { selling_price: item.selling_price } : {}
      } });
    }
  }
  return { already: false };
}
async function receivePurchase(id, userId) {
  return prisma.$transaction(async (tx) => {
    const purchase = await tx.purchases.findUnique({ where: { id }, select: purchaseSelect });
    if (!purchase) throw new Error("Purchase not found.");
    if (purchase.purchase_status === "CANCELLED") throw new Error("Cancelled purchases cannot be received.");
    const result = await applyReceive(tx, id, userId);
    if (purchase.purchase_status !== "RECEIVED") {
      await tx.purchases.update({ where: { id }, data: { purchase_status: "RECEIVED", updated_at: /* @__PURE__ */ new Date() } });
    }
    const row = await tx.purchases.findUnique({ where: { id }, select: purchaseSelect });
    return { purchase: mapPurchase(row), alreadyReceived: result.already };
  });
}
async function cancelPurchase(id, userId) {
  return prisma.$transaction(async (tx) => {
    const purchase = await tx.purchases.findUnique({ where: { id }, select: { ...purchaseSelect, purchase_items: { select: { id: true, part_id: true, condition_type: true, quantity: true, unit_cost: true, selling_price: true, subtotal: true } } } });
    if (!purchase) throw new Error("Purchase not found.");
    if (purchase.purchase_status === "CANCELLED") {
      const row2 = await tx.purchases.findUnique({ where: { id }, select: purchaseSelect });
      return mapPurchase(row2);
    }
    const wasReceived = purchase.purchase_status === "RECEIVED" || await hasReceivedMovements(tx, id);
    if (wasReceived) {
      const reversed = await tx.stock_movements.findFirst({
        where: { reference_type: "PURCHASE_REVERSAL", reference_id: id, movement_type: "PURCHASE_RETURN" },
        select: { id: true }
      });
      if (!reversed) {
        for (const item of purchase.purchase_items) {
          await applyStockDelta({
            tx,
            partId: item.part_id,
            condition: item.condition_type,
            delta: -Number(item.quantity),
            movementType: "PURCHASE_RETURN",
            referenceType: "PURCHASE_REVERSAL",
            referenceId: id,
            reason: `Purchase cancelled/reversed ${purchase.purchase_code}`,
            userId: userId ?? null
          });
        }
      }
    }
    await tx.purchases.update({ where: { id }, data: { purchase_status: "CANCELLED", updated_at: /* @__PURE__ */ new Date() } });
    const row = await tx.purchases.findUnique({ where: { id }, select: purchaseSelect });
    return mapPurchase(row);
  });
}
async function updatePurchase(id, input, userId) {
  const items = normalizeItems(input.items ?? []);
  const discount = toMoney(input.discount ?? 0, "Discount");
  const additional = toMoney(input.additionalCharges ?? 0, "Additional charges");
  const paid = toMoney(input.paidAmount ?? 0, "Paid amount");
  const t = totals(items, discount, additional, paid);
  const desiredStatus = String(input.status ?? "").toUpperCase();
  return prisma.$transaction(async (tx) => {
    const existing = await tx.purchases.findUnique({ where: { id }, select: { ...purchaseSelect, purchase_items: { select: { id: true, part_id: true, condition_type: true, quantity: true, unit_cost: true, selling_price: true, subtotal: true } } } });
    if (!existing) throw new Error("Purchase not found.");
    if (existing.purchase_status === "CANCELLED") throw new Error("Cancelled purchases cannot be edited.");
    const paymentSum = await tx.purchase_payments.aggregate({
      where: { purchase_id: id },
      _sum: { amount: true }
    });
    const ledgerPaid = Math.round(Number(paymentSum._sum.amount ?? 0) * 100) / 100;
    const effectivePaid = ledgerPaid > 0 ? ledgerPaid : t.paidAmt;
    const effectiveBalance = Math.max(0, Math.round((t.total - effectivePaid) * 100) / 100);
    const effectivePaymentStatus = effectivePaid <= 0 ? "UNPAID" : effectivePaid < t.total ? "PARTIAL" : "PAID";
    const wasReceived = existing.purchase_status === "RECEIVED" || await hasReceivedMovements(tx, id);
    const rackByKey = /* @__PURE__ */ new Map();
    for (const it of items) {
      rackByKey.set(`${it.partId.toString()}|${it.condition}`, it.rackNumber ?? null);
    }
    const purchaseType = normalizePurchaseType(input.purchaseType ?? existing.purchase_type);
    const supplierId = await resolveSupplierId(tx, input, purchaseType, existing.supplier_id);
    if (wasReceived) {
      const oldMap = /* @__PURE__ */ new Map();
      for (const it of existing.purchase_items) {
        const k = `${it.part_id.toString()}|${it.condition_type}`;
        const prev = oldMap.get(k);
        oldMap.set(k, { partId: it.part_id, condition: it.condition_type, qty: (prev?.qty ?? 0) + Number(it.quantity) });
      }
      const newMap = /* @__PURE__ */ new Map();
      for (const it of items) {
        const k = `${it.partId.toString()}|${it.condition}`;
        const prev = newMap.get(k);
        newMap.set(k, { partId: it.partId, condition: it.condition, qty: (prev?.qty ?? 0) + Number(it.quantity) });
      }
      const keys = /* @__PURE__ */ new Set([...oldMap.keys(), ...newMap.keys()]);
      for (const k of keys) {
        const oldE = oldMap.get(k);
        const newE = newMap.get(k);
        const delta = (newE?.qty ?? 0) - (oldE?.qty ?? 0);
        if (delta === 0) continue;
        const ref = newE ?? oldE;
        await applyStockDelta({
          tx,
          partId: ref.partId,
          condition: ref.condition,
          delta,
          movementType: delta > 0 ? "PURCHASE" : "PURCHASE_RETURN",
          referenceType: "PURCHASE_EDIT",
          referenceId: id,
          reason: `Purchase edited ${existing.purchase_code}`,
          userId: userId ?? null,
          rackNumber: rackByKey.get(k) ?? null
        });
      }
    }
    await tx.purchase_items.deleteMany({ where: { purchase_id: id } });
    await tx.purchases.update({
      where: { id },
      data: {
        purchase_type: purchaseType,
        supplier_id: supplierId,
        purchase_date: parseDateOnly3(input.date) ?? existing.purchase_date,
        due_date: parseDateOnly3(input.dueDate),
        subtotal: t.subtotal,
        discount,
        additional_charges: additional,
        total_amount: t.total,
        paid_amount: effectivePaid,
        balance_amount: effectiveBalance,
        payment_status: effectivePaymentStatus,
        notes: String(input.notes ?? "").trim() || null,
        updated_at: /* @__PURE__ */ new Date()
      }
    });
    await tx.purchase_items.createMany({
      data: items.map((it) => ({
        purchase_id: id,
        part_id: it.partId,
        condition_type: it.condition,
        quantity: it.quantity,
        unit_cost: it.unitCost,
        selling_price: it.sellingPrice,
        subtotal: it.subtotal
      }))
    });
    const shouldReceive = !wasReceived && (desiredStatus === "RECEIVED" || Boolean(input.receiveNow));
    if (shouldReceive) {
      await applyReceive(tx, id, userId, rackByKey);
      await tx.purchases.update({ where: { id }, data: { purchase_status: "RECEIVED", updated_at: /* @__PURE__ */ new Date() } });
    } else if (!wasReceived && desiredStatus === "CANCELLED") {
      await tx.purchases.update({ where: { id }, data: { purchase_status: "CANCELLED", updated_at: /* @__PURE__ */ new Date() } });
    }
    const row = await tx.purchases.findUnique({ where: { id }, select: purchaseSelect });
    return mapPurchase(row);
  });
}
var PAYMENT_METHODS2 = ["CASH", "CARD", "BANK_TRANSFER", "CHEQUE", "OTHER"];
function normalizePaymentMethod2(value) {
  const raw2 = String(value ?? "CASH").trim().toUpperCase().replace(/[\s-]+/g, "_");
  return PAYMENT_METHODS2.includes(raw2) ? raw2 : "OTHER";
}
async function recordPurchasePayment(id, input, userId) {
  const amount = toMoney(input.amount, "Payment amount");
  if (amount <= 0) throw new Error("Payment amount must be greater than zero.");
  const method = normalizePaymentMethod2(input.method ?? input.paymentMethod);
  return prisma.$transaction(async (tx) => {
    const purchase = await tx.purchases.findUnique({ where: { id } });
    if (!purchase) throw new Error("Purchase not found.");
    if (purchase.purchase_status === "CANCELLED") {
      throw new Error("Cancelled purchases cannot receive payments.");
    }
    const total = Number(purchase.total_amount);
    const alreadyPaid = Number(purchase.paid_amount);
    const balance = Math.max(0, Math.round((total - alreadyPaid) * 100) / 100);
    if (balance <= 0) throw new Error("This purchase is already fully paid.");
    if (amount > balance) {
      throw new Error(`Payment exceeds the outstanding balance (${balance}).`);
    }
    const newPaid = Math.round((alreadyPaid + amount) * 100) / 100;
    const newBalance = Math.round((total - newPaid) * 100) / 100;
    const paymentStatus = newPaid <= 0 ? "UNPAID" : newPaid < total ? "PARTIAL" : "PAID";
    const max = await tx.purchase_payments.aggregate({ _max: { id: true } });
    let n = Number(max?._max?.id ?? 0) + 1;
    let code = `PPY-${String(n).padStart(4, "0")}`;
    while (await tx.purchase_payments.findUnique({ where: { payment_code: code } })) {
      n += 1;
      code = `PPY-${String(n).padStart(4, "0")}`;
    }
    await tx.purchase_payments.create({
      data: {
        payment_code: code,
        purchase_id: id,
        amount,
        payment_method: method,
        payment_date: /* @__PURE__ */ new Date(),
        reference_number: String(input.reference ?? "").trim() || null,
        notes: String(input.notes ?? "").trim() || null,
        received_by: userId ?? null
      }
    });
    await tx.purchases.update({
      where: { id },
      data: {
        paid_amount: newPaid,
        balance_amount: newBalance,
        payment_status: paymentStatus,
        updated_at: /* @__PURE__ */ new Date()
      }
    });
    const row = await tx.purchases.findUnique({ where: { id }, select: purchaseSelect });
    return mapPurchase(row);
  });
}
async function listSuppliers2() {
  const rows = await prisma.suppliers.findMany({ where: { is_active: true }, orderBy: { supplier_name: "asc" } });
  return rows.map((s) => ({ id: s.id.toString(), code: s.supplier_code, name: s.supplier_name, phone: s.phone ?? "" }));
}

// backend/src/controllers/purchase.controller.ts
var getNextPurchaseReferencesHandler = async (_req, res) => {
  try {
    const data = await getNextPurchaseReferences();
    res.status(200).json({ success: true, data });
  } catch (error) {
    console.error("Next purchase reference error:", error);
    res.status(500).json({ success: false, message: "Unable to generate purchase references." });
  }
};
var listPurchasePartsHandler = async (req, res) => {
  try {
    const data = await listPurchasePartOptions(
      typeof req.query.search === "string" ? req.query.search : void 0
    );
    res.status(200).json({ success: true, data, count: data.length });
  } catch (error) {
    console.error("List purchase parts error:", error);
    res.status(500).json({ success: false, message: "Unable to load spare parts." });
  }
};
var createPurchasePartHandler = async (req, res) => {
  try {
    const authUser = res.locals.authUser;
    const userId = authUser ? BigInt(authUser.id) : void 0;
    const data = await createPurchasePart(req.body ?? {}, userId);
    await writeAudit(req, res, "CREATE_PART", "parts", BigInt(data.numericId), `Created spare part ${data.code} from purchase form`);
    res.status(201).json({ success: true, message: "Spare part created successfully.", data });
  } catch (error) {
    sendError(res, error, "Unable to create the spare part.");
  }
};
var createSupplierHandler = async (req, res) => {
  try {
    const data = await createSupplier2(req.body ?? {});
    await writeAudit(req, res, "CREATE_SUPPLIER", "suppliers", BigInt(data.id), `Created supplier ${data.code} from purchase form`);
    res.status(201).json({ success: true, message: "Supplier created successfully.", data });
  } catch (error) {
    sendError(res, error, "Unable to create the supplier.");
  }
};
var listPurchasesHandler = async (_req, res) => {
  try {
    const data = await listPurchases();
    res.status(200).json({ success: true, data, count: data.length });
  } catch (error) {
    console.error("List purchases error:", error);
    res.status(500).json({ success: false, message: "Unable to load purchases." });
  }
};
var getPurchaseHandler = async (req, res) => {
  try {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(400).json({ success: false, message: "Invalid purchase id." });
      return;
    }
    const data = await getPurchaseById(id);
    if (!data) {
      res.status(404).json({ success: false, message: "Purchase not found." });
      return;
    }
    res.status(200).json({ success: true, data });
  } catch (error) {
    console.error("Get purchase error:", error);
    res.status(500).json({ success: false, message: "Unable to load purchase." });
  }
};
var createPurchaseHandler = async (req, res) => {
  try {
    const authUser = res.locals.authUser;
    const userId = authUser ? BigInt(authUser.id) : void 0;
    const data = await createPurchase(req.body ?? {}, userId);
    await writeAudit(req, res, "CREATE_PURCHASE", "purchases", BigInt(data.numericId), `Created purchase ${data.id} (${data.status})`);
    res.status(201).json({ success: true, message: "Purchase saved successfully.", data });
  } catch (error) {
    sendError(res, error, "Unable to save purchase.");
  }
};
var updatePurchaseHandler = async (req, res) => {
  try {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(400).json({ success: false, message: "Invalid purchase id." });
      return;
    }
    const authUser = res.locals.authUser;
    const userId = authUser ? BigInt(authUser.id) : void 0;
    const data = await updatePurchase(id, req.body ?? {}, userId);
    await writeAudit(req, res, "UPDATE_PURCHASE", "purchases", id, `Updated purchase ${data.id} (${data.status})`);
    res.status(200).json({ success: true, message: "Purchase updated successfully.", data });
  } catch (error) {
    sendError(res, error, "Unable to update purchase.");
  }
};
var receivePurchaseHandler = async (req, res) => {
  try {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(400).json({ success: false, message: "Invalid purchase id." });
      return;
    }
    const authUser = res.locals.authUser;
    const userId = authUser ? BigInt(authUser.id) : void 0;
    const result = await receivePurchase(id, userId);
    await writeAudit(req, res, "RECEIVE_PURCHASE", "purchases", id, `Received purchase ${result.purchase.id}`);
    res.status(200).json({ success: true, message: result.alreadyReceived ? "Purchase was already received." : "Purchase received and inventory updated.", data: result.purchase, alreadyReceived: result.alreadyReceived });
  } catch (error) {
    sendError(res, error, "Unable to receive purchase.");
  }
};
var cancelPurchaseHandler = async (req, res) => {
  try {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(400).json({ success: false, message: "Invalid purchase id." });
      return;
    }
    const authUser = res.locals.authUser;
    const userId = authUser ? BigInt(authUser.id) : void 0;
    const data = await cancelPurchase(id, userId);
    await writeAudit(req, res, "CANCEL_PURCHASE", "purchases", id, `Cancelled purchase ${data.id}`);
    res.status(200).json({ success: true, message: "Purchase cancelled.", data });
  } catch (error) {
    sendError(res, error, "Unable to cancel purchase.");
  }
};
var recordPurchasePaymentHandler = async (req, res) => {
  try {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(400).json({ success: false, message: "Invalid purchase id." });
      return;
    }
    const authUser = res.locals.authUser;
    const userId = authUser ? BigInt(authUser.id) : void 0;
    const data = await recordPurchasePayment(id, req.body ?? {}, userId);
    await writeAudit(req, res, "PURCHASE_PAYMENT", "purchases", id, `Recorded supplier payment for ${data.id}`);
    res.status(201).json({ success: true, message: "Purchase payment recorded successfully.", data });
  } catch (error) {
    sendError(res, error, "Unable to record purchase payment.");
  }
};
var listSuppliersHandler = async (_req, res) => {
  try {
    const data = await listSuppliers2();
    res.status(200).json({ success: true, data, count: data.length });
  } catch (error) {
    console.error("List suppliers error:", error);
    res.status(500).json({ success: false, message: "Unable to load suppliers." });
  }
};

// backend/src/routes/purchase.routes.ts
var router9 = Router9();
router9.use(requireAuth, requirePermission(PURCHASES_PERMISSION));
router9.get("/suppliers", listSuppliersHandler);
router9.post("/suppliers", createSupplierHandler);
router9.get("/next-code", getNextPurchaseReferencesHandler);
router9.get("/parts", listPurchasePartsHandler);
router9.post("/parts", createPurchasePartHandler);
router9.get("/", listPurchasesHandler);
router9.get("/:id", getPurchaseHandler);
router9.post("/", createPurchaseHandler);
router9.patch("/:id", updatePurchaseHandler);
router9.post("/:id/receive", receivePurchaseHandler);
router9.post("/:id/cancel", cancelPurchaseHandler);
router9.post("/:id/payments", recordPurchasePaymentHandler);
var purchase_routes_default = router9;

// backend/src/routes/repairJob.routes.ts
import { Router as Router10 } from "express";

// backend/src/services/repairJob.service.ts
var STATUS_LABELS = {
  RECEIVED: "Received",
  INSPECTION: "Inspection",
  WAITING_FOR_APPROVAL: "Waiting for Approval",
  IN_PROGRESS: "In Progress",
  WAITING_FOR_PARTS: "Waiting for Parts",
  QUALITY_CHECK: "Quality Check",
  COMPLETED: "Completed",
  DELIVERED: "Delivered"
};
var STATUS_CODES = Object.entries(STATUS_LABELS).reduce(
  (acc, [code, label]) => ({ ...acc, [label]: code }),
  {}
);
var PRIORITY_LABELS = {
  LOW: "Low",
  MEDIUM: "Medium",
  HIGH: "High",
  URGENT: "Urgent"
};
var PRIORITY_CODES = {
  Low: "LOW",
  Medium: "MEDIUM",
  High: "HIGH",
  Urgent: "URGENT"
};
var repairJobInclude = {
  customers: true,
  vehicles: { include: { vehicle_types: true } },
  mechanic: true,
  repair_job_mechanics: { include: { employees: true }, orderBy: { id: "asc" } },
  repair_job_parts: { include: { parts: { include: { part_stock: true } } }, orderBy: { id: "asc" } },
  repair_job_labour: { orderBy: { id: "asc" } },
  repair_job_status_history: {
    include: { users: { select: { full_name: true } } },
    orderBy: { changed_at: "asc" }
  },
  invoices: {
    include: { invoice_items: true, payment_allocations: { include: { payments: true } } },
    orderBy: { id: "asc" }
  }
};
function statusLabel2(code) {
  if (!code) return "Received";
  return STATUS_LABELS[code] ?? code;
}
function normalizeStatus3(status) {
  if (!status) return "RECEIVED";
  const trimmed = String(status).trim();
  if (STATUS_CODES[trimmed]) return STATUS_CODES[trimmed];
  const upper = trimmed.toUpperCase().replace(/\s+/g, "_");
  if (STATUS_LABELS[upper]) return upper;
  return upper || "RECEIVED";
}
function priorityLabel(code) {
  if (!code) return "Medium";
  return PRIORITY_LABELS[code] ?? code;
}
function normalizePriority(priority) {
  if (!priority) return "MEDIUM";
  if (PRIORITY_CODES[priority]) return PRIORITY_CODES[priority];
  const upper = priority.trim().toUpperCase();
  return PRIORITY_LABELS[upper] ? upper : "MEDIUM";
}
function toBigIntOrNull2(value) {
  if (value === null || value === void 0 || value === "") return null;
  try {
    return BigInt(String(value));
  } catch {
    return null;
  }
}
function initialsOf3(name) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]?.toUpperCase() ?? "").join("") || "??";
}
function toDisplayDate(value) {
  if (!value) return "";
  return new Date(value).toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: "Asia/Colombo"
  });
}
function toDateInput(value) {
  if (!value) return "";
  const d = new Date(value);
  const shifted = new Date(d.getTime() + 5.5 * 60 * 60 * 1e3);
  return `${shifted.getUTCFullYear()}-${String(shifted.getUTCMonth() + 1).padStart(2, "0")}-${String(
    shifted.getUTCDate()
  ).padStart(2, "0")}`;
}
function toDateTimeInput(value) {
  if (!value) return "";
  const d = new Date(value);
  const shifted = new Date(d.getTime() + 5.5 * 60 * 60 * 1e3);
  return `${shifted.getUTCFullYear()}-${String(shifted.getUTCMonth() + 1).padStart(2, "0")}-${String(
    shifted.getUTCDate()
  ).padStart(2, "0")}T${String(shifted.getUTCHours()).padStart(2, "0")}:${String(
    shifted.getUTCMinutes()
  ).padStart(2, "0")}`;
}
function toIsoString(value) {
  if (!value) return "";
  return new Date(value).toISOString();
}
function round24(n) {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}
function invoiceStatusLabel3(status) {
  switch (status) {
    case "PAID":
      return "Paid";
    case "PARTIAL":
      return "Partially Paid";
    case "CANCELLED":
      return "Cancelled";
    case "UNPAID":
      return "Unpaid";
    default:
      return "Not Invoiced";
  }
}
function mapSummary(row) {
  const customer = row.customers;
  const vehicle = row.vehicles;
  const parts = row.repair_job_parts ?? [];
  const labour = row.repair_job_labour ?? [];
  const partsTotal = parts.filter((p) => p.stock_status !== "RETURNED").reduce((sum2, p) => sum2 + Number(p.subtotal ?? 0), 0);
  const labourTotal = labour.reduce((sum2, l) => sum2 + Number(l.subtotal ?? 0), 0);
  const estimated = Number(row.estimated_cost ?? 0);
  const cost = estimated > 0 ? estimated : partsTotal + labourTotal;
  const customerName = customer?.full_name ?? "Walk-in Customer";
  const mechanicRows = (row.repair_job_mechanics ?? []).map((m) => m.employees).filter(Boolean);
  const primaryMechanic = mechanicRows[0] ?? row.mechanic ?? null;
  const mechanicNames = mechanicRows.length > 0 ? mechanicRows.map((m) => m.full_name).filter(Boolean) : row.mechanic?.full_name ? [row.mechanic.full_name] : [];
  const mechanicIds = mechanicRows.length > 0 ? mechanicRows.map((m) => m.id?.toString()).filter(Boolean) : row.mechanic_id ? [row.mechanic_id.toString()] : [];
  const mechanicName = mechanicNames.length > 0 ? mechanicNames.join(", ") : primaryMechanic?.full_name ?? "Unassigned";
  const invoiceRow = (row.invoices ?? [])[0] ?? null;
  return {
    numericId: row.id.toString(),
    id: row.job_code,
    date: toDisplayDate(row.created_at),
    receivedAt: toDateTimeInput(row.created_at),
    customerId: row.customer_id ? row.customer_id.toString() : null,
    customer: customerName,
    phone: customer?.phone ?? "",
    vehicleId: row.vehicle_id ? row.vehicle_id.toString() : null,
    reg: row.vehicle_number ?? vehicle?.registration_number ?? "",
    type: vehicle?.vehicle_types?.type_name ?? vehicle?.make ?? "Vehicle",
    model: vehicle?.model ?? vehicle?.make ?? "",
    mechanicId: mechanicIds[0] ?? null,
    mechanicIds,
    mechanic: mechanicName,
    mechanics: mechanicNames,
    initials: primaryMechanic ? initialsOf3(primaryMechanic.full_name ?? "Unassigned") : "--",
    priority: priorityLabel(row.priority),
    status: statusLabel2(row.job_status),
    statusCode: row.job_status,
    cost,
    expectedCompletion: row.estimated_completion ? toDateInput(row.estimated_completion) : null,
    createdAt: toIsoString(row.created_at),
    description: row.description ?? row.complaint ?? "",
    invoiceId: invoiceRow ? invoiceRow.id.toString() : null,
    invoiceCode: invoiceRow?.invoice_code ?? "",
    invoiceStatus: invoiceRow?.invoice_status ?? null,
    invoiceStatusLabel: invoiceStatusLabel3(invoiceRow?.invoice_status)
  };
}
function mapDetail(row) {
  const summary = mapSummary(row);
  const customer = row.customers;
  const vehicle = row.vehicles;
  const parts = (row.repair_job_parts ?? []).map((p) => {
    const stocks = p.parts?.part_stock ?? [];
    const stockRow = stocks.find((s) => s.condition_type === p.condition_type);
    return {
      id: p.id.toString(),
      partId: p.part_id?.toString?.() ?? "",
      code: p.parts?.part_code ?? "",
      name: p.parts?.part_name ?? "Part",
      condition: p.condition_type === "RECONDITIONED" ? "Reconditioned" : "Brand New",
      conditionCode: p.condition_type,
      quantity: Number(p.quantity ?? 0),
      unitPrice: Number(p.unit_price ?? 0),
      subtotal: Number(p.subtotal ?? 0),
      stockStatus: p.stock_status ?? "REQUESTED",
      availableStock: Number(stockRow?.quantity ?? 0)
    };
  });
  const labour = (row.repair_job_labour ?? []).map((l) => ({
    id: l.id.toString(),
    description: l.description,
    quantity: Number(l.quantity ?? 0),
    unitPrice: Number(l.unit_price ?? 0),
    subtotal: Number(l.subtotal ?? 0)
  }));
  const history = (row.repair_job_status_history ?? []).map((h) => ({
    id: h.id.toString(),
    status: statusLabel2(h.new_status),
    oldStatus: h.old_status ? statusLabel2(h.old_status) : null,
    notes: h.notes ?? "",
    changedBy: h.users?.full_name ?? "System",
    changedAt: toIsoString(h.changed_at)
  }));
  const invoiceRow = (row.invoices ?? [])[0] ?? null;
  const invoice = invoiceRow ? {
    id: invoiceRow.id.toString(),
    code: invoiceRow.invoice_code,
    status: invoiceRow.invoice_status,
    subtotal: Number(invoiceRow.subtotal ?? 0),
    discount: Number(invoiceRow.discount ?? 0),
    additionalCharges: Number(invoiceRow.additional_charges ?? 0),
    total: Number(invoiceRow.total_amount ?? 0),
    paid: Number(invoiceRow.paid_amount ?? 0),
    balance: Number(invoiceRow.balance_amount ?? 0),
    notes: invoiceRow.notes ?? "",
    items: (invoiceRow.invoice_items ?? []).map((it) => ({
      id: it.id.toString(),
      description: it.description,
      type: it.item_type,
      quantity: Number(it.quantity ?? 0),
      unitPrice: Number(it.unit_price ?? 0),
      subtotal: Number(it.subtotal ?? 0)
    })),
    payments: (invoiceRow.payment_allocations ?? []).map((a) => ({
      id: a.payments?.id?.toString?.() ?? a.id.toString(),
      code: a.payments?.payment_code ?? "",
      date: toDisplayDate(a.payments?.payment_date ?? null),
      amount: Number(a.allocated_amount ?? 0),
      method: a.payments?.payment_method ?? "",
      status: a.payments?.payment_status ?? ""
    }))
  } : null;
  const partsTotal = parts.filter((p) => p.stockStatus !== "RETURNED").reduce((sum2, p) => sum2 + p.subtotal, 0);
  const labourTotal = labour.reduce((sum2, l) => sum2 + l.subtotal, 0);
  const estimatedTotal = summary.cost > 0 ? summary.cost : partsTotal + labourTotal;
  return {
    ...summary,
    email: customer?.email ?? "",
    address: customer?.address ?? "",
    complaint: row.complaint ?? "",
    inspectionNotes: row.inspection_notes ?? "",
    additionalNotes: row.additional_notes ?? "",
    make: vehicle?.make ?? "",
    year: vehicle?.year ?? null,
    colour: vehicle?.colour ?? "",
    chassis: vehicle?.chassis_number ?? "",
    engine: vehicle?.engine_number ?? "",
    services: row.description ?? "",
    parts,
    labour,
    history,
    partsTotal,
    labourTotal,
    estimatedTotal,
    invoice
  };
}
async function nextCode3(table, field, prefix, client = prisma) {
  const model = client[table];
  const max = await model.aggregate({ _max: { id: true } });
  let n = Number(max?._max?.id ?? 0) + 1;
  let code = `${prefix}-${String(n).padStart(4, "0")}`;
  let existing = await model.findUnique({ where: { [field]: code } });
  while (existing) {
    n += 1;
    code = `${prefix}-${String(n).padStart(4, "0")}`;
    existing = await model.findUnique({ where: { [field]: code } });
  }
  return code;
}
var WALK_IN_CUSTOMER_NAME = "Walk-in Customer";
async function ensureWalkInCustomer(client = prisma) {
  const existing = await client.customers.findFirst({
    where: { full_name: WALK_IN_CUSTOMER_NAME },
    orderBy: { id: "asc" }
  });
  if (existing) return existing;
  return client.customers.create({
    data: {
      customer_code: await nextCode3("customers", "customer_code", "CUS", client),
      full_name: WALK_IN_CUSTOMER_NAME,
      phone: "0000000000",
      customer_type: "Walk-in",
      notes: "Default customer used for walk-in repair jobs."
    }
  });
}
async function getNextRepairJobCode() {
  return nextCode3("repair_jobs", "job_code", "JOB");
}
function normalizeMechanicIds(input) {
  const raw2 = Array.isArray(input) ? input : input === void 0 || input === null || input === "" ? [] : [input];
  const ids = [];
  for (const v of raw2) {
    const id = toBigIntOrNull2(v);
    if (id && !ids.some((x) => x === id)) ids.push(id);
  }
  return ids;
}
async function mechanicScope(userId) {
  if (!userId) return null;
  const employee = await prisma.employees.findFirst({
    where: { user_id: BigInt(userId) },
    select: { id: true }
  });
  return employee?.id ?? null;
}
function isMechanicOnly(roles) {
  if (!Array.isArray(roles) || !roles.includes("Mechanic")) return false;
  return !roles.some((role) => ["Administrator", "Manager", "Cashier", "Storekeeper"].includes(role));
}
async function assertMechanicAssignment(tx, job, userId, roles) {
  if (!isMechanicOnly(roles)) return;
  const employee = userId ? await tx.employees.findFirst({
    where: { user_id: userId },
    select: { id: true }
  }) : null;
  if (!employee) throw new Error("This repair job is not assigned to you.");
  if (job.mechanic_id && job.mechanic_id === employee.id) return;
  const assignedIds = Array.isArray(job.mechanicIds) ? job.mechanicIds : [];
  if (assignedIds.some((id) => id === employee.id)) return;
  if (job.id) {
    const link = await tx.repair_job_mechanics.findFirst({ where: { repair_job_id: job.id, employee_id: employee.id }, select: { id: true } });
    if (link) return;
  }
  throw new Error("This repair job is not assigned to you.");
}
async function listRepairJobs(filters = {}) {
  const where = {};
  if (filters.status && filters.status !== "All Statuses") {
    where.job_status = normalizeStatus3(filters.status);
  }
  if (filters.mechanicId) {
    const mechanicId = toBigIntOrNull2(filters.mechanicId);
    if (mechanicId) {
      where.AND = [
        ...where.AND ?? [],
        { OR: [{ mechanic_id: mechanicId }, { repair_job_mechanics: { some: { employee_id: mechanicId } } }] }
      ];
    }
  }
  if (isMechanicOnly(filters.actorRoles)) {
    const scopedMechanicId = await mechanicScope(filters.actorUserId);
    if (!scopedMechanicId) return [];
    const scopeOr = [{ mechanic_id: scopedMechanicId }, { repair_job_mechanics: { some: { employee_id: scopedMechanicId } } }];
    where.AND = [...where.AND ?? [], { OR: scopeOr }];
  }
  if (filters.search && filters.search.trim()) {
    const term = filters.search.trim();
    where.AND = [
      ...where.AND ?? [],
      {
        OR: [
          { job_code: { contains: term } },
          { vehicle_number: { contains: term } },
          { customers: { full_name: { contains: term } } }
        ]
      }
    ];
  }
  const rows = await prisma.repair_jobs.findMany({
    where,
    include: repairJobInclude,
    orderBy: { created_at: "desc" }
  });
  return rows.map(mapSummary);
}
async function getRepairJobById(id, actor2) {
  const row = await prisma.repair_jobs.findUnique({ where: { id }, include: repairJobInclude });
  if (!row) return null;
  if (isMechanicOnly(actor2?.roles)) {
    const scopedMechanicId = await mechanicScope(actor2?.userId);
    const assigned = (row.repair_job_mechanics ?? []).some((m) => m.employee_id === scopedMechanicId) || row.mechanic_id === scopedMechanicId;
    if (!scopedMechanicId || !assigned) return null;
  }
  return mapDetail(row);
}
async function getRepairJobOptions() {
  const walkIn = await ensureWalkInCustomer();
  const totalEmployees = await prisma.employees.count();
  if (totalEmployees === 0) {
    const defaultMechanics = [
      { code: "EMP-001", name: "Kasun Silva", position: "Senior Mechanic" },
      { code: "EMP-002", name: "Ruwan Jayasuriya", position: "Mechanic" },
      { code: "EMP-003", name: "Dinesh Kumara", position: "Electrician" },
      { code: "EMP-004", name: "Ajith Fernando", position: "Mechanic" }
    ];
    for (const m of defaultMechanics) {
      await prisma.employees.upsert({
        where: { employee_code: m.code },
        update: {},
        create: {
          employee_code: m.code,
          full_name: m.name,
          position: m.position,
          phone: "0771234567",
          is_active: true
        }
      }).catch(() => {
      });
    }
  }
  const mechanicUsers = await prisma.users.findMany({
    where: {
      is_active: true,
      user_roles: { some: { roles: { role_name: "Mechanic" } } }
    },
    select: { id: true, full_name: true, phone: true, email: true }
  });
  for (const u of mechanicUsers) {
    const existing = await prisma.employees.findFirst({ where: { user_id: u.id } });
    if (existing) {
      if (!existing.is_active || existing.full_name !== u.full_name || !existing.position) {
        await prisma.employees.update({
          where: { id: existing.id },
          data: {
            is_active: true,
            full_name: u.full_name,
            position: existing.position || "Mechanic",
            phone: existing.phone ?? u.phone ?? null,
            email: existing.email ?? u.email ?? null
          }
        }).catch(() => {
        });
      }
      continue;
    }
    const code = await nextCode3("employees", "employee_code", "EMP");
    await prisma.employees.create({
      data: {
        employee_code: code,
        full_name: u.full_name,
        phone: u.phone ?? null,
        email: u.email ?? null,
        position: "Mechanic",
        is_active: true,
        user_id: u.id
      }
    }).catch(() => {
    });
  }
  const mechanicRoleFilter = [
    { position: { contains: "mechanic", mode: "insensitive" } },
    { department: { contains: "mechanic", mode: "insensitive" } },
    { users: { user_roles: { some: { roles: { role_name: "Mechanic" } } } } }
  ];
  const [customers, vehicles, activeMechanics, parts, vehicleTypes] = await Promise.all([
    prisma.customers.findMany({ orderBy: { full_name: "asc" } }),
    // Do not include relations here: a vehicle can reference a customer or type
    // that no longer exists, which makes Prisma's include throw. Join in memory.
    prisma.vehicles.findMany({ orderBy: { registration_number: "asc" } }),
    prisma.employees.findMany({ where: { is_active: true, OR: mechanicRoleFilter }, orderBy: { full_name: "asc" } }),
    prisma.parts.findMany({ include: { part_stock: true }, where: { is_active: true }, orderBy: { part_name: "asc" } }),
    prisma.vehicle_types.findMany({ orderBy: { type_name: "asc" } })
  ]);
  const customerNameById = new Map(customers.map((c) => [c.id.toString(), c.full_name]));
  const vehicleTypeNameById = new Map(vehicleTypes.map((t) => [t.id.toString(), t.type_name]));
  const mechanicRows = activeMechanics.length > 0 ? activeMechanics : await prisma.employees.findMany({
    where: { OR: mechanicRoleFilter },
    orderBy: { full_name: "asc" }
  });
  return {
    walkInCustomerId: walkIn.id.toString(),
    customers: customers.map((c) => ({ id: c.id.toString(), name: c.full_name, phone: c.phone, email: c.email ?? "", address: c.address ?? "" })),
    vehicles: vehicles.map((v) => ({ id: v.id.toString(), reg: v.registration_number, model: v.model ?? "", make: v.make ?? "", type: vehicleTypeNameById.get(v.vehicle_type_id.toString()) ?? "Vehicle", customerId: v.customer_id.toString(), customerName: customerNameById.get(v.customer_id.toString()) ?? "" })),
    mechanics: mechanicRows.map((m) => ({ id: m.id.toString(), name: m.full_name, designation: m.position ?? m.department ?? "" })),
    parts: parts.map((p) => {
      const stocks = p.part_stock ?? [];
      const newQty = Number(stocks.find((s) => s.condition_type === "BRAND_NEW")?.quantity ?? 0);
      const reconQty = Number(stocks.find((s) => s.condition_type === "RECONDITIONED")?.quantity ?? 0);
      return { id: p.id.toString(), code: p.part_code, name: p.part_name, sellingPrice: Number(p.selling_price ?? 0), newQty, reconQty, active: Boolean(p.is_active) };
    }),
    vehicleTypes: vehicleTypes.map((t) => t.type_name)
  };
}
function normalizeCreateParts(raw2) {
  if (raw2 === void 0 || raw2 === null) return [];
  if (!Array.isArray(raw2)) throw new Error("Spare parts must be a list.");
  const merged = /* @__PURE__ */ new Map();
  raw2.forEach((entry, index) => {
    if (!entry || typeof entry !== "object") {
      throw new Error(`Spare part line ${index + 1} is invalid.`);
    }
    const record = entry;
    const partId = toBigIntOrNull2(record.partId);
    if (!partId) throw new Error(`Spare part line ${index + 1} is missing a valid part.`);
    const condition = toCondition(record.condition);
    const quantity = toPositiveInt(record.quantity, "Quantity");
    let unitPrice = null;
    if (record.unitPrice !== void 0 && record.unitPrice !== null && record.unitPrice !== "") {
      const parsed = Number(record.unitPrice);
      if (!Number.isFinite(parsed) || parsed < 0) {
        throw new Error("Unit price must be a valid non-negative number.");
      }
      unitPrice = round24(parsed);
    }
    const key = `${partId.toString()}:${condition}`;
    const existing = merged.get(key);
    if (existing) {
      existing.quantity += quantity;
      if (unitPrice !== null) existing.unitPrice = unitPrice;
    } else {
      merged.set(key, { partId, condition, quantity, unitPrice });
    }
  });
  return [...merged.values()];
}
async function createRepairJob(input) {
  const requestedParts = normalizeCreateParts(input.parts);
  const otherCharges = Number(input.otherCharges ?? 0);
  if (!Number.isFinite(otherCharges) || otherCharges < 0) {
    throw new Error("Other charges must be a valid non-negative number.");
  }
  const canPriceParts = canSetSellingPrice(input.actorRoles);
  let customerId = toBigIntOrNull2(input.customer?.id);
  if (customerId) {
    const existingCustomer = await prisma.customers.findUnique({ where: { id: customerId } });
    if (!existingCustomer) customerId = null;
  }
  if (!customerId) {
    const fullName = input.customer?.fullName?.trim();
    if (!fullName) {
      const walkIn = await ensureWalkInCustomer();
      customerId = walkIn.id;
    } else {
      const phone = input.customer?.phone?.trim() ?? "";
      if (!phone) throw new Error("Customer phone number is required.");
      const created = await prisma.customers.create({
        data: {
          customer_code: await nextCode3("customers", "customer_code", "CUS"),
          full_name: fullName,
          phone,
          email: input.customer?.email?.trim() || null,
          address: input.customer?.address?.trim() || null
        }
      });
      customerId = created.id;
    }
  }
  if (!customerId) throw new Error("Customer is required.");
  const resolvedCustomerId = customerId;
  let vehicleId = toBigIntOrNull2(input.vehicle?.id);
  let registration = "";
  if (vehicleId) {
    const existingVehicle = await prisma.vehicles.findUnique({ where: { id: vehicleId } });
    if (!existingVehicle) vehicleId = null;
    else registration = existingVehicle.registration_number;
  }
  if (!vehicleId) {
    registration = input.vehicle?.registrationNumber?.trim() ?? "";
    if (!registration) throw new Error("Vehicle registration number is required.");
    const existingByReg = await prisma.vehicles.findUnique({ where: { registration_number: registration } });
    if (existingByReg) {
      vehicleId = existingByReg.id;
    } else {
      const typeName = input.vehicle?.typeName?.trim() || "Car";
      let vehicleType = await prisma.vehicle_types.findUnique({ where: { type_name: typeName } });
      if (!vehicleType) vehicleType = await prisma.vehicle_types.create({ data: { type_name: typeName } });
      const createdVehicle = await prisma.vehicles.create({
        data: {
          vehicle_code: await nextCode3("vehicles", "vehicle_code", "VEH"),
          customer_id: resolvedCustomerId,
          vehicle_type_id: vehicleType.id,
          registration_number: registration,
          model: input.vehicle?.model?.trim() || null,
          make: input.vehicle?.make?.trim() || null,
          year: input.vehicle?.year ?? null,
          colour: input.vehicle?.colour?.trim() || null
        }
      });
      vehicleId = createdVehicle.id;
    }
  }
  const statusCode = "RECEIVED";
  const jobId = await prisma.$transaction(async (tx) => {
    const partIds = requestedParts.map((line) => line.partId);
    const partRows = partIds.length ? await tx.parts.findMany({
      where: { id: { in: partIds } },
      include: { part_stock: true }
    }) : [];
    const partsById = new Map(partRows.map((part) => [part.id.toString(), part]));
    const lines = requestedParts.map((line) => {
      const part = partsById.get(line.partId.toString());
      if (!part) throw new Error("One of the selected spare parts no longer exists.");
      if (!part.is_active) {
        throw new Error(`Part ${part.part_code} is inactive and cannot be added.`);
      }
      const unitPrice = canPriceParts && line.unitPrice !== null ? line.unitPrice : round24(Number(part.selling_price ?? 0));
      if (!Number.isFinite(unitPrice) || unitPrice < 0) {
        throw new Error("Unit price must be a valid non-negative number.");
      }
      return {
        partId: line.partId,
        condition: line.condition,
        quantity: line.quantity,
        unitPrice,
        subtotal: round24(line.quantity * unitPrice)
      };
    });
    const partsTotal = round24(lines.reduce((sum2, line) => sum2 + line.subtotal, 0));
    const estimatedCost = lines.length > 0 ? round24(partsTotal + otherCharges) : round24(Number(input.estimatedCost ?? otherCharges));
    const jobCode = await nextCode3("repair_jobs", "job_code", "JOB", tx);
    const job = await tx.repair_jobs.create({
      data: {
        job_code: jobCode,
        vehicle_number: registration,
        job_status: statusCode,
        description: input.services?.trim() || input.complaint?.trim() || null,
        customer_id: resolvedCustomerId,
        vehicle_id: vehicleId,
        mechanic_id: normalizeMechanicIds(input.mechanicIds ?? input.mechanicId)[0] ?? toBigIntOrNull2(input.mechanicId),
        priority: normalizePriority(input.priority),
        complaint: input.complaint?.trim() || null,
        inspection_notes: input.inspectionNotes?.trim() || null,
        additional_notes: input.additionalNotes?.trim() || null,
        estimated_completion: input.expectedCompletion ? new Date(input.expectedCompletion) : null,
        estimated_cost: estimatedCost,
        ...input.receivedAt ? { created_at: new Date(input.receivedAt) } : {}
      }
    });
    const mechanicIds = normalizeMechanicIds(input.mechanicIds ?? input.mechanicId);
    if (mechanicIds.length > 0) {
      await tx.repair_job_mechanics.createMany({
        data: mechanicIds.map((employeeId) => ({ repair_job_id: job.id, employee_id: employeeId }))
      });
    }
    for (const line of lines) {
      const partLine = await tx.repair_job_parts.create({
        data: {
          repair_job_id: job.id,
          part_id: line.partId,
          condition_type: line.condition,
          quantity: line.quantity,
          unit_price: line.unitPrice,
          subtotal: line.subtotal,
          stock_status: "ISSUED"
        }
      });
      await applyStockDelta({
        tx,
        partId: line.partId,
        condition: line.condition,
        delta: -line.quantity,
        movementType: "REPAIR_ISSUE",
        referenceType: "REPAIR_JOB_PART",
        referenceId: partLine.id,
        reason: `Repair issue ${job.job_code} / ${partsById.get(line.partId.toString())?.part_code ?? line.partId}`,
        userId: input.createdBy ?? null
      });
    }
    await tx.repair_job_status_history.create({
      data: {
        repair_job_id: job.id,
        new_status: statusCode,
        notes: lines.length > 0 ? `Repair job created with ${lines.length} spare-part line(s); stock deducted on add.` : "Repair job created.",
        changed_by: input.createdBy ?? null
      }
    });
    return job.id;
  });
  const row = await prisma.repair_jobs.findUnique({ where: { id: jobId }, include: repairJobInclude });
  if (!row) throw new Error("Repair job could not be loaded after creation.");
  return mapDetail(row);
}
function isManagerOrAdmin2(roles) {
  return Array.isArray(roles) && (roles.includes("Administrator") || roles.includes("Manager"));
}
function canSetSellingPrice(roles) {
  return Array.isArray(roles) && roles.some((role) => ["Administrator", "Manager", "Cashier"].includes(role));
}
async function assertInvoiceAmendable(tx, repairJobId, actorRoles) {
  const invoice = await tx.invoices.findFirst({
    where: { repair_job_id: repairJobId },
    orderBy: { id: "asc" },
    select: { invoice_status: true }
  });
  const locked = invoice?.invoice_status === "PAID" || invoice?.invoice_status === "CANCELLED";
  if (locked && !isManagerOrAdmin2(actorRoles)) {
    throw new Error(
      "This repair invoice is finalized. Only an Administrator/Manager can amend it."
    );
  }
  return locked;
}
function assertJobEditable(job, actorRoles, allowReopen = false) {
  const status = String(job.job_status ?? "");
  if (status === "CANCELLED") {
    if (!isManagerOrAdmin2(actorRoles)) throw new Error("Cancelled jobs cannot be modified. An authorized manager/admin must reopen the job.");
    if (!allowReopen) throw new Error("Cancelled jobs cannot be modified. Reopen the job with an authorized status change first.");
  }
  if (status === "COMPLETED" || status === "DELIVERED") {
    if (!isManagerOrAdmin2(actorRoles) || !allowReopen) {
      throw new Error("Completed/delivered jobs cannot be modified without an authorized reopen/amendment (manager/admin status change).");
    }
  }
}
async function updateRepairJob(id, input) {
  const existing = await prisma.repair_jobs.findUnique({ where: { id } });
  if (!existing) throw new Error("Repair job not found.");
  await assertMechanicAssignment(prisma, existing, input.changedBy, input.actorRoles);
  const nextStatusCode = input.status !== void 0 ? normalizeStatus3(input.status) : null;
  const reopening = !!nextStatusCode && ["COMPLETED", "DELIVERED", "CANCELLED"].includes(String(existing.job_status)) && !["COMPLETED", "DELIVERED", "CANCELLED"].includes(nextStatusCode);
  if (reopening && !isManagerOrAdmin2(input.actorRoles)) {
    throw new Error("Only an Administrator/Manager can reopen a completed or cancelled job.");
  }
  if (nextStatusCode === "CANCELLED" && String(existing.job_status) !== "CANCELLED") {
    const issuedCount = await prisma.repair_job_parts.count({
      where: { repair_job_id: id, stock_status: "ISSUED" }
    });
    if (issuedCount > 0) {
      throw new Error("Return all issued parts before cancelling this repair job.");
    }
  }
  const recordFieldsOnly = (input.customer !== void 0 || input.vehicle !== void 0 || input.complaint !== void 0 || input.inspectionNotes !== void 0 || input.additionalNotes !== void 0) && input.status === void 0 && input.expectedCompletion === void 0 && input.priority === void 0 && input.mechanicId === void 0 && input.mechanicIds === void 0 && input.services === void 0 && input.estimatedCost === void 0;
  if (!recordFieldsOnly) assertJobEditable(existing, input.actorRoles, reopening);
  const data = { updated_at: /* @__PURE__ */ new Date() };
  if (input.expectedCompletion !== void 0) data.estimated_completion = input.expectedCompletion ? new Date(input.expectedCompletion) : null;
  if (input.priority !== void 0) data.priority = normalizePriority(input.priority);
  if (input.mechanicIds !== void 0) {
    const ids = normalizeMechanicIds(input.mechanicIds ?? []);
    data.mechanic_id = ids[0] ?? null;
  } else if (input.mechanicId !== void 0) {
    data.mechanic_id = toBigIntOrNull2(input.mechanicId);
  }
  if (input.services !== void 0) data.description = input.services || null;
  if (input.complaint !== void 0) data.complaint = input.complaint || null;
  if (input.inspectionNotes !== void 0) data.inspection_notes = input.inspectionNotes || null;
  if (input.additionalNotes !== void 0) data.additional_notes = input.additionalNotes || null;
  if (input.estimatedCost !== void 0) data.estimated_cost = input.estimatedCost;
  if (nextStatusCode) data.job_status = nextStatusCode;
  if (input.customer) {
    const customerId = existing.customer_id;
    if (!customerId) throw new Error("This repair job has no linked customer record to update.");
    const patch = input.customer;
    const customerData = { updated_at: /* @__PURE__ */ new Date() };
    if (patch.fullName !== void 0) {
      const fullName = patch.fullName.trim();
      if (!fullName) throw new Error("Customer name is required.");
      customerData.full_name = fullName;
    }
    if (patch.phone !== void 0) {
      const phone = patch.phone.trim();
      if (!phone) throw new Error("Customer phone number is required.");
      customerData.phone = phone;
    }
    if (patch.email !== void 0) customerData.email = patch.email.trim() || null;
    if (patch.address !== void 0) customerData.address = patch.address.trim() || null;
    await prisma.customers.update({ where: { id: customerId }, data: customerData });
  }
  if (input.vehicle) {
    const vehicleId = existing.vehicle_id;
    if (!vehicleId) throw new Error("This repair job has no linked vehicle record to update.");
    const patch = input.vehicle;
    const vehicleData = { updated_at: /* @__PURE__ */ new Date() };
    if (patch.registrationNumber !== void 0) {
      const registration = patch.registrationNumber.trim();
      if (!registration) throw new Error("Vehicle registration number is required.");
      const conflict = await prisma.vehicles.findFirst({
        where: { registration_number: registration, id: { not: vehicleId } },
        select: { id: true }
      });
      if (conflict) {
        throw new Error(`Registration ${registration} is already used by another vehicle.`);
      }
      vehicleData.registration_number = registration;
      data.vehicle_number = registration;
    }
    if (patch.typeName !== void 0) {
      const typeName = patch.typeName.trim() || "Car";
      let vehicleType = await prisma.vehicle_types.findUnique({ where: { type_name: typeName } });
      if (!vehicleType) vehicleType = await prisma.vehicle_types.create({ data: { type_name: typeName } });
      vehicleData.vehicle_type_id = vehicleType.id;
    }
    if (patch.make !== void 0) vehicleData.make = patch.make.trim() || null;
    if (patch.model !== void 0) vehicleData.model = patch.model.trim() || null;
    if (patch.year !== void 0) {
      if (patch.year === null || patch.year === "") {
        vehicleData.year = null;
      } else {
        const year = Number(patch.year);
        if (!Number.isInteger(year) || year < 1900 || year > 2200) {
          throw new Error("Enter a valid vehicle year.");
        }
        vehicleData.year = year;
      }
    }
    if (patch.colour !== void 0) vehicleData.colour = patch.colour.trim() || null;
    await prisma.vehicles.update({ where: { id: vehicleId }, data: vehicleData });
  }
  await prisma.$transaction(async (tx) => {
    await tx.repair_jobs.update({ where: { id }, data });
    if (input.mechanicIds !== void 0) {
      const ids = normalizeMechanicIds(input.mechanicIds ?? []);
      await tx.repair_job_mechanics.deleteMany({ where: { repair_job_id: id } });
      if (ids.length > 0) {
        const existingMechanics = await tx.repair_job_mechanics.findMany({
          where: { repair_job_id: id, employee_id: { in: ids } },
          select: { employee_id: true }
        });
        const existingIds = new Set(existingMechanics.map((row2) => row2.employee_id));
        const newIds = ids.filter((employeeId) => !existingIds.has(employeeId));
        if (newIds.length > 0) {
          await tx.repair_job_mechanics.createMany({
            data: newIds.map((employeeId) => ({ repair_job_id: id, employee_id: employeeId }))
          });
        }
      }
    } else if (input.mechanicId !== void 0) {
      const single = toBigIntOrNull2(input.mechanicId);
      await tx.repair_job_mechanics.deleteMany({ where: { repair_job_id: id } });
      if (single) await tx.repair_job_mechanics.create({ data: { repair_job_id: id, employee_id: single } });
    }
  });
  if (nextStatusCode && nextStatusCode !== existing.job_status) {
    await prisma.repair_job_status_history.create({
      data: {
        repair_job_id: id,
        old_status: existing.job_status,
        new_status: nextStatusCode,
        notes: input.notes?.trim() || (reopening ? "Job reopened by authorized user." : null),
        changed_by: input.changedBy ?? null
      }
    });
  }
  const row = await prisma.repair_jobs.findUnique({ where: { id }, include: repairJobInclude });
  if (!row) throw new Error("Repair job could not be loaded after update.");
  return mapDetail(row);
}
async function updateRepairJobStatus(id, status, notes, changedBy, actorRoles) {
  return updateRepairJob(id, { status, notes, changedBy, actorRoles });
}
async function recalcRepairEstimatedCost(tx, repairJobId) {
  const parts = await tx.repair_job_parts.findMany({ where: { repair_job_id: repairJobId } });
  const labour = await tx.repair_job_labour.findMany({ where: { repair_job_id: repairJobId } });
  const partsTotal = parts.filter((p) => p.stock_status !== "RETURNED").reduce((sum2, p) => sum2 + Number(p.subtotal ?? 0), 0);
  const labourTotal = labour.reduce((sum2, l) => sum2 + Number(l.subtotal ?? 0), 0);
  const total = round24(partsTotal + labourTotal);
  await tx.repair_jobs.update({ where: { id: repairJobId }, data: { estimated_cost: total, updated_at: /* @__PURE__ */ new Date() } });
  return total;
}
async function addRepairJobPart(repairJobId, input, userId, actorRoles) {
  const partId = toBigIntOrNull2(input.partId);
  if (!partId) throw new Error("Part is required.");
  const condition = toCondition(input.condition);
  const quantity = toPositiveInt(input.quantity, "Quantity");
  const note = String(input.reason ?? input.notes ?? "").trim();
  return prisma.$transaction(async (tx) => {
    const job = await tx.repair_jobs.findUnique({ where: { id: repairJobId } });
    if (!job) throw new Error("Repair job not found.");
    await assertMechanicAssignment(tx, job, userId, actorRoles);
    assertJobEditable(job, actorRoles, false);
    const part = await tx.parts.findUnique({ where: { id: partId }, include: { part_stock: true } });
    if (!part) throw new Error("Part not found.");
    if (!part.is_active) throw new Error("Inactive parts cannot be requested.");
    const requestedPrice = canSetSellingPrice(actorRoles) && input.unitPrice !== void 0 && input.unitPrice !== null && input.unitPrice !== "" ? Number(input.unitPrice) : Number(part.selling_price ?? 0);
    if (!Number.isFinite(requestedPrice) || requestedPrice < 0) throw new Error("Unit price must be valid.");
    const partLine = await tx.repair_job_parts.create({
      data: {
        repair_job_id: repairJobId,
        part_id: partId,
        condition_type: condition,
        quantity,
        unit_price: requestedPrice,
        subtotal: round24(quantity * requestedPrice),
        stock_status: "ISSUED"
      }
    });
    await applyStockDelta({
      tx,
      partId,
      condition,
      delta: -quantity,
      movementType: "REPAIR_ISSUE",
      referenceType: "REPAIR_JOB_PART",
      referenceId: partLine.id,
      reason: `Repair issue ${job.job_code} / ${part.part_code}`,
      userId: userId ?? null
    });
    await recalcRepairEstimatedCost(tx, repairJobId);
    await syncInvoiceIfPresent(tx, repairJobId, userId, false);
    await tx.repair_job_status_history.create({
      data: {
        repair_job_id: repairJobId,
        old_status: job.job_status,
        new_status: job.job_status,
        notes: `Part added and stock deducted: ${part.part_name} (${part.part_code}) x${quantity} [${condition}]${note ? ` - ${note}` : ""}`,
        changed_by: userId ?? null
      }
    });
    const row = await tx.repair_jobs.findUnique({ where: { id: repairJobId }, include: repairJobInclude });
    if (!row) throw new Error("Repair job could not be loaded.");
    return mapDetail(row);
  });
}
async function updateRepairJobPart(repairJobPartId, input, userId, actorRoles, expectedJobId) {
  return prisma.$transaction(async (tx) => {
    const line = await tx.repair_job_parts.findUnique({ where: { id: repairJobPartId }, include: { repair_jobs: true, parts: true } });
    if (!line || expectedJobId !== void 0 && line.repair_job_id !== expectedJobId) {
      throw new Error("Repair job part not found for this repair job.");
    }
    await assertMechanicAssignment(tx, line.repair_jobs, userId, actorRoles);
    assertJobEditable(line.repair_jobs, actorRoles, false);
    if (line.stock_status === "RETURNED") {
      throw new Error("Returned part lines cannot be edited.");
    }
    const quantity = input.quantity !== void 0 ? toPositiveInt(input.quantity, "Quantity") : Number(line.quantity);
    const unitPrice = canSetSellingPrice(actorRoles) && input.unitPrice !== void 0 && input.unitPrice !== "" ? Number(input.unitPrice) : Number(line.unit_price);
    if (!Number.isFinite(unitPrice) || unitPrice < 0) throw new Error("Unit price must be valid.");
    const condition = input.condition ? toCondition(input.condition) : line.condition_type;
    const oldQty = Number(line.quantity);
    const oldCondition = line.condition_type;
    if (line.stock_status === "ISSUED") {
      const invoiceLocked = await assertInvoiceAmendable(tx, line.repair_job_id, actorRoles);
      if (condition !== oldCondition) {
        await applyStockDelta({
          tx,
          partId: line.part_id,
          condition: oldCondition,
          delta: oldQty,
          movementType: "REPAIR_RETURN",
          referenceType: "REPAIR_JOB_PART_EDIT",
          referenceId: repairJobPartId,
          reason: `Repair part edit return ${line.repair_jobs.job_code} / ${line.parts.part_code}`,
          userId: userId ?? null
        });
        await applyStockDelta({
          tx,
          partId: line.part_id,
          condition,
          delta: -quantity,
          movementType: "REPAIR_ISSUE",
          referenceType: "REPAIR_JOB_PART_EDIT",
          referenceId: repairJobPartId,
          reason: `Repair part edit issue ${line.repair_jobs.job_code} / ${line.parts.part_code}`,
          userId: userId ?? null
        });
      } else if (quantity !== oldQty) {
        const delta = oldQty - quantity;
        await applyStockDelta({
          tx,
          partId: line.part_id,
          condition: oldCondition,
          delta,
          movementType: delta > 0 ? "REPAIR_RETURN" : "REPAIR_ISSUE",
          referenceType: "REPAIR_JOB_PART_EDIT",
          referenceId: repairJobPartId,
          reason: `Repair part quantity edit ${line.repair_jobs.job_code} / ${line.parts.part_code}`,
          userId: userId ?? null
        });
      }
      await tx.repair_job_parts.update({
        where: { id: repairJobPartId },
        data: { quantity, unit_price: unitPrice, subtotal: round24(quantity * unitPrice), condition_type: condition }
      });
      await recalcRepairEstimatedCost(tx, line.repair_job_id);
      await syncRepairJobInvoice(tx, line.repair_job_id, userId ?? null, { allowLocked: invoiceLocked });
      await tx.repair_job_status_history.create({
        data: {
          repair_job_id: line.repair_job_id,
          old_status: line.repair_jobs.job_status,
          new_status: line.repair_jobs.job_status,
          notes: `Issued part updated: ${line.parts.part_name} (${line.parts.part_code}) x${quantity} [${condition}]`,
          changed_by: userId ?? null
        }
      });
      const row2 = await tx.repair_jobs.findUnique({ where: { id: line.repair_job_id }, include: repairJobInclude });
      if (!row2) throw new Error("Repair job could not be loaded.");
      return mapDetail(row2);
    }
    await tx.repair_job_parts.update({
      where: { id: repairJobPartId },
      data: { quantity, unit_price: unitPrice, subtotal: round24(quantity * unitPrice), condition_type: condition }
    });
    await recalcRepairEstimatedCost(tx, line.repair_job_id);
    await tx.repair_job_status_history.create({
      data: {
        repair_job_id: line.repair_job_id,
        old_status: line.repair_jobs.job_status,
        new_status: line.repair_jobs.job_status,
        notes: `Requested part updated: ${line.parts.part_name} (${line.parts.part_code}) x${quantity} [${condition}]`,
        changed_by: userId ?? null
      }
    });
    const row = await tx.repair_jobs.findUnique({ where: { id: line.repair_job_id }, include: repairJobInclude });
    if (!row) throw new Error("Repair job could not be loaded.");
    return mapDetail(row);
  });
}
async function removeRepairJobPart(repairJobPartId, userId, actorRoles, expectedJobId) {
  return prisma.$transaction(async (tx) => {
    const line = await tx.repair_job_parts.findUnique({ where: { id: repairJobPartId }, include: { repair_jobs: true, parts: true } });
    if (!line || expectedJobId !== void 0 && line.repair_job_id !== expectedJobId) {
      throw new Error("Repair job part not found for this repair job.");
    }
    await assertMechanicAssignment(tx, line.repair_jobs, userId, actorRoles);
    assertJobEditable(line.repair_jobs, actorRoles, false);
    if (line.stock_status === "ISSUED") {
      const invoiceLocked = await assertInvoiceAmendable(tx, line.repair_job_id, actorRoles);
      await applyStockDelta({
        tx,
        partId: line.part_id,
        condition: line.condition_type,
        delta: Number(line.quantity),
        movementType: "REPAIR_RETURN",
        referenceType: "REPAIR_JOB_PART_REMOVE",
        referenceId: repairJobPartId,
        reason: `Repair part removed ${line.repair_jobs.job_code} / ${line.parts.part_code}`,
        userId: userId ?? null
      });
      await tx.repair_job_parts.delete({ where: { id: repairJobPartId } });
      await recalcRepairEstimatedCost(tx, line.repair_job_id);
      await syncRepairJobInvoice(tx, line.repair_job_id, userId ?? null, { allowLocked: invoiceLocked });
      await tx.repair_job_status_history.create({
        data: { repair_job_id: line.repair_job_id, old_status: line.repair_jobs.job_status, new_status: line.repair_jobs.job_status, notes: `Issued part removed & stock returned: ${line.parts.part_name} (${line.parts.part_code}) x${Number(line.quantity)}`, changed_by: userId ?? null }
      });
      const row2 = await tx.repair_jobs.findUnique({ where: { id: line.repair_job_id }, include: repairJobInclude });
      if (!row2) throw new Error("Repair job could not be loaded.");
      return mapDetail(row2);
    }
    if (line.stock_status !== "REQUESTED") {
      throw new Error("Only requested/issued parts can be removed. Returned parts cannot be removed.");
    }
    await tx.repair_job_parts.delete({ where: { id: repairJobPartId } });
    await recalcRepairEstimatedCost(tx, line.repair_job_id);
    await tx.repair_job_status_history.create({
      data: { repair_job_id: line.repair_job_id, old_status: line.repair_jobs.job_status, new_status: line.repair_jobs.job_status, notes: `Requested part removed: ${line.parts.part_name} (${line.parts.part_code}) x${Number(line.quantity)}`, changed_by: userId ?? null }
    });
    const row = await tx.repair_jobs.findUnique({ where: { id: line.repair_job_id }, include: repairJobInclude });
    if (!row) throw new Error("Repair job could not be loaded.");
    return mapDetail(row);
  });
}
async function issueRepairJobPart(repairJobPartId, userId, quantityToIssue, actorRoles, expectedJobId) {
  return prisma.$transaction(async (tx) => {
    const line = await tx.repair_job_parts.findUnique({ where: { id: repairJobPartId }, include: { parts: true, repair_jobs: true } });
    if (!line || expectedJobId !== void 0 && line.repair_job_id !== expectedJobId) {
      throw new Error("Repair job part not found for this repair job.");
    }
    assertJobEditable(line.repair_jobs, actorRoles, false);
    if (String(line.repair_jobs.job_status) === "CANCELLED") throw new Error("Cannot issue parts for a cancelled job.");
    if (line.stock_status === "ISSUED") {
      const row2 = await tx.repair_jobs.findUnique({ where: { id: line.repair_job_id }, include: repairJobInclude });
      if (!row2) throw new Error("Repair job could not be loaded.");
      return { job: mapDetail(row2), alreadyIssued: true };
    }
    if (line.stock_status === "RETURNED") throw new Error("Returned part lines cannot be issued.");
    const qty = quantityToIssue !== void 0 ? toPositiveInt(quantityToIssue, "Issue quantity") : Number(line.quantity);
    if (qty > Number(line.quantity)) throw new Error("Cannot issue more than requested quantity.");
    const part = line.parts;
    if (!part.is_active) throw new Error("Inactive parts cannot be issued.");
    const existingMovement = await tx.stock_movements.findFirst({
      where: { reference_type: "REPAIR_JOB_PART", reference_id: repairJobPartId, movement_type: "REPAIR_ISSUE" },
      select: { id: true }
    });
    if (existingMovement) {
      await tx.repair_job_parts.update({ where: { id: repairJobPartId }, data: { stock_status: "ISSUED" } });
      await recalcRepairEstimatedCost(tx, line.repair_job_id);
      await syncRepairJobInvoice(tx, line.repair_job_id, userId ?? null, { allowLocked: true });
      const row2 = await tx.repair_jobs.findUnique({ where: { id: line.repair_job_id }, include: repairJobInclude });
      if (!row2) throw new Error("Repair job could not be loaded.");
      return { job: mapDetail(row2), alreadyIssued: true };
    }
    const invoiceLocked = await assertInvoiceAmendable(tx, line.repair_job_id, actorRoles);
    await applyStockDelta({
      tx,
      partId: line.part_id,
      condition: line.condition_type,
      delta: -qty,
      movementType: "REPAIR_ISSUE",
      referenceType: "REPAIR_JOB_PART",
      referenceId: repairJobPartId,
      reason: `Repair issue ${line.repair_jobs.job_code} / ${part.part_code}`,
      userId: userId ?? null
    });
    if (qty === Number(line.quantity)) {
      await tx.repair_job_parts.update({ where: { id: repairJobPartId }, data: { stock_status: "ISSUED" } });
    } else {
      await tx.repair_job_parts.update({ where: { id: repairJobPartId }, data: { quantity: qty, subtotal: round24(qty * Number(line.unit_price)), stock_status: "ISSUED" } });
      const remaining = Number(line.quantity) - qty;
      await tx.repair_job_parts.create({
        data: {
          repair_job_id: line.repair_job_id,
          part_id: line.part_id,
          condition_type: line.condition_type,
          quantity: remaining,
          unit_price: line.unit_price,
          subtotal: round24(remaining * Number(line.unit_price)),
          stock_status: "REQUESTED",
          created_at: line.created_at
        }
      });
    }
    await tx.repair_job_status_history.create({
      data: {
        repair_job_id: line.repair_job_id,
        old_status: line.repair_jobs.job_status,
        new_status: line.repair_jobs.job_status,
        notes: `Part issued: ${part.part_name} (${part.part_code}) x${qty} [${line.condition_type}]${invoiceLocked ? " (finalized invoice amended by authorized user)" : ""}`,
        changed_by: userId ?? null
      }
    });
    await recalcRepairEstimatedCost(tx, line.repair_job_id);
    await syncRepairJobInvoice(tx, line.repair_job_id, userId ?? null, { allowLocked: invoiceLocked });
    const row = await tx.repair_jobs.findUnique({ where: { id: line.repair_job_id }, include: repairJobInclude });
    if (!row) throw new Error("Repair job could not be loaded.");
    return { job: mapDetail(row), alreadyIssued: false };
  });
}
async function returnRepairJobPart(repairJobPartId, userId, quantityToReturn, actorRoles, expectedJobId) {
  return prisma.$transaction(async (tx) => {
    const line = await tx.repair_job_parts.findUnique({ where: { id: repairJobPartId }, include: { parts: true, repair_jobs: true } });
    if (!line || expectedJobId !== void 0 && line.repair_job_id !== expectedJobId) {
      throw new Error("Repair job part not found for this repair job.");
    }
    assertJobEditable(line.repair_jobs, actorRoles, false);
    if (line.stock_status !== "ISSUED") throw new Error("Only issued parts can be returned.");
    const qty = quantityToReturn !== void 0 ? toPositiveInt(quantityToReturn, "Return quantity") : Number(line.quantity);
    const outstanding = Number(line.quantity);
    if (qty > outstanding) throw new Error(`Cannot return more than outstanding issued quantity (${outstanding}).`);
    const invoiceLocked = await assertInvoiceAmendable(tx, line.repair_job_id, actorRoles);
    await applyStockDelta({
      tx,
      partId: line.part_id,
      condition: line.condition_type,
      delta: qty,
      movementType: "REPAIR_RETURN",
      referenceType: "REPAIR_JOB_PART_RETURN",
      referenceId: repairJobPartId,
      reason: `Repair return ${line.repair_jobs.job_code} / ${line.parts.part_code}`,
      userId: userId ?? null
    });
    const remaining = Number(line.quantity) - qty;
    if (remaining === 0) {
      await tx.repair_job_parts.update({ where: { id: repairJobPartId }, data: { stock_status: "RETURNED" } });
    } else {
      await tx.repair_job_parts.update({ where: { id: repairJobPartId }, data: { quantity: remaining, subtotal: round24(remaining * Number(line.unit_price)), stock_status: "ISSUED" } });
      await tx.repair_job_parts.create({
        data: {
          repair_job_id: line.repair_job_id,
          part_id: line.part_id,
          condition_type: line.condition_type,
          quantity: qty,
          unit_price: line.unit_price,
          subtotal: round24(qty * Number(line.unit_price)),
          stock_status: "RETURNED"
        }
      });
    }
    await tx.repair_job_status_history.create({
      data: {
        repair_job_id: line.repair_job_id,
        old_status: line.repair_jobs.job_status,
        new_status: line.repair_jobs.job_status,
        notes: `Part returned: ${line.parts.part_name} (${line.parts.part_code}) x${qty} [${line.condition_type}]${invoiceLocked ? " (finalized invoice amended by authorized user)" : ""}`,
        changed_by: userId ?? null
      }
    });
    await recalcRepairEstimatedCost(tx, line.repair_job_id);
    await syncRepairJobInvoice(tx, line.repair_job_id, userId ?? null, { allowLocked: invoiceLocked });
    const row = await tx.repair_jobs.findUnique({ where: { id: line.repair_job_id }, include: repairJobInclude });
    if (!row) throw new Error("Repair job could not be loaded.");
    return mapDetail(row);
  });
}
async function syncInvoiceIfPresent(tx, repairJobId, userId, allowLocked) {
  const existing = await tx.invoices.findFirst({
    where: { repair_job_id: repairJobId },
    select: { id: true }
  });
  if (!existing) return;
  await syncRepairJobInvoice(tx, repairJobId, userId ?? null, { allowLocked });
}
async function addRepairJobLabour(repairJobId, input, userId, actorRoles) {
  const description = String(input.description ?? "").trim();
  if (!description) throw new Error("Labour description is required.");
  const quantity = toPositiveInt(input.quantity ?? 1, "Quantity");
  const unitPrice = Number(input.unitPrice ?? 0);
  if (!Number.isFinite(unitPrice) || unitPrice < 0) {
    throw new Error("Unit price must be a valid non-negative number.");
  }
  const subtotal = round24(quantity * unitPrice);
  return prisma.$transaction(async (tx) => {
    const job = await tx.repair_jobs.findUnique({ where: { id: repairJobId } });
    if (!job) throw new Error("Repair job not found.");
    await assertMechanicAssignment(tx, job, userId, actorRoles);
    assertJobEditable(job, actorRoles, false);
    const invoiceLocked = await assertInvoiceAmendable(tx, repairJobId, actorRoles);
    await tx.repair_job_labour.create({
      data: {
        repair_job_id: repairJobId,
        description,
        quantity,
        unit_price: unitPrice,
        subtotal
      }
    });
    await recalcRepairEstimatedCost(tx, repairJobId);
    await tx.repair_job_status_history.create({
      data: {
        repair_job_id: repairJobId,
        old_status: job.job_status,
        new_status: job.job_status,
        notes: `Labour added: ${description} x${quantity}`,
        changed_by: userId ?? null
      }
    });
    await syncInvoiceIfPresent(tx, repairJobId, userId, invoiceLocked);
    const row = await tx.repair_jobs.findUnique({ where: { id: repairJobId }, include: repairJobInclude });
    if (!row) throw new Error("Repair job could not be loaded.");
    return mapDetail(row);
  });
}
async function updateRepairJobLabour(repairJobId, labourId, input, userId, actorRoles) {
  return prisma.$transaction(async (tx) => {
    const line = await tx.repair_job_labour.findUnique({ where: { id: labourId } });
    if (!line || line.repair_job_id !== repairJobId) {
      throw new Error("Repair job labour line not found for this repair job.");
    }
    const job = await tx.repair_jobs.findUnique({ where: { id: repairJobId } });
    if (!job) throw new Error("Repair job not found.");
    await assertMechanicAssignment(tx, job, userId, actorRoles);
    assertJobEditable(job, actorRoles, false);
    const invoiceLocked = await assertInvoiceAmendable(tx, repairJobId, actorRoles);
    const description = input.description !== void 0 ? String(input.description ?? "").trim() : line.description;
    if (!description) throw new Error("Labour description is required.");
    const quantity = input.quantity !== void 0 ? toPositiveInt(input.quantity, "Quantity") : Number(line.quantity);
    const unitPrice = input.unitPrice !== void 0 ? Number(input.unitPrice) : Number(line.unit_price);
    if (!Number.isFinite(unitPrice) || unitPrice < 0) {
      throw new Error("Unit price must be a valid non-negative number.");
    }
    const subtotal = round24(quantity * unitPrice);
    await tx.repair_job_labour.update({
      where: { id: labourId },
      data: { description, quantity, unit_price: unitPrice, subtotal }
    });
    await recalcRepairEstimatedCost(tx, repairJobId);
    await tx.repair_job_status_history.create({
      data: {
        repair_job_id: repairJobId,
        old_status: job.job_status,
        new_status: job.job_status,
        notes: `Labour updated: ${description} x${quantity}`,
        changed_by: userId ?? null
      }
    });
    await syncInvoiceIfPresent(tx, repairJobId, userId, invoiceLocked);
    const row = await tx.repair_jobs.findUnique({ where: { id: repairJobId }, include: repairJobInclude });
    if (!row) throw new Error("Repair job could not be loaded.");
    return mapDetail(row);
  });
}
async function removeRepairJobLabour(repairJobId, labourId, userId, actorRoles) {
  return prisma.$transaction(async (tx) => {
    const line = await tx.repair_job_labour.findUnique({ where: { id: labourId } });
    if (!line || line.repair_job_id !== repairJobId) {
      throw new Error("Repair job labour line not found for this repair job.");
    }
    const job = await tx.repair_jobs.findUnique({ where: { id: repairJobId } });
    if (!job) throw new Error("Repair job not found.");
    await assertMechanicAssignment(tx, job, userId, actorRoles);
    assertJobEditable(job, actorRoles, false);
    const invoiceLocked = await assertInvoiceAmendable(tx, repairJobId, actorRoles);
    await tx.repair_job_labour.delete({ where: { id: labourId } });
    await recalcRepairEstimatedCost(tx, repairJobId);
    await tx.repair_job_status_history.create({
      data: {
        repair_job_id: repairJobId,
        old_status: job.job_status,
        new_status: job.job_status,
        notes: `Labour removed: ${line.description} x${Number(line.quantity)}`,
        changed_by: userId ?? null
      }
    });
    await syncInvoiceIfPresent(tx, repairJobId, userId, invoiceLocked);
    const row = await tx.repair_jobs.findUnique({ where: { id: repairJobId }, include: repairJobInclude });
    if (!row) throw new Error("Repair job could not be loaded.");
    return mapDetail(row);
  });
}
async function deleteRepairJob(id) {
  await prisma.$transaction(async (tx) => {
    const existing = await tx.repair_jobs.findUnique({ where: { id } });
    if (!existing) throw new Error("Repair job not found.");
    const invoiceCount = await tx.invoices.count({ where: { repair_job_id: id } });
    if (invoiceCount > 0) {
      throw new Error("Repair job has an invoice and cannot be deleted. Keep the record for audit and amend it instead.");
    }
    const issuedParts = await tx.repair_job_parts.findMany({
      where: { repair_job_id: id, stock_status: "ISSUED" },
      include: { parts: { select: { part_code: true } } }
    });
    for (const line of issuedParts) {
      await applyStockDelta({
        tx,
        partId: line.part_id,
        condition: line.condition_type,
        delta: Number(line.quantity),
        movementType: "REPAIR_RETURN",
        referenceType: "REPAIR_JOB_PART_RETURN",
        referenceId: line.id,
        reason: `Repair job deleted / ${line.parts?.part_code ?? line.part_id}`,
        userId: null
      });
    }
    await tx.repair_job_status_history.deleteMany({ where: { repair_job_id: id } });
    await tx.repair_job_parts.deleteMany({ where: { repair_job_id: id } });
    await tx.repair_job_labour.deleteMany({ where: { repair_job_id: id } });
    await tx.repair_jobs.delete({ where: { id } });
  });
}

// backend/src/controllers/repairJob.controller.ts
async function writeAudit2(req, res, action, recordId, description) {
  const authUser = res.locals.authUser;
  if (!authUser) return;
  try {
    const ip = req.ip || req.socket.remoteAddress || null;
    await prisma.audit_logs.create({
      data: {
        user_id: BigInt(authUser.id),
        action,
        table_name: "repair_jobs",
        record_id: recordId,
        description,
        ip_address: ip ? String(ip) : null
      }
    });
  } catch (auditError) {
    console.error("Failed to write repair job audit log:", auditError);
  }
}
function parseId2(value) {
  try {
    return BigInt(String(value));
  } catch {
    return null;
  }
}
function actor(req, res) {
  const authUser = res.locals.authUser;
  return {
    userId: authUser ? BigInt(authUser.id) : void 0,
    roles: Array.isArray(authUser?.roles) ? authUser.roles : [],
    isManagerOrAdmin: Array.isArray(authUser?.roles) && (authUser.roles.includes("Administrator") || authUser.roles.includes("Manager"))
  };
}
var listRepairJobsHandler = async (req, res) => {
  try {
    const authUser = res.locals.authUser;
    const jobs = await listRepairJobs({
      search: typeof req.query.search === "string" ? req.query.search : void 0,
      status: typeof req.query.status === "string" ? req.query.status : void 0,
      mechanicId: typeof req.query.mechanic_id === "string" ? req.query.mechanic_id : void 0,
      actorUserId: authUser?.id,
      actorRoles: authUser?.roles
    });
    res.status(200).json({ success: true, data: jobs, count: jobs.length });
  } catch (error) {
    console.error("List repair jobs error:", error);
    res.status(500).json({ success: false, message: "Unable to load repair jobs." });
  }
};
var getRepairJobOptionsHandler = async (_req, res) => {
  try {
    const options = await getRepairJobOptions();
    res.status(200).json({ success: true, data: options });
  } catch (error) {
    console.error("Repair job options error:", error);
    res.status(500).json({ success: false, message: "Unable to load repair job form options." });
  }
};
var getNextRepairJobCodeHandler = async (_req, res) => {
  try {
    const jobCode = await getNextRepairJobCode();
    res.status(200).json({ success: true, data: { jobCode } });
  } catch (error) {
    console.error("Next repair job code error:", error);
    res.status(500).json({ success: false, message: "Unable to generate the next job ID." });
  }
};
var getRepairJobHandler = async (req, res) => {
  try {
    const id = parseId2(req.params.id);
    if (!id) {
      res.status(400).json({ success: false, message: "Invalid repair job id." });
      return;
    }
    const authUser = res.locals.authUser;
    const job = await getRepairJobById(id, { userId: authUser?.id, roles: authUser?.roles });
    if (!job) {
      res.status(404).json({ success: false, message: "Repair job not found." });
      return;
    }
    res.status(200).json({ success: true, data: job });
  } catch (error) {
    console.error("Get repair job error:", error);
    res.status(500).json({ success: false, message: "Unable to load repair job." });
  }
};
var createRepairJobHandler = async (req, res) => {
  try {
    const body = req.body ?? {};
    const { userId, roles } = actor(req, res);
    const input = {
      customer: body.customer && typeof body.customer === "object" ? body.customer : void 0,
      vehicle: body.vehicle && typeof body.vehicle === "object" ? body.vehicle : void 0,
      receivedAt: typeof body.receivedAt === "string" ? body.receivedAt : void 0,
      expectedCompletion: typeof body.expectedCompletion === "string" ? body.expectedCompletion : void 0,
      priority: typeof body.priority === "string" ? body.priority : void 0,
      mechanicId: typeof body.mechanicId === "string" ? body.mechanicId : void 0,
      mechanicIds: Array.isArray(body.mechanicIds) ? body.mechanicIds.filter((v) => typeof v === "string") : void 0,
      services: typeof body.services === "string" ? body.services : void 0,
      complaint: typeof body.complaint === "string" ? body.complaint : void 0,
      inspectionNotes: typeof body.inspectionNotes === "string" ? body.inspectionNotes : void 0,
      additionalNotes: typeof body.additionalNotes === "string" ? body.additionalNotes : void 0,
      estimatedCost: body.estimatedCost === void 0 || body.estimatedCost === null ? void 0 : Number(body.estimatedCost),
      parts: Array.isArray(body.parts) ? body.parts : void 0,
      otherCharges: body.otherCharges === void 0 || body.otherCharges === null ? void 0 : Number(body.otherCharges),
      actorRoles: roles,
      createdBy: userId
    };
    const job = await createRepairJob(input);
    await writeAudit2(req, res, "CREATE_REPAIR_JOB", BigInt(job.numericId), `Created repair job ${job.id} for ${job.customer} (${job.reg})`);
    res.status(201).json({ success: true, message: "Repair job created successfully.", data: job });
  } catch (error) {
    sendError(res, error, "Unable to create repair job.");
  }
};
var updateRepairJobHandler = async (req, res) => {
  try {
    const id = parseId2(req.params.id);
    if (!id) {
      res.status(400).json({ success: false, message: "Invalid repair job id." });
      return;
    }
    const body = req.body ?? {};
    const { userId, roles } = actor(req, res);
    const input = { changedBy: userId, actorRoles: roles };
    if (body.expectedCompletion === null) input.expectedCompletion = null;
    else if (typeof body.expectedCompletion === "string") input.expectedCompletion = body.expectedCompletion;
    if (typeof body.priority === "string") input.priority = body.priority;
    if (Array.isArray(body.mechanicIds)) input.mechanicIds = body.mechanicIds.filter((v) => typeof v === "string");
    else if (body.mechanicIds === null) input.mechanicIds = [];
    if (body.mechanicId === null) input.mechanicId = null;
    else if (typeof body.mechanicId === "string") input.mechanicId = body.mechanicId;
    if (typeof body.services === "string") input.services = body.services;
    if (typeof body.complaint === "string") input.complaint = body.complaint;
    if (typeof body.inspectionNotes === "string") input.inspectionNotes = body.inspectionNotes;
    if (typeof body.additionalNotes === "string") input.additionalNotes = body.additionalNotes;
    if (body.estimatedCost !== void 0 && body.estimatedCost !== null) input.estimatedCost = Number(body.estimatedCost);
    if (typeof body.status === "string") input.status = body.status;
    if (typeof body.notes === "string") input.notes = body.notes;
    if (body.customer && typeof body.customer === "object") {
      const raw2 = body.customer;
      const customer = {};
      if (typeof raw2.fullName === "string") customer.fullName = raw2.fullName;
      if (typeof raw2.phone === "string") customer.phone = raw2.phone;
      if (typeof raw2.email === "string") customer.email = raw2.email;
      if (typeof raw2.address === "string") customer.address = raw2.address;
      if (Object.keys(customer).length > 0) input.customer = customer;
    }
    if (body.vehicle && typeof body.vehicle === "object") {
      const raw2 = body.vehicle;
      const vehicle = {};
      if (typeof raw2.registrationNumber === "string") vehicle.registrationNumber = raw2.registrationNumber;
      if (typeof raw2.typeName === "string") vehicle.typeName = raw2.typeName;
      if (typeof raw2.make === "string") vehicle.make = raw2.make;
      if (typeof raw2.model === "string") vehicle.model = raw2.model;
      if (raw2.year === null) vehicle.year = null;
      else if (typeof raw2.year === "number" || typeof raw2.year === "string") vehicle.year = raw2.year;
      if (typeof raw2.colour === "string") vehicle.colour = raw2.colour;
      if (Object.keys(vehicle).length > 0) input.vehicle = vehicle;
    }
    const job = await updateRepairJob(id, input);
    await writeAudit2(req, res, "UPDATE_REPAIR_JOB", id, `Updated repair job ${job.id} (${job.status})`);
    res.status(200).json({ success: true, message: "Repair job updated successfully.", data: job });
  } catch (error) {
    sendError(res, error, "Unable to update repair job.");
  }
};
var updateRepairJobStatusHandler = async (req, res) => {
  try {
    const id = parseId2(req.params.id);
    if (!id) {
      res.status(400).json({ success: false, message: "Invalid repair job id." });
      return;
    }
    const body = req.body ?? {};
    const status = typeof body.status === "string" ? body.status : "";
    if (!status) {
      res.status(400).json({ success: false, message: "A status value is required." });
      return;
    }
    const { userId, roles } = actor(req, res);
    const job = await updateRepairJobStatus(id, status, typeof body.notes === "string" ? body.notes : void 0, userId, roles);
    await writeAudit2(req, res, "UPDATE_REPAIR_JOB_STATUS", id, `Changed repair job ${job.id} status to ${job.status}`);
    res.status(200).json({ success: true, message: `Repair job status changed to ${job.status}.`, data: job });
  } catch (error) {
    sendError(res, error, "Unable to update repair job status.");
  }
};
var deleteRepairJobHandler = async (req, res) => {
  try {
    const id = parseId2(req.params.id);
    if (!id) {
      res.status(400).json({ success: false, message: "Invalid repair job id." });
      return;
    }
    const existing = await getRepairJobById(id);
    if (!existing) {
      res.status(404).json({ success: false, message: "Repair job not found." });
      return;
    }
    await deleteRepairJob(id);
    await writeAudit2(req, res, "DELETE_REPAIR_JOB", id, `Deleted repair job ${existing.id} for ${existing.customer} (${existing.reg})`);
    res.status(200).json({ success: true, message: "Repair job deleted." });
  } catch (error) {
    console.error("Delete repair job error:", error);
    res.status(500).json({ success: false, message: "Unable to delete repair job. It may be linked to an invoice or other records." });
  }
};
var addRepairJobPartHandler = async (req, res) => {
  try {
    const id = parseId2(req.params.id);
    if (!id) {
      res.status(400).json({ success: false, message: "Invalid repair job id." });
      return;
    }
    const { userId, roles } = actor(req, res);
    const job = await addRepairJobPart(id, req.body ?? {}, userId, roles);
    await writeAudit2(req, res, "REPAIR_PART_ADD", id, `Added part with stock deduction to repair job ${job.id}`);
    res.status(201).json({ success: true, message: "Part added and stock deducted.", data: job });
  } catch (error) {
    sendError(res, error, "Unable to add part.");
  }
};
var updateRepairJobPartHandler = async (req, res) => {
  try {
    const jobId = parseId2(req.params.id);
    const partId = parseId2(req.params.partId);
    if (!jobId) {
      res.status(400).json({ success: false, message: "Invalid repair job id." });
      return;
    }
    if (!partId) {
      res.status(400).json({ success: false, message: "Invalid repair job part id." });
      return;
    }
    const { userId, roles } = actor(req, res);
    const job = await updateRepairJobPart(partId, req.body ?? {}, userId, roles, jobId);
    await writeAudit2(req, res, "REPAIR_PART_UPDATE", jobId, `Updated requested repair job part ${partId} on ${job.id}`);
    res.status(200).json({ success: true, message: "Requested part updated.", data: job });
  } catch (error) {
    sendError(res, error, "Unable to update part.");
  }
};
var removeRepairJobPartHandler = async (req, res) => {
  try {
    const jobId = parseId2(req.params.id);
    const partId = parseId2(req.params.partId);
    if (!jobId) {
      res.status(400).json({ success: false, message: "Invalid repair job id." });
      return;
    }
    if (!partId) {
      res.status(400).json({ success: false, message: "Invalid repair job part id." });
      return;
    }
    const { userId, roles } = actor(req, res);
    const job = await removeRepairJobPart(partId, userId, roles, jobId);
    await writeAudit2(req, res, "REPAIR_PART_REMOVE", jobId, `Removed requested repair job part ${partId} from ${job.id}`);
    res.status(200).json({ success: true, message: "Requested part removed.", data: job });
  } catch (error) {
    sendError(res, error, "Unable to remove part.");
  }
};
var issueRepairJobPartHandler = async (req, res) => {
  try {
    const jobId = parseId2(req.params.id);
    const partId = parseId2(req.params.partId);
    if (!jobId) {
      res.status(400).json({ success: false, message: "Invalid repair job id." });
      return;
    }
    if (!partId) {
      res.status(400).json({ success: false, message: "Invalid repair job part id." });
      return;
    }
    const { userId, roles } = actor(req, res);
    const qty = req.body?.quantity !== void 0 ? Number(req.body.quantity) : void 0;
    const result = await issueRepairJobPart(partId, userId, qty, roles, jobId);
    await writeAudit2(req, res, "REPAIR_PART_ISSUE", jobId, `Issued repair job part ${partId} on ${result.job.id}`);
    res.status(200).json({ success: true, message: result.alreadyIssued ? "Part was already issued." : "Part issued and stock deducted.", data: result.job, alreadyIssued: result.alreadyIssued });
  } catch (error) {
    sendError(res, error, "Unable to issue part.");
  }
};
var returnRepairJobPartHandler = async (req, res) => {
  try {
    const jobId = parseId2(req.params.id);
    const partId = parseId2(req.params.partId);
    if (!jobId) {
      res.status(400).json({ success: false, message: "Invalid repair job id." });
      return;
    }
    if (!partId) {
      res.status(400).json({ success: false, message: "Invalid repair job part id." });
      return;
    }
    const { userId, roles } = actor(req, res);
    const qty = req.body?.quantity !== void 0 ? Number(req.body.quantity) : void 0;
    const job = await returnRepairJobPart(partId, userId, qty, roles, jobId);
    await writeAudit2(req, res, "REPAIR_PART_RETURN", jobId, `Returned repair job part ${partId} on ${job.id}`);
    res.status(200).json({ success: true, message: "Part returned and stock restored.", data: job });
  } catch (error) {
    sendError(res, error, "Unable to return part.");
  }
};
var addRepairJobLabourHandler = async (req, res) => {
  try {
    const jobId = parseId2(req.params.id);
    if (!jobId) {
      res.status(400).json({ success: false, message: "Invalid repair job id." });
      return;
    }
    const { userId, roles } = actor(req, res);
    const job = await addRepairJobLabour(jobId, req.body ?? {}, userId, roles);
    await writeAudit2(req, res, "REPAIR_LABOUR_ADD", jobId, `Added labour to repair job ${job.id}`);
    res.status(201).json({ success: true, message: "Labour added to repair job.", data: job });
  } catch (error) {
    sendError(res, error, "Unable to add labour.");
  }
};
var updateRepairJobLabourHandler = async (req, res) => {
  try {
    const jobId = parseId2(req.params.id);
    const labourId = parseId2(req.params.labourId);
    if (!jobId) {
      res.status(400).json({ success: false, message: "Invalid repair job id." });
      return;
    }
    if (!labourId) {
      res.status(400).json({ success: false, message: "Invalid labour line id." });
      return;
    }
    const { userId, roles } = actor(req, res);
    const job = await updateRepairJobLabour(jobId, labourId, req.body ?? {}, userId, roles);
    await writeAudit2(req, res, "REPAIR_LABOUR_UPDATE", jobId, `Updated labour ${labourId} on repair job ${job.id}`);
    res.status(200).json({ success: true, message: "Labour updated.", data: job });
  } catch (error) {
    sendError(res, error, "Unable to update labour.");
  }
};
var removeRepairJobLabourHandler = async (req, res) => {
  try {
    const jobId = parseId2(req.params.id);
    const labourId = parseId2(req.params.labourId);
    if (!jobId) {
      res.status(400).json({ success: false, message: "Invalid repair job id." });
      return;
    }
    if (!labourId) {
      res.status(400).json({ success: false, message: "Invalid labour line id." });
      return;
    }
    const { userId, roles } = actor(req, res);
    const job = await removeRepairJobLabour(jobId, labourId, userId, roles);
    await writeAudit2(req, res, "REPAIR_LABOUR_REMOVE", jobId, `Removed labour ${labourId} from repair job ${job.id}`);
    res.status(200).json({ success: true, message: "Labour removed.", data: job });
  } catch (error) {
    sendError(res, error, "Unable to remove labour.");
  }
};
var updateRepairJobInvoiceHandler = async (req, res) => {
  try {
    const jobId = parseId2(req.params.id);
    if (!jobId) {
      res.status(400).json({ success: false, message: "Invalid repair job id." });
      return;
    }
    const body = req.body ?? {};
    const { userId, roles } = actor(req, res);
    const input = {};
    if (body.discount !== void 0) input.discount = Number(body.discount);
    if (body.additionalCharges !== void 0) input.additionalCharges = Number(body.additionalCharges);
    if (body.notes === null) input.notes = null;
    else if (typeof body.notes === "string") input.notes = body.notes;
    await updateRepairJobInvoice(jobId, input, userId, roles);
    const job = await getRepairJobById(jobId);
    await writeAudit2(req, res, "REPAIR_INVOICE_UPDATE", jobId, `Updated repair invoice ${job?.invoice?.code ?? ""} (${job?.invoice?.status ?? ""})`);
    res.status(200).json({ success: true, message: "Repair invoice updated.", data: job, invoice: job?.invoice ?? null });
  } catch (error) {
    sendError(res, error, "Unable to update repair invoice.");
  }
};

// backend/src/routes/repairJob.routes.ts
var router10 = Router10();
router10.use(requireAuth);
var canView = requireAnyPermission([REPAIRS_PERMISSION, SALES_PERMISSION, INVENTORY_PERMISSION]);
var canEditJob = requireAnyPermission([REPAIRS_PERMISSION, SALES_PERMISSION]);
var canEditParts = requireAnyPermission([REPAIRS_PERMISSION, SALES_PERMISSION, INVENTORY_PERMISSION]);
var canIssueStock = requireAnyPermission([SALES_PERMISSION, INVENTORY_PERMISSION]);
router10.get("/options", canView, getRepairJobOptionsHandler);
router10.get("/next-code", canView, getNextRepairJobCodeHandler);
router10.get("/", canView, listRepairJobsHandler);
router10.get("/:id", canView, getRepairJobHandler);
router10.post("/", canEditJob, createRepairJobHandler);
router10.patch("/:id/status", canEditJob, updateRepairJobStatusHandler);
router10.patch("/:id/invoice", requirePermission(SALES_PERMISSION), updateRepairJobInvoiceHandler);
router10.patch("/:id", canEditJob, updateRepairJobHandler);
router10.post("/:id/parts", canEditParts, addRepairJobPartHandler);
router10.patch("/:id/parts/:partId", canEditParts, updateRepairJobPartHandler);
router10.delete("/:id/parts/:partId", canEditParts, removeRepairJobPartHandler);
router10.post("/:id/parts/:partId/issue", canIssueStock, issueRepairJobPartHandler);
router10.post("/:id/parts/:partId/return", canIssueStock, returnRepairJobPartHandler);
router10.post("/:id/labour", canEditJob, addRepairJobLabourHandler);
router10.patch("/:id/labour/:labourId", canEditJob, updateRepairJobLabourHandler);
router10.delete("/:id/labour/:labourId", canEditJob, removeRepairJobLabourHandler);
router10.delete("/:id", requirePermission(REPAIRS_PERMISSION), requireRole("Administrator", "Manager"), deleteRepairJobHandler);
var repairJob_routes_default = router10;

// backend/src/routes/report.routes.ts
import { Router as Router11 } from "express";

// backend/src/services/report.service.ts
var COLOMBO_OFFSET_MS2 = 5.5 * 60 * 60 * 1e3;
var MONTHS2 = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec"
];
var STATUS_META2 = {
  RECEIVED: { label: "Received", color: "#3b82f6" },
  INSPECTION: { label: "Inspection", color: "#8b5cf6" },
  WAITING_FOR_APPROVAL: { label: "Waiting for Approval", color: "#f59e0b" },
  IN_PROGRESS: { label: "In Progress", color: "#2563eb" },
  WAITING_FOR_PARTS: { label: "Waiting for Parts", color: "#ef4444" },
  QUALITY_CHECK: { label: "Quality Check", color: "#0ea5e9" },
  COMPLETED: { label: "Completed", color: "#10b981" },
  DELIVERED: { label: "Delivered", color: "#64748b" },
  CANCELLED: { label: "Cancelled", color: "#94a3b8" }
};
var STATUS_ORDER2 = Object.keys(STATUS_META2);
var MOVEMENT_LABELS = {
  PURCHASE: "Purchased",
  SALE: "Sold",
  REPAIR_ISSUE: "Issued to job",
  REPAIR_RETURN: "Returned from job",
  ADJUSTMENT_IN: "Adjusted in",
  ADJUSTMENT_OUT: "Adjusted out",
  PURCHASE_RETURN: "Purchase return",
  SALE_RETURN: "Sale return"
};
var ITEM_TYPE_LABELS = {
  PART: "Spare Parts",
  LABOUR: "Labour",
  SERVICE: "Services",
  OTHER: "Other"
};
var ITEM_TYPE_ORDER = ["PART", "LABOUR", "SERVICE", "OTHER"];
function colomboNow2() {
  return new Date(Date.now() + COLOMBO_OFFSET_MS2);
}
function startOfColomboDay2(from = /* @__PURE__ */ new Date()) {
  const shifted = new Date(from.getTime() + COLOMBO_OFFSET_MS2);
  return new Date(
    Date.UTC(shifted.getUTCFullYear(), shifted.getUTCMonth(), shifted.getUTCDate()) - COLOMBO_OFFSET_MS2
  );
}
function addDays2(value, days) {
  return new Date(value.getTime() + days * 24 * 60 * 60 * 1e3);
}
function addMilliseconds(value, ms) {
  return new Date(value.getTime() + ms);
}
function monthAnchor(value) {
  const shifted = new Date(value.getTime() + COLOMBO_OFFSET_MS2);
  return new Date(
    Date.UTC(shifted.getUTCFullYear(), shifted.getUTCMonth(), 1) - COLOMBO_OFFSET_MS2
  );
}
function shiftMonths(anchor, months) {
  const shifted = new Date(anchor.getTime() + COLOMBO_OFFSET_MS2);
  return new Date(
    Date.UTC(shifted.getUTCFullYear(), shifted.getUTCMonth() + months, 1) - COLOMBO_OFFSET_MS2
  );
}
function dayMonthLabel2(value) {
  const shifted = new Date(value.getTime() + COLOMBO_OFFSET_MS2);
  return `${shifted.getUTCDate()} ${MONTHS2[shifted.getUTCMonth()]}`;
}
function monthLabel2(value) {
  const shifted = new Date(value.getTime() + COLOMBO_OFFSET_MS2);
  return MONTHS2[shifted.getUTCMonth()];
}
function hourLabel(value) {
  const shifted = new Date(value.getTime() + COLOMBO_OFFSET_MS2);
  const hour = shifted.getUTCHours();
  const suffix = hour < 12 ? "AM" : "PM";
  return `${hour % 12 === 0 ? 12 : hour % 12} ${suffix}`;
}
function inWindow(value, start, end) {
  if (!value) return false;
  const time = new Date(value).getTime();
  return time >= start.getTime() && time < end.getTime();
}
function utcDateOnlyFromColomboInstant(value) {
  const shifted = new Date(value.getTime() + COLOMBO_OFFSET_MS2);
  return new Date(Date.UTC(shifted.getUTCFullYear(), shifted.getUTCMonth(), shifted.getUTCDate()));
}
function round25(value) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}
function round1(value) {
  return Math.round((value + Number.EPSILON) * 10) / 10;
}
function sum(values) {
  return values.reduce((total, value) => total + value, 0);
}
function changePct(current, previous) {
  if (previous <= 0) return null;
  return round1((current - previous) / previous * 100);
}
function invoiceStatusLabel4(status) {
  switch (status) {
    case "PAID":
      return "Paid";
    case "PARTIAL":
      return "Partial";
    case "CANCELLED":
      return "Cancelled";
    case "UNPAID":
    default:
      return "Pending";
  }
}
function paymentStatusLabel2(status) {
  switch (status) {
    case "PAID":
      return "Paid";
    case "PARTIAL":
      return "Partial";
    case "CANCELLED":
      return "Cancelled";
    case "UNPAID":
    default:
      return "Pending";
  }
}
function methodLabel2(method) {
  return method ? titleCase(method) : "Cash";
}
function shortText(value, fallback, max = 70) {
  const text = (value ?? "").toString().replace(/\s+/g, " ").trim();
  if (!text) return fallback;
  return text.length > max ? `${text.slice(0, max - 1)}\u2026` : text;
}
var RANGE_KEYS = ["Today", "This Week", "This Month", "This Year", "Custom"];
function normaliseRangeKey(value) {
  return RANGE_KEYS.includes(value) ? value : "This Month";
}
function parseDayInput(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value.trim())) return null;
  const [year, month, day] = value.trim().split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day) - COLOMBO_OFFSET_MS2);
}
function resolveWindow(key, fromInput, toInput) {
  const today = startOfColomboDay2();
  switch (key) {
    case "Today":
      return { from: today, to: addDays2(today, 1) };
    case "This Week": {
      const shifted = new Date(today.getTime() + COLOMBO_OFFSET_MS2);
      const dow = shifted.getUTCDay();
      const monday = addDays2(today, -((dow + 6) % 7));
      return { from: monday, to: addDays2(monday, 7) };
    }
    case "This Year": {
      const anchor = monthAnchor(colomboNow2());
      const shifted = new Date(anchor.getTime() + COLOMBO_OFFSET_MS2);
      const yearStart = shiftMonths(anchor, -shifted.getUTCMonth());
      return { from: yearStart, to: shiftMonths(yearStart, 12) };
    }
    case "Custom": {
      const from = parseDayInput(fromInput);
      const to = parseDayInput(toInput);
      if (!from || !to) return resolveWindow("This Month");
      const start = from.getTime() <= to.getTime() ? from : to;
      const endDay = from.getTime() <= to.getTime() ? to : from;
      return { from: start, to: addDays2(endDay, 1) };
    }
    case "This Month":
    default: {
      const anchor = monthAnchor(colomboNow2());
      return { from: anchor, to: shiftMonths(anchor, 1) };
    }
  }
}
function previousWindow(window) {
  const length = window.to.getTime() - window.from.getTime();
  const to = window.from;
  return { from: addMilliseconds(to, -length), to };
}
function buildBuckets2(key, window) {
  const spanMs = window.to.getTime() - window.from.getTime();
  const days = spanMs / (24 * 60 * 60 * 1e3);
  if (key === "Today" || key === "Custom" && days <= 2) {
    const count = 6;
    const step = spanMs / count;
    return Array.from({ length: count }, (_, index) => {
      const start = addMilliseconds(window.from, step * index);
      return { label: hourLabel(start), start, end: addMilliseconds(start, step) };
    });
  }
  if (key === "This Week" || key === "Custom" && days <= 14) {
    const count = Math.max(1, Math.round(days));
    return Array.from({ length: count }, (_, index) => {
      const start = addDays2(window.from, index);
      return { label: dayMonthLabel2(start), start, end: addDays2(start, 1) };
    });
  }
  if (key === "This Month") {
    const count = Math.ceil(days / 7);
    return Array.from({ length: count }, (_, index) => {
      const start = addDays2(window.from, index * 7);
      const end = index === count - 1 ? window.to : addDays2(start, 7);
      return { label: `W${index + 1}`, start, end };
    });
  }
  if (key === "Custom" && days <= 92) {
    const count = Math.max(1, Math.ceil(days / 7));
    return Array.from({ length: count }, (_, index) => {
      const start = addDays2(window.from, index * 7);
      const end = index === count - 1 ? window.to : addDays2(start, 7);
      return { label: dayMonthLabel2(start), start, end };
    });
  }
  const first = monthAnchor(window.from);
  const buckets = [];
  let cursor = first;
  while (cursor.getTime() < window.to.getTime()) {
    const end = shiftMonths(cursor, 1);
    buckets.push({
      label: monthLabel2(cursor),
      start: cursor.getTime() < window.from.getTime() ? window.from : cursor,
      end: end.getTime() > window.to.getTime() ? window.to : end
    });
    cursor = end;
  }
  return buckets.length ? buckets : [{ label: monthLabel2(first), start: window.from, end: window.to }];
}
function rangeLabel(key, window) {
  const lastDay = addDays2(window.to, -1);
  switch (key) {
    case "Today":
      return displayDate(window.from);
    case "This Week":
      return `${displayDate(window.from)} \u2013 ${displayDate(lastDay)}`;
    case "This Month":
      return monthLabel2(window.from) + " " + new Date(window.from.getTime() + COLOMBO_OFFSET_MS2).getUTCFullYear();
    case "This Year":
      return String(new Date(window.from.getTime() + COLOMBO_OFFSET_MS2).getUTCFullYear());
    case "Custom":
    default:
      return `${displayDate(window.from)} \u2013 ${displayDate(lastDay)}`;
  }
}
function bucketName(key, window) {
  if (key === "Today") return "by 4-hour block";
  if (key === "This Week") return "per day";
  if (key === "This Month") return "per week";
  if (key === "This Year") return "per month";
  const days = (window.to.getTime() - window.from.getTime()) / (24 * 60 * 60 * 1e3);
  if (days <= 2) return "by 4-hour block";
  if (days <= 14) return "per day";
  if (days <= 92) return "per week";
  return "per month";
}
var TABLE_HEADERS = {
  sales: ["Date", "Invoice ID", "Customer", "Description", "Amount", "Status"],
  repairs: ["Date", "Job ID", "Customer", "Description", "Amount", "Status"],
  inventory: ["Date", "Part Code", "Item", "Description", "Amount", "Status"],
  purchases: ["Date", "Purchase ID", "Supplier", "Description", "Amount", "Status"],
  payments: ["Date", "Payment ID", "Customer", "Description", "Amount", "Status"],
  expenses: ["Date", "Expense ID", "Paid To", "Description", "Amount", "Status"]
};
function emptyTables() {
  return {
    sales: { headers: TABLE_HEADERS.sales, rows: [] },
    repairs: { headers: TABLE_HEADERS.repairs, rows: [] },
    inventory: { headers: TABLE_HEADERS.inventory, rows: [] },
    purchases: { headers: TABLE_HEADERS.purchases, rows: [] },
    payments: { headers: TABLE_HEADERS.payments, rows: [] },
    expenses: { headers: TABLE_HEADERS.expenses, rows: [] }
  };
}
async function getReport(rangeKeyInput, fromInput, toInput) {
  const requestedKey = normaliseRangeKey(rangeKeyInput);
  const key = requestedKey === "Custom" && (!parseDayInput(fromInput) || !parseDayInput(toInput)) ? "This Month" : requestedKey;
  const window = resolveWindow(key, fromInput, toInput);
  const previous = previousWindow(window);
  const buckets = buildBuckets2(key, window);
  const [
    invoiceRows,
    expenseRows,
    repairJobRows,
    jobStatusGroups,
    purchaseRows,
    paymentRows,
    movementRows,
    saleItemRows,
    issuedPartRows,
    outstandingAggregate,
    previousRevenueAggregate,
    previousExpenseAggregate
  ] = await Promise.all([
    // Invoices in the period (repair invoices + direct sales).
    prisma.invoices.findMany({
      where: {
        invoice_date: { gte: window.from, lt: window.to },
        invoice_status: { not: "CANCELLED" }
      },
      select: {
        id: true,
        invoice_code: true,
        invoice_type: true,
        invoice_date: true,
        total_amount: true,
        paid_amount: true,
        balance_amount: true,
        invoice_status: true,
        customers: { select: { full_name: true } },
        invoice_items: { select: { item_type: true, subtotal: true } }
      },
      orderBy: { invoice_date: "desc" }
    }),
    prisma.expenses.findMany({
      where: { expense_date: { gte: utcDateOnlyFromColomboInstant(window.from), lt: utcDateOnlyFromColomboInstant(window.to) } },
      select: {
        expense_code: true,
        expense_date: true,
        description: true,
        amount: true,
        paid_to: true,
        expense_status: true
      },
      orderBy: { expense_date: "desc" }
    }),
    prisma.repair_jobs.findMany({
      where: { created_at: { gte: window.from, lt: window.to } },
      select: {
        job_code: true,
        job_status: true,
        complaint: true,
        description: true,
        vehicle_number: true,
        estimated_cost: true,
        created_at: true,
        customers: { select: { full_name: true } },
        invoices: { select: { total_amount: true } },
        repair_job_parts: { select: { subtotal: true, stock_status: true } },
        repair_job_labour: { select: { subtotal: true } }
      },
      orderBy: { created_at: "desc" }
    }),
    prisma.repair_jobs.groupBy({ by: ["job_status"], _count: { _all: true } }),
    prisma.purchases.findMany({
      where: { purchase_date: { gte: utcDateOnlyFromColomboInstant(window.from), lt: utcDateOnlyFromColomboInstant(window.to) } },
      select: {
        purchase_code: true,
        purchase_date: true,
        total_amount: true,
        payment_status: true,
        purchase_status: true,
        suppliers: { select: { supplier_name: true } },
        purchase_items: { select: { quantity: true } }
      },
      orderBy: { purchase_date: "desc" }
    }),
    prisma.payments.findMany({
      where: { payment_date: { gte: window.from, lt: window.to } },
      select: {
        payment_code: true,
        payment_date: true,
        amount: true,
        payment_method: true,
        payment_status: true,
        customers: { select: { full_name: true } },
        payment_allocations: {
          select: { invoices: { select: { invoice_code: true } } }
        }
      },
      orderBy: { payment_date: "desc" }
    }),
    prisma.stock_movements.findMany({
      where: { created_at: { gte: window.from, lt: window.to } },
      select: {
        movement_type: true,
        quantity_change: true,
        created_at: true,
        parts: { select: { part_code: true, part_name: true, selling_price: true } }
      },
      orderBy: { created_at: "desc" },
      take: 300
    }),
    // Direct parts sales in the period.
    prisma.sale_items.findMany({
      where: {
        sales: {
          is: { sale_date: { gte: window.from, lt: window.to }, sale_status: { not: "CANCELLED" } }
        }
      },
      select: {
        quantity: true,
        parts: { select: { part_code: true, part_name: true } }
      }
    }),
    // Parts issued to repair jobs in the period.
    prisma.repair_job_parts.findMany({
      where: { created_at: { gte: window.from, lt: window.to }, stock_status: "ISSUED" },
      select: {
        quantity: true,
        parts: { select: { part_code: true, part_name: true } }
      }
    }),
    // Outstanding money across all customer invoices (as of now).
    prisma.invoices.aggregate({
      where: { invoice_status: { in: ["UNPAID", "PARTIAL"] } },
      _sum: { balance_amount: true }
    }),
    prisma.invoices.aggregate({
      where: {
        invoice_date: { gte: previous.from, lt: previous.to },
        invoice_status: { not: "CANCELLED" }
      },
      _sum: { total_amount: true }
    }),
    prisma.expenses.aggregate({
      where: { expense_date: { gte: utcDateOnlyFromColomboInstant(previous.from), lt: utcDateOnlyFromColomboInstant(previous.to) } },
      _sum: { amount: true }
    })
  ]);
  const revenue = round25(sum(invoiceRows.map((invoice) => money(invoice.total_amount))));
  const expensesTotal = round25(sum(expenseRows.map((expense) => money(expense.amount))));
  const netProfit = round25(revenue - expensesTotal);
  const marginPct = revenue > 0 ? round1(netProfit / revenue * 100) : 0;
  const previousRevenue = round25(money(previousRevenueAggregate._sum.total_amount));
  const previousExpenses = round25(money(previousExpenseAggregate._sum.amount));
  const saleQuantity = sum(saleItemRows.map((item) => Number(item.quantity ?? 0)));
  const issuedQuantity = sum(issuedPartRows.map((item) => Number(item.quantity ?? 0)));
  const summary = {
    revenue,
    expenses: expensesTotal,
    netProfit,
    marginPct,
    repairs: repairJobRows.length,
    partsSold: saleQuantity + issuedQuantity,
    outstanding: round25(money(outstandingAggregate._sum.balance_amount)),
    paymentsReceived: round25(sum(paymentRows.map((payment) => money(payment.amount)))),
    purchasesValue: round25(sum(purchaseRows.map((purchase) => money(purchase.total_amount)))),
    invoiceCount: invoiceRows.length,
    revenueChangePct: changePct(revenue, previousRevenue),
    expensesChangePct: changePct(expensesTotal, previousExpenses)
  };
  const trend = {
    labels: buckets.map((bucket) => bucket.label),
    revenue: buckets.map(
      (bucket) => round25(
        sum(
          invoiceRows.filter((invoice) => inWindow(invoice.invoice_date, bucket.start, bucket.end)).map((invoice) => money(invoice.total_amount))
        )
      )
    ),
    expenses: buckets.map(
      (bucket) => round25(
        sum(
          expenseRows.filter((expense) => inWindow(expense.expense_date, bucket.start, bucket.end)).map((expense) => money(expense.amount))
        )
      )
    )
  };
  const statusCounts = /* @__PURE__ */ new Map();
  for (const group of jobStatusGroups) {
    statusCounts.set(String(group.job_status), Number(group._count._all ?? 0));
  }
  const jobStatusItems = STATUS_ORDER2.filter(
    (code) => (statusCounts.get(code) ?? 0) > 0
  ).map((code) => ({
    label: STATUS_META2[code].label,
    count: statusCounts.get(code) ?? 0,
    color: STATUS_META2[code].color
  }));
  const partTotals = /* @__PURE__ */ new Map();
  const addPart = (code, name, quantity) => {
    const key2 = code || name;
    const current = partTotals.get(key2) ?? { code, name, quantity: 0 };
    current.quantity += quantity;
    partTotals.set(key2, current);
  };
  for (const item of saleItemRows) {
    addPart(
      item.parts?.part_code ?? "",
      item.parts?.part_name ?? "Unknown part",
      Number(item.quantity ?? 0)
    );
  }
  for (const item of issuedPartRows) {
    addPart(
      item.parts?.part_code ?? "",
      item.parts?.part_name ?? "Unknown part",
      Number(item.quantity ?? 0)
    );
  }
  const rankedParts = Array.from(partTotals.values()).filter((part) => part.quantity > 0).sort((a, b) => b.quantity - a.quantity).slice(0, 5);
  const highestQuantity = rankedParts[0]?.quantity ?? 0;
  const topParts = rankedParts.map((part) => ({
    name: part.name,
    code: part.code,
    quantity: part.quantity,
    percent: highestQuantity > 0 ? Math.round(part.quantity / highestQuantity * 100) : 0
  }));
  const itemTotals = /* @__PURE__ */ new Map();
  for (const invoice of invoiceRows) {
    for (const item of invoice.invoice_items ?? []) {
      const type = String(item.item_type ?? "OTHER");
      itemTotals.set(type, (itemTotals.get(type) ?? 0) + money(item.subtotal));
    }
  }
  const itemTotal = sum(Array.from(itemTotals.values()));
  const serviceRevenue = ITEM_TYPE_ORDER.filter(
    (type) => (itemTotals.get(type) ?? 0) > 0
  ).map((type) => {
    const amount = round25(itemTotals.get(type) ?? 0);
    return {
      name: ITEM_TYPE_LABELS[type] ?? titleCase(type),
      amount,
      percent: itemTotal > 0 ? round1(amount / itemTotal * 100) : 0,
      color: paletteColor(type)
    };
  }).sort((a, b) => b.amount - a.amount);
  const tables = emptyTables();
  tables.sales.rows = invoiceRows.slice(0, 200).map((invoice) => [
    displayDate(invoice.invoice_date),
    invoice.invoice_code,
    invoice.customers?.full_name ?? "Walk-in Customer",
    invoice.invoice_type || "Invoice",
    money(invoice.total_amount),
    invoiceStatusLabel4(invoice.invoice_status)
  ]);
  tables.repairs.rows = repairJobRows.slice(0, 200).map((job) => {
    const invoiceTotal = sum((job.invoices ?? []).map((invoice) => money(invoice.total_amount)));
    const partsTotal = sum(
      (job.repair_job_parts ?? []).filter((part) => part.stock_status !== "RETURNED").map((part) => money(part.subtotal))
    );
    const labourTotal = sum((job.repair_job_labour ?? []).map((labour) => money(labour.subtotal)));
    const estimated = money(job.estimated_cost);
    const amount = invoiceTotal > 0 ? invoiceTotal : estimated > 0 ? estimated : partsTotal + labourTotal;
    return [
      displayDate(job.created_at),
      job.job_code,
      job.customers?.full_name ?? "Walk-in Customer",
      shortText(job.complaint ?? job.description, `Repair job for ${job.vehicle_number}`),
      round25(amount),
      STATUS_META2[String(job.job_status)]?.label ?? titleCase(job.job_status)
    ];
  });
  tables.inventory.rows = movementRows.slice(0, 200).map((movement) => {
    const type = String(movement.movement_type);
    const label = MOVEMENT_LABELS[type] ?? titleCase(type);
    const change = Number(movement.quantity_change ?? 0);
    const unitPrice = money(movement.parts?.selling_price);
    return [
      displayDate(movement.created_at),
      movement.parts?.part_code ?? "",
      movement.parts?.part_name ?? "Unknown part",
      `${label} ${change > 0 ? "+" : ""}${change} unit${Math.abs(change) === 1 ? "" : "s"}`,
      round25(Math.abs(change) * unitPrice),
      label
    ];
  });
  tables.purchases.rows = purchaseRows.slice(0, 200).map((purchase) => {
    const itemCount = (purchase.purchase_items ?? []).length;
    return [
      displayDate(purchase.purchase_date),
      purchase.purchase_code,
      purchase.suppliers?.supplier_name ?? "Unknown supplier",
      `${itemCount} item${itemCount === 1 ? "" : "s"}`,
      money(purchase.total_amount),
      paymentStatusLabel2(purchase.payment_status)
    ];
  });
  tables.payments.rows = paymentRows.slice(0, 200).map((payment) => {
    const invoiceCodes = (payment.payment_allocations ?? []).map((allocation) => allocation.invoices?.invoice_code).filter(Boolean);
    return [
      displayDate(payment.payment_date),
      payment.payment_code,
      payment.customers?.full_name ?? "Walk-in Customer",
      `${methodLabel2(payment.payment_method)} \u2014 ${invoiceCodes.join(", ") || "Unallocated"}`,
      money(payment.amount),
      titleCase(payment.payment_status) || "Completed"
    ];
  });
  tables.expenses.rows = expenseRows.slice(0, 200).map((expense) => [
    displayDate(expense.expense_date),
    expense.expense_code,
    expense.paid_to || "\u2014",
    shortText(expense.description, "Expense"),
    money(expense.amount),
    titleCase(expense.expense_status) || "Paid"
  ]);
  return {
    generatedAt: (/* @__PURE__ */ new Date()).toISOString(),
    range: {
      key,
      label: rangeLabel(key, window),
      from: window.from.toISOString(),
      to: window.to.toISOString(),
      fromInput: dateInput(window.from),
      toInput: dateInput(addDays2(window.to, -1)),
      bucket: bucketName(key, window)
    },
    summary,
    trend,
    jobStatus: {
      total: sum(Array.from(statusCounts.values())),
      items: jobStatusItems
    },
    topParts,
    serviceRevenue,
    tables
  };
}
var REPORT_PERIODS = ["Daily", "Weekly", "Monthly"];
var PERIOD_TO_RANGE = {
  Daily: "Today",
  Weekly: "This Week",
  Monthly: "This Month"
};
function normalisePeriod(value) {
  return REPORT_PERIODS.includes(value) ? value : "Monthly";
}
function describePeriod(period) {
  const key = PERIOD_TO_RANGE[period];
  const window = resolveWindow(key);
  return {
    window,
    buckets: buildBuckets2(key, window),
    range: {
      key,
      label: rangeLabel(key, window),
      from: window.from.toISOString(),
      to: window.to.toISOString(),
      fromInput: dateInput(window.from),
      toInput: dateInput(addDays2(window.to, -1)),
      bucket: bucketName(key, window)
    }
  };
}

// backend/src/services/dailyProfit.service.ts
var COLOMBO_OFFSET_MS3 = 5.5 * 60 * 60 * 1e3;
var DAY_MS2 = 24 * 60 * 60 * 1e3;
var MAX_RANGE_DAYS = 366;
function round26(value) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}
function money4(value) {
  const n = Number(value ?? 0);
  return Number.isFinite(n) ? n : 0;
}
function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}
function toColomboDateKey(value) {
  if (value === null || value === void 0 || value === "") return "";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const shifted = new Date(date.getTime() + COLOMBO_OFFSET_MS3);
  const year = shifted.getUTCFullYear();
  const month = String(shifted.getUTCMonth() + 1).padStart(2, "0");
  const day = String(shifted.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}
function parseDateOnly4(value) {
  if (typeof value !== "string") return null;
  const text = value.trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const instant = Date.UTC(year, month - 1, day) - COLOMBO_OFFSET_MS3;
  const check = new Date(instant + COLOMBO_OFFSET_MS3);
  if (check.getUTCFullYear() !== year || check.getUTCMonth() !== month - 1 || check.getUTCDate() !== day) {
    return null;
  }
  return new Date(instant);
}
function parseDateOnlyUtc(value) {
  if (typeof value !== "string") return null;
  const text = value.trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const d = new Date(Date.UTC(year, month - 1, day));
  if (d.getUTCFullYear() !== year || d.getUTCMonth() !== month - 1 || d.getUTCDate() !== day) return null;
  return d;
}
function startOfColomboDay3(from = /* @__PURE__ */ new Date()) {
  return parseDateOnly4(toColomboDateKey(from)) ?? from;
}
function inRange(key, fromKey, toKey) {
  return Boolean(key) && key >= fromKey && key <= toKey;
}
function resolveDailyProfitRange(fromInput, toInput) {
  const todayKey = toColomboDateKey(startOfColomboDay3());
  const fromParsed = parseDateOnly4(fromInput);
  const toParsed = parseDateOnly4(toInput);
  const singleKey = toParsed ? toColomboDateKey(toParsed) : fromParsed ? toColomboDateKey(fromParsed) : todayKey;
  let fromKey = fromParsed ? toColomboDateKey(fromParsed) : singleKey;
  let toKey = toParsed ? toColomboDateKey(toParsed) : singleKey;
  if (fromKey > toKey) {
    const swap = fromKey;
    fromKey = toKey;
    toKey = swap;
  }
  const fromDate = parseDateOnly4(fromKey);
  const toDate = parseDateOnly4(toKey);
  const days = Math.floor((toDate.getTime() - fromDate.getTime()) / DAY_MS2) + 1;
  if (days > MAX_RANGE_DAYS) {
    throw new Error(`Please select a date range of ${MAX_RANGE_DAYS} days or fewer.`);
  }
  return {
    fromKey,
    toKey,
    fromDate,
    // Exclusive upper bound: start of the business day after `toKey`.
    toExclusive: new Date(toDate.getTime() + DAY_MS2),
    days,
    todayKey
  };
}
function buildCostResolver(purchases) {
  const byCondition = /* @__PURE__ */ new Map();
  const byPart = /* @__PURE__ */ new Map();
  for (const purchase of purchases ?? []) {
    if (String(purchase.purchase_status ?? "").toUpperCase() !== "RECEIVED") continue;
    const dateKey = toColomboDateKey(purchase.purchase_date);
    for (const item of purchase.purchase_items ?? []) {
      const quantity = Number(item.quantity ?? 0);
      if (!Number.isFinite(quantity) || quantity <= 0) continue;
      const lot = { dateKey, unitCost: money4(item.unit_cost), quantity };
      const partKey = String(item.part_id);
      const conditionKey = `${partKey}:${String(item.condition_type ?? "BRAND_NEW")}`;
      byCondition.set(conditionKey, [...byCondition.get(conditionKey) ?? [], lot]);
      byPart.set(partKey, [...byPart.get(partKey) ?? [], lot]);
    }
  }
  for (const lots of byCondition.values()) lots.sort((a, b) => a.dateKey.localeCompare(b.dateKey));
  for (const lots of byPart.values()) lots.sort((a, b) => a.dateKey.localeCompare(b.dateKey));
  const averageAsOf = (lots, asOfDateKey) => {
    if (!lots?.length) return null;
    let totalCost = 0;
    let totalQuantity = 0;
    for (const lot of lots) {
      if (lot.dateKey > asOfDateKey) break;
      totalCost += lot.unitCost * lot.quantity;
      totalQuantity += lot.quantity;
    }
    if (totalQuantity <= 0) return null;
    return round26(totalCost / totalQuantity);
  };
  return function resolveCost(partId, condition, asOfDateKey, currentPurchasePrice) {
    const partKey = String(partId);
    const conditionKey = `${partKey}:${condition}`;
    const historical = averageAsOf(byCondition.get(conditionKey), asOfDateKey) ?? averageAsOf(byPart.get(partKey), asOfDateKey);
    if (historical !== null) {
      return { cost: historical, source: "PURCHASE_AVG_TO_DATE" };
    }
    return { cost: round26(money4(currentPurchasePrice)), source: "CURRENT_PURCHASE_PRICE_ASSUMED" };
  };
}
async function getDailyProfitReport(options = {}) {
  const { fromKey, toKey, fromDate, toExclusive, days } = resolveDailyProfitRange(options.from, options.to);
  const [sales, repairJobs, expenses, purchases, repairIssueMovements, repairReturnMovements] = await Promise.all([
    prisma.sales.findMany({
      where: { sale_status: "COMPLETED" },
      select: {
        id: true,
        sale_code: true,
        sale_date: true,
        subtotal: true,
        total_amount: true,
        sale_items: {
          select: {
            part_id: true,
            condition_type: true,
            quantity: true,
            unit_price: true,
            parts: { select: { part_code: true, part_name: true, purchase_price: true } }
          }
        },
        invoices: { select: { invoice_status: true } }
      },
      orderBy: { sale_date: "asc" }
    }),
    prisma.repair_jobs.findMany({
      where: { job_status: { not: "CANCELLED" } },
      select: {
        id: true,
        job_code: true,
        vehicle_number: true,
        customers: { select: { full_name: true } },
        vehicles: { select: { registration_number: true } },
        repair_job_parts: {
          where: { stock_status: { in: ["REQUESTED", "ISSUED", "RETURNED"] } },
          select: {
            id: true,
            part_id: true,
            condition_type: true,
            quantity: true,
            unit_price: true,
            stock_status: true,
            created_at: true,
            parts: { select: { part_code: true, part_name: true, purchase_price: true } }
          }
        },
        invoices: {
          where: { invoice_status: { not: "CANCELLED" } },
          select: {
            invoice_code: true,
            invoice_date: true,
            invoice_status: true,
            subtotal: true,
            discount: true,
            additional_charges: true,
            invoice_items: {
              select: { item_type: true, part_id: true, quantity: true, unit_price: true, subtotal: true }
            }
          },
          orderBy: { id: "asc" }
        }
      },
      orderBy: { created_at: "asc" }
    }),
    prisma.expenses.findMany({
      where: {
        // expense_date is a DATE column (no time). Use UTC-midnight bounds so the
        // calendar date matches the stored business date (avoids off-by-one).
        expense_date: {
          gte: parseDateOnlyUtc(fromKey),
          lt: new Date(parseDateOnlyUtc(toKey).getTime() + DAY_MS2)
        },
        expense_status: { notIn: ["CANCELLED", "VOIDED"] }
      },
      select: {
        expense_code: true,
        expense_date: true,
        description: true,
        amount: true,
        expense_status: true,
        expense_categories: { select: { category_name: true } }
      },
      orderBy: [{ expense_date: "asc" }, { id: "asc" }]
    }),
    prisma.purchases.findMany({
      where: { purchase_status: "RECEIVED" },
      select: {
        purchase_date: true,
        purchase_status: true,
        purchase_items: {
          select: { part_id: true, condition_type: true, quantity: true, unit_cost: true }
        }
      },
      orderBy: { purchase_date: "asc" }
    }),
    prisma.stock_movements.findMany({
      where: {
        movement_type: "REPAIR_ISSUE",
        reference_type: { in: ["REPAIR_JOB_PART", "REPAIR_JOB"] }
      },
      select: { reference_id: true, reference_type: true, part_id: true, condition_type: true, created_at: true },
      orderBy: { created_at: "desc" }
    }),
    prisma.stock_movements.findMany({
      where: {
        movement_type: "REPAIR_RETURN",
        reference_type: "REPAIR_JOB_PART_RETURN"
      },
      select: { reference_id: true, created_at: true },
      orderBy: { created_at: "desc" }
    })
  ]);
  const resolveCost = buildCostResolver(purchases);
  const issueDateByLine = /* @__PURE__ */ new Map();
  const issueDateByJobPart = /* @__PURE__ */ new Map();
  for (const movement of repairIssueMovements) {
    if (!movement.reference_id) continue;
    if (movement.reference_type === "REPAIR_JOB_PART") {
      const key = String(movement.reference_id);
      if (!issueDateByLine.has(key)) issueDateByLine.set(key, movement.created_at);
    } else if (movement.reference_type === "REPAIR_JOB") {
      const key = `${String(movement.reference_id)}:${String(movement.part_id)}:${String(movement.condition_type)}`;
      if (!issueDateByJobPart.has(key)) issueDateByJobPart.set(key, movement.created_at);
    }
  }
  const partRows = [];
  const repairChargeRows = [];
  const expenseRows = [];
  let totalDiscountApplied = 0;
  for (const sale of sales) {
    if ((sale.invoices ?? []).some((invoice) => invoice.invoice_status === "CANCELLED")) continue;
    const dateKey = toColomboDateKey(sale.sale_date);
    if (!inRange(dateKey, fromKey, toKey)) continue;
    const subtotal = money4(sale.subtotal);
    const total = money4(sale.total_amount);
    const netFactor = subtotal > 0 ? clamp(total / subtotal, 0, 1) : 1;
    for (const item of sale.sale_items ?? []) {
      const quantity = Number(item.quantity ?? 0);
      if (!Number.isFinite(quantity) || quantity === 0) continue;
      const condition = String(item.condition_type ?? "BRAND_NEW").toUpperCase() === "RECONDITIONED" ? "RECONDITIONED" : "BRAND_NEW";
      const cost = resolveCost(item.part_id, condition, dateKey, item.parts?.purchase_price);
      const grossSelling = round26(quantity * money4(item.unit_price));
      const selling = round26(grossSelling * netFactor);
      const totalCost = round26(quantity * cost.cost);
      totalDiscountApplied = round26(totalDiscountApplied + (grossSelling - selling));
      partRows.push({
        date: dateKey,
        source: "DIRECT_SALE",
        reference: sale.sale_code,
        partCode: item.parts?.part_code ?? "",
        partName: item.parts?.part_name ?? "Unknown part",
        condition,
        quantity,
        sellingPrice: round26(money4(item.unit_price) * netFactor),
        costPrice: cost.cost,
        totalSellingValue: selling,
        totalCostValue: totalCost,
        profit: round26(selling - totalCost),
        costSource: cost.source
      });
    }
  }
  const returnDateByLine = /* @__PURE__ */ new Map();
  for (const movement of repairReturnMovements ?? []) {
    if (!movement.reference_id) continue;
    const key = String(movement.reference_id);
    if (!returnDateByLine.has(key)) returnDateByLine.set(key, movement.created_at);
  }
  for (const job of repairJobs) {
    const invoices = (job.invoices ?? []).filter((invoice) => invoice.invoice_status !== "CANCELLED");
    const primaryInvoice = invoices[0] ?? null;
    const invoiceFactor = primaryInvoice && money4(primaryInvoice.subtotal) > 0 ? clamp(1 - money4(primaryInvoice.discount) / money4(primaryInvoice.subtotal), 0, 1) : 1;
    for (const line of job.repair_job_parts ?? []) {
      const status = String(line.stock_status ?? "REQUESTED").toUpperCase();
      if (status === "RETURNED") {
        const hasReturnMovement = returnDateByLine.has(String(line.id));
        if (!hasReturnMovement) continue;
        const rawQty2 = Number(line.quantity ?? 0);
        if (!Number.isFinite(rawQty2) || rawQty2 === 0) continue;
        const condition2 = String(line.condition_type ?? "BRAND_NEW").toUpperCase() === "RECONDITIONED" ? "RECONDITIONED" : "BRAND_NEW";
        const addDateKey = toColomboDateKey(line.created_at);
        if (inRange(addDateKey, fromKey, toKey)) {
          const addQty = Math.abs(rawQty2);
          const addCost = resolveCost(line.part_id, condition2, addDateKey, line.parts?.purchase_price);
          const addGross = round26(addQty * money4(line.unit_price));
          const addSelling = round26(addGross * invoiceFactor);
          const addCostTotal = round26(addQty * addCost.cost);
          totalDiscountApplied = round26(totalDiscountApplied + (addGross - addSelling));
          partRows.push({
            date: addDateKey,
            source: "REPAIR_JOB",
            reference: job.job_code,
            partCode: line.parts?.part_code ?? "",
            partName: line.parts?.part_name ?? "Unknown part",
            condition: condition2,
            quantity: addQty,
            sellingPrice: round26(money4(line.unit_price) * invoiceFactor),
            costPrice: addCost.cost,
            totalSellingValue: addSelling,
            totalCostValue: addCostTotal,
            profit: round26(addSelling - addCostTotal),
            costSource: addCost.source
          });
        }
        const returnAt = returnDateByLine.get(String(line.id)) ?? line.created_at;
        const returnDateKey = toColomboDateKey(returnAt);
        if (inRange(returnDateKey, fromKey, toKey)) {
          const retQty = -Math.abs(rawQty2);
          const retCost = resolveCost(line.part_id, condition2, returnDateKey, line.parts?.purchase_price);
          const retGross = round26(retQty * money4(line.unit_price));
          const retSelling = round26(retGross * invoiceFactor);
          const retCostTotal = round26(retQty * retCost.cost);
          totalDiscountApplied = round26(totalDiscountApplied + (retGross - retSelling));
          partRows.push({
            date: returnDateKey,
            source: "REPAIR_JOB",
            reference: job.job_code,
            partCode: line.parts?.part_code ?? "",
            partName: line.parts?.part_name ?? "Unknown part",
            condition: condition2,
            quantity: retQty,
            sellingPrice: round26(money4(line.unit_price) * invoiceFactor),
            costPrice: retCost.cost,
            totalSellingValue: retSelling,
            totalCostValue: retCostTotal,
            profit: round26(retSelling - retCostTotal),
            costSource: retCost.source
          });
        }
        continue;
      }
      const dateKey = toColomboDateKey(line.created_at);
      if (!inRange(dateKey, fromKey, toKey)) continue;
      const rawQty = Number(line.quantity ?? 0);
      if (!Number.isFinite(rawQty) || rawQty === 0) continue;
      const quantity = Math.abs(rawQty);
      const condition = String(line.condition_type ?? "BRAND_NEW").toUpperCase() === "RECONDITIONED" ? "RECONDITIONED" : "BRAND_NEW";
      const cost = resolveCost(line.part_id, condition, dateKey, line.parts?.purchase_price);
      const grossSelling = round26(quantity * money4(line.unit_price));
      const selling = round26(grossSelling * invoiceFactor);
      const totalCost = round26(quantity * cost.cost);
      totalDiscountApplied = round26(totalDiscountApplied + (grossSelling - selling));
      partRows.push({
        date: dateKey,
        source: "REPAIR_JOB",
        reference: job.job_code,
        partCode: line.parts?.part_code ?? "",
        partName: line.parts?.part_name ?? "Unknown part",
        condition,
        quantity,
        sellingPrice: round26(money4(line.unit_price) * invoiceFactor),
        costPrice: cost.cost,
        totalSellingValue: selling,
        totalCostValue: totalCost,
        profit: round26(selling - totalCost),
        costSource: cost.source
      });
    }
    for (const invoice of invoices) {
      const dateKey = toColomboDateKey(invoice.invoice_date);
      if (!inRange(dateKey, fromKey, toKey)) continue;
      const factor = money4(invoice.subtotal) > 0 ? clamp(1 - money4(invoice.discount) / money4(invoice.subtotal), 0, 1) : 1;
      const items = invoice.invoice_items ?? [];
      const labourGross = round26(
        items.filter((item) => item.item_type === "LABOUR").reduce((sum2, item) => sum2 + money4(item.subtotal), 0)
      );
      const otherGross = round26(
        items.filter((item) => item.item_type === "SERVICE" || item.item_type === "OTHER").reduce((sum2, item) => sum2 + money4(item.subtotal), 0)
      );
      const additional = round26(money4(invoice.additional_charges));
      const labourCharges = round26(labourGross * factor);
      const otherRepairCharges = round26(otherGross * factor + additional);
      const totalRepairCharges2 = round26(labourCharges + otherRepairCharges);
      if (totalRepairCharges2 === 0) continue;
      repairChargeRows.push({
        date: dateKey,
        jobId: job.job_code,
        invoiceCode: invoice.invoice_code,
        customer: job.customers?.full_name ?? "Walk-in Customer",
        vehicle: job.vehicle_number ?? job.vehicles?.registration_number ?? "",
        labourCharges,
        otherRepairCharges,
        totalRepairCharges: totalRepairCharges2
      });
    }
  }
  for (const expense of expenses) {
    const dateKey = toColomboDateKey(expense.expense_date);
    if (!inRange(dateKey, fromKey, toKey)) continue;
    expenseRows.push({
      date: dateKey,
      expenseId: expense.expense_code,
      category: expense.expense_categories?.category_name ?? "",
      description: expense.description ?? "",
      amount: round26(money4(expense.amount)),
      status: String(expense.expense_status ?? "PAID").toUpperCase()
    });
  }
  const dayMap = /* @__PURE__ */ new Map();
  const ensureDay = (date) => {
    let row = dayMap.get(date);
    if (!row) {
      row = { date, partProfit: 0, repairCharges: 0, expenses: 0, netDailyProfit: 0 };
      dayMap.set(date, row);
    }
    return row;
  };
  for (const row of partRows) {
    const day = ensureDay(row.date);
    day.partProfit = round26(day.partProfit + row.profit);
  }
  for (const row of repairChargeRows) ensureDay(row.date).repairCharges = round26(ensureDay(row.date).repairCharges + row.totalRepairCharges);
  for (const row of expenseRows) ensureDay(row.date).expenses = round26(ensureDay(row.date).expenses + row.amount);
  for (const day of dayMap.values()) {
    day.netDailyProfit = round26(day.partProfit + day.repairCharges - day.expenses);
  }
  const dailyRows = [];
  for (let index = 0; index < days; index += 1) {
    const key = toColomboDateKey(new Date(fromDate.getTime() + index * DAY_MS2));
    dailyRows.push(
      dayMap.get(key) ?? { date: key, partProfit: 0, repairCharges: 0, expenses: 0, netDailyProfit: 0 }
    );
  }
  const sparePartsSellingValue = round26(partRows.reduce((sum2, row) => sum2 + row.totalSellingValue, 0));
  const sparePartsCostValue = round26(partRows.reduce((sum2, row) => sum2 + row.totalCostValue, 0));
  const totalPartProfit = round26(partRows.reduce((sum2, row) => sum2 + row.profit, 0));
  const totalLabourCharges = round26(repairChargeRows.reduce((sum2, row) => sum2 + row.labourCharges, 0));
  const totalOtherRepairCharges = round26(repairChargeRows.reduce((sum2, row) => sum2 + row.otherRepairCharges, 0));
  const totalRepairCharges = round26(repairChargeRows.reduce((sum2, row) => sum2 + row.totalRepairCharges, 0));
  const totalExpenses = round26(expenseRows.reduce((sum2, row) => sum2 + row.amount, 0));
  const costFallbackCount = partRows.filter((row) => row.costSource === "CURRENT_PURCHASE_PRICE_ASSUMED").length;
  partRows.sort((a, b) => a.date === b.date ? a.reference.localeCompare(b.reference) : b.date.localeCompare(a.date));
  repairChargeRows.sort((a, b) => a.date === b.date ? a.invoiceCode.localeCompare(b.invoiceCode) : b.date.localeCompare(a.date));
  expenseRows.sort((a, b) => a.date === b.date ? a.expenseId.localeCompare(b.expenseId) : b.date.localeCompare(a.date));
  return {
    from: fromKey,
    to: toKey,
    generatedAt: (/* @__PURE__ */ new Date()).toISOString(),
    basis: {
      partProfit: "Part Profit = Qty \xD7 (actual unit selling price \u2212 historical unit cost). Direct sales use COMPLETED sales/sale_items (sale date); repair parts use ISSUED repair_job_parts (stock-issue date). REQUESTED, RETURNED and cancelled records are excluded. Direct-sale invoices and repair PART invoice lines are not counted again because they mirror these source lines.",
      repairCharges: "Repair charges are invoiced LABOUR + SERVICE/OTHER items plus invoice additional charges, with invoice discounts prorated across eligible lines. PART invoice items are excluded so part cost is not subtracted twice. Cancelled invoices/jobs are excluded.",
      expenses: "Daily expenses are recorded Expenses-module entries by business date. Cancelled/voided entries are excluded. Supplier purchases are never treated as daily expenses because their cost is already in part cost.",
      cost: "Historical unit cost is the quantity-weighted average of RECEIVED purchase items for the same part and condition on or before the transaction date. When no such purchase history exists, the part's current purchase price is used and flagged as an assumption.",
      note: "Profit is accrual-based: cash receipts, credit balances and payment refunds do not change profit. All dates are Asia/Colombo business dates. No records are created or modified by this report."
    },
    summary: {
      totalPartProfit,
      totalRepairCharges,
      totalExpenses,
      netDailyProfit: round26(totalPartProfit + totalRepairCharges - totalExpenses),
      sparePartsSellingValue,
      sparePartsCostValue,
      totalLabourCharges,
      totalOtherRepairCharges,
      totalDiscountApplied,
      costFallbackCount
    },
    partRows,
    repairChargeRows,
    expenseRows,
    dailyRows
  };
}

// backend/src/services/reportDetail.service.ts
var REPORT_KINDS = [
  "profit",
  "daily-profit",
  "direct-sales",
  "repair-jobs",
  "payments",
  "expenses",
  "sales-repairs",
  "attendance"
];
function normaliseKind(value) {
  return REPORT_KINDS.includes(value) ? value : null;
}
function methodLabel3(method) {
  return method ? titleCase(method) : "Cash";
}
function shortText2(value, fallback, max = 70) {
  const text = (value ?? "").toString().replace(/\s+/g, " ").trim();
  if (!text) return fallback;
  return text.length > max ? `${text.slice(0, max - 1)}...` : text;
}
var COLOMBO_OFFSET_MS_LOCAL = 5.5 * 60 * 60 * 1e3;
function utcDateOnlyFromColomboInstant2(value) {
  const shifted = new Date(value.getTime() + COLOMBO_OFFSET_MS_LOCAL);
  return new Date(Date.UTC(shifted.getUTCFullYear(), shifted.getUTCMonth(), shifted.getUTCDate()));
}
function invoiceStatusLabel5(status) {
  switch (status) {
    case "PAID":
      return "Paid";
    case "PARTIAL":
      return "Partial";
    case "CANCELLED":
      return "Cancelled";
    case "UNPAID":
    default:
      return "Pending";
  }
}
var META = {
  "profit": { title: "Profit Report", description: "Revenue, expenses and net profit for the selected period." },
  "daily-profit": {
    title: "Daily Profit Report",
    description: "Spare-parts profit plus repair charges minus expenses, using Sri Lanka business dates."
  },
  "direct-sales": { title: "Direct Sales Report", description: "Over-the-counter part sales (direct sale invoices) for the selected period." },
  "repair-jobs": { title: "Repair Job Report", description: "Repair jobs created in the selected period and their billing status." },
  "payments": { title: "Payment Report", description: "Customer payments collected in the selected period." },
  "expenses": { title: "Expenses Report", description: "Business expenses recorded in the selected period." },
  "sales-repairs": { title: "Direct Sales + Repair Job Sales Report", description: "Combined sales report: direct sales plus repair job sales for the selected period." },
  "attendance": { title: "Monthly Attendance Report", description: "Employee attendance records, working hours and status for the selected period." }
};
async function getReportDetail(kind, periodInput) {
  const period = normalisePeriod(periodInput);
  const { range, window, buckets } = describePeriod(period);
  const previous = previousWindow(window);
  if (kind === "daily-profit") {
    const from = toColomboDateKey(window.from);
    const to = toColomboDateKey(new Date(window.to.getTime() - 1));
    const daily = await getDailyProfitReport({ from, to });
    return {
      kind,
      ...META[kind],
      period,
      range,
      cards: [
        { label: "Total Part Profit", value: daily.summary.totalPartProfit, kind: "money", note: "Parts sold \u2212 historical part cost" },
        { label: "Total Repair Charges", value: daily.summary.totalRepairCharges, kind: "money", note: "Labour, service and other charges" },
        { label: "Total Expenses", value: daily.summary.totalExpenses, kind: "money", note: "Expenses module only" },
        { label: "Net Daily Profit", value: daily.summary.netDailyProfit, kind: "money", note: "Part profit + charges \u2212 expenses" }
      ],
      trend: {
        labels: daily.dailyRows.map((row) => row.date),
        primary: daily.dailyRows.map((row) => row.netDailyProfit),
        secondary: daily.dailyRows.map((row) => row.partProfit),
        primaryLabel: "Net Daily Profit",
        secondaryLabel: "Part Profit"
      },
      table: {
        headers: ["Date", "Part Profit", "Repair Charges", "Expenses", "Net Profit", "Result"],
        rows: daily.dailyRows.map((row) => [
          row.date,
          row.partProfit,
          row.repairCharges,
          row.expenses,
          row.netDailyProfit,
          row.netDailyProfit >= 0 ? "Profit" : "Loss"
        ])
      }
    };
  }
  if (kind === "profit") {
    const [invoices, expenses, prevInv, prevExp] = await Promise.all([
      prisma.invoices.findMany({ where: { invoice_date: { gte: window.from, lt: window.to }, invoice_status: { not: "CANCELLED" } }, select: { invoice_date: true, total_amount: true } }),
      prisma.expenses.findMany({ where: { expense_date: { gte: utcDateOnlyFromColomboInstant2(window.from), lt: utcDateOnlyFromColomboInstant2(window.to) } }, select: { expense_date: true, amount: true } }),
      prisma.invoices.aggregate({ where: { invoice_date: { gte: previous.from, lt: previous.to }, invoice_status: { not: "CANCELLED" } }, _sum: { total_amount: true } }),
      prisma.expenses.aggregate({ where: { expense_date: { gte: utcDateOnlyFromColomboInstant2(previous.from), lt: utcDateOnlyFromColomboInstant2(previous.to) } }, _sum: { amount: true } })
    ]);
    const revenue = round25(sum(invoices.map((i) => money(i.total_amount))));
    const expenseTotal = round25(sum(expenses.map((e) => money(e.amount))));
    const profit = round25(revenue - expenseTotal);
    const margin = revenue > 0 ? round1(profit / revenue * 100) : 0;
    const prevRevenue = round25(money(prevInv._sum.total_amount));
    const prevProfit = round25(prevRevenue - money(prevExp._sum.amount));
    const labels2 = buckets.map((b) => b.label);
    const revenueTrend = buckets.map((b) => round25(sum(invoices.filter((i) => inWindow(i.invoice_date, b.start, b.end)).map((i) => money(i.total_amount)))));
    const expenseTrend = buckets.map((b) => round25(sum(expenses.filter((e) => inWindow(e.expense_date, b.start, b.end)).map((e) => money(e.amount)))));
    const rows2 = buckets.map((b, i) => {
      const rev = revenueTrend[i];
      const exp = expenseTrend[i];
      const p = round25(rev - exp);
      return [b.label, rev, exp, p, rev > 0 ? `${round1(p / rev * 100)}%` : "0%", p >= 0 ? "Profit" : "Loss"];
    }).filter((r) => r[1] !== 0 || r[2] !== 0);
    return {
      kind,
      ...META[kind],
      period,
      range,
      cards: [
        { label: "Total Revenue", value: revenue, kind: "money", note: pctNote(changePct(revenue, prevRevenue)) },
        { label: "Total Expenses", value: expenseTotal, kind: "money", note: pctNote(changePct(expenseTotal, round25(money(prevExp._sum.amount)))) },
        { label: "Net Profit", value: profit, kind: "money", note: pctNote(changePct(profit, prevProfit)) },
        { label: "Profit Margin", value: margin, kind: "percent", note: revenue > 0 ? "Of total revenue" : "No revenue in period" }
      ],
      trend: { labels: labels2, primary: revenueTrend, secondary: expenseTrend, primaryLabel: "Revenue", secondaryLabel: "Expenses" },
      table: { headers: ["Period", "Revenue", "Expenses", "Net Profit", "Margin", "Result"], rows: rows2 }
    };
  }
  if (kind === "direct-sales") {
    const [rows2, prev2] = await Promise.all([
      prisma.invoices.findMany({
        where: { invoice_type: "Direct Sale", invoice_date: { gte: window.from, lt: window.to }, invoice_status: { not: "CANCELLED" } },
        select: { invoice_code: true, invoice_date: true, total_amount: true, paid_amount: true, balance_amount: true, invoice_status: true, customers: { select: { full_name: true } }, invoice_items: { select: { quantity: true } } },
        orderBy: { invoice_date: "desc" }
      }),
      prisma.invoices.aggregate({ where: { invoice_type: "Direct Sale", invoice_date: { gte: previous.from, lt: previous.to }, invoice_status: { not: "CANCELLED" } }, _sum: { total_amount: true }, _count: { _all: true } })
    ]);
    const total2 = round25(sum(rows2.map((r) => money(r.total_amount))));
    const itemsSold = sum(rows2.flatMap((r) => (r.invoice_items ?? []).map((i) => Number(i.quantity ?? 0))));
    const prevTotal2 = round25(money(prev2._sum.total_amount));
    const labels2 = buckets.map((b) => b.label);
    const trend2 = buckets.map((b) => round25(sum(rows2.filter((r) => inWindow(r.invoice_date, b.start, b.end)).map((r) => money(r.total_amount)))));
    return {
      kind,
      ...META[kind],
      period,
      range,
      cards: [
        { label: "Direct Sales Total", value: total2, kind: "money", note: pctNote(changePct(total2, prevTotal2)) },
        { label: "Sales Count", value: rows2.length, kind: "number", note: `${prev2._count._all ?? 0} in previous period` },
        { label: "Items Sold", value: itemsSold, kind: "number", note: "Units across direct sales" },
        { label: "Average Sale", value: rows2.length ? round25(total2 / rows2.length) : 0, kind: "money", note: "Per direct sale" }
      ],
      trend: { labels: labels2, primary: trend2, secondary: labels2.map(() => 0), primaryLabel: "Sales", secondaryLabel: "" },
      table: {
        headers: ["Date", "Invoice ID", "Customer", "Description", "Amount", "Status"],
        rows: rows2.map((r) => [displayDate(r.invoice_date), r.invoice_code, r.customers?.full_name ?? "Walk-in Customer", "Direct Sale", money(r.total_amount), invoiceStatusLabel5(r.invoice_status)])
      }
    };
  }
  if (kind === "repair-jobs") {
    const [rows2, prev2] = await Promise.all([
      prisma.repair_jobs.findMany({
        where: { created_at: { gte: window.from, lt: window.to } },
        select: { job_code: true, job_status: true, complaint: true, description: true, vehicle_number: true, estimated_cost: true, created_at: true, customers: { select: { full_name: true } }, invoices: { select: { total_amount: true } }, repair_job_parts: { select: { subtotal: true, stock_status: true } }, repair_job_labour: { select: { subtotal: true } } },
        orderBy: { created_at: "desc" }
      }),
      prisma.repair_jobs.count({ where: { created_at: { gte: previous.from, lt: previous.to } } })
    ]);
    const totalValue = round25(sum(rows2.map((job) => jobAmount(job))));
    const completed = rows2.filter((j) => ["COMPLETED", "DELIVERED"].includes(String(j.job_status))).length;
    const labels2 = buckets.map((b) => b.label);
    const trend2 = buckets.map((b) => rows2.filter((r) => inWindow(r.created_at, b.start, b.end)).length);
    return {
      kind,
      ...META[kind],
      period,
      range,
      cards: [
        { label: "Total Jobs", value: rows2.length, kind: "number", note: pctNote(changePct(rows2.length, prev2)) },
        { label: "Completed / Delivered", value: completed, kind: "number", note: `Of ${rows2.length} jobs in period` },
        { label: "Job Value", value: totalValue, kind: "money", note: "Invoiced or estimated value" },
        { label: "Average Job Value", value: rows2.length ? round25(totalValue / rows2.length) : 0, kind: "money", note: "Per job" }
      ],
      trend: { labels: labels2, primary: trend2, secondary: labels2.map(() => 0), primaryLabel: "Jobs", secondaryLabel: "" },
      table: {
        headers: ["Date", "Job ID", "Customer", "Description", "Amount", "Status"],
        rows: rows2.map((job) => [displayDate(job.created_at), job.job_code, job.customers?.full_name ?? "Walk-in Customer", shortText2(job.complaint ?? job.description, `Repair job for ${job.vehicle_number}`), round25(jobAmount(job)), STATUS_META2[String(job.job_status)]?.label ?? titleCase(job.job_status)])
      }
    };
  }
  if (kind === "payments") {
    const [rows2, prev2] = await Promise.all([
      prisma.payments.findMany({
        where: { payment_date: { gte: window.from, lt: window.to } },
        select: { payment_code: true, payment_date: true, amount: true, payment_method: true, payment_status: true, customers: { select: { full_name: true } }, payment_allocations: { select: { invoices: { select: { invoice_code: true } } } } },
        orderBy: { payment_date: "desc" }
      }),
      prisma.payments.aggregate({ where: { payment_date: { gte: previous.from, lt: previous.to } }, _sum: { amount: true } })
    ]);
    const total2 = round25(sum(rows2.map((r) => money(r.amount))));
    const prevTotal2 = round25(money(prev2._sum.amount));
    const labels2 = buckets.map((b) => b.label);
    const trend2 = buckets.map((b) => round25(sum(rows2.filter((r) => inWindow(r.payment_date, b.start, b.end)).map((r) => money(r.amount)))));
    return {
      kind,
      ...META[kind],
      period,
      range,
      cards: [
        { label: "Payments Received", value: total2, kind: "money", note: pctNote(changePct(total2, prevTotal2)) },
        { label: "Payment Count", value: rows2.length, kind: "number", note: "Transactions in period" },
        { label: "Average Payment", value: rows2.length ? round25(total2 / rows2.length) : 0, kind: "money", note: "Per transaction" },
        { label: "Cash Payments", value: rows2.filter((r) => String(r.payment_method) === "CASH").length, kind: "number", note: mixNote(rows2) }
      ],
      trend: { labels: labels2, primary: trend2, secondary: labels2.map(() => 0), primaryLabel: "Payments", secondaryLabel: "" },
      table: {
        headers: ["Date", "Payment ID", "Customer", "Description", "Amount", "Status"],
        rows: rows2.map((p) => {
          const invCodes = (p.payment_allocations ?? []).map((a) => a.invoices?.invoice_code).filter(Boolean);
          return [displayDate(p.payment_date), p.payment_code, p.customers?.full_name ?? "Walk-in Customer", `${methodLabel3(p.payment_method)} - ${invCodes.join(", ") || "Unallocated"}`, money(p.amount), titleCase(p.payment_status) || "Completed"];
        })
      }
    };
  }
  if (kind === "sales-repairs") {
    const [directSales, repairSales, prevDirect, prevRepair] = await Promise.all([
      prisma.invoices.findMany({
        where: { invoice_type: "Direct Sale", invoice_date: { gte: window.from, lt: window.to }, invoice_status: { not: "CANCELLED" } },
        select: { invoice_code: true, invoice_date: true, total_amount: true, invoice_status: true, customers: { select: { full_name: true } } },
        orderBy: { invoice_date: "desc" }
      }),
      prisma.invoices.findMany({
        where: { invoice_type: "Repair Invoice", invoice_date: { gte: window.from, lt: window.to }, invoice_status: { not: "CANCELLED" } },
        select: { invoice_code: true, invoice_date: true, total_amount: true, invoice_status: true, customers: { select: { full_name: true } }, repair_jobs: { select: { job_code: true } } },
        orderBy: { invoice_date: "desc" }
      }),
      prisma.invoices.aggregate({ where: { invoice_type: "Direct Sale", invoice_date: { gte: previous.from, lt: previous.to }, invoice_status: { not: "CANCELLED" } }, _sum: { total_amount: true } }),
      prisma.invoices.aggregate({ where: { invoice_type: "Repair Invoice", invoice_date: { gte: previous.from, lt: previous.to }, invoice_status: { not: "CANCELLED" } }, _sum: { total_amount: true } })
    ]);
    const directTotal = round25(sum(directSales.map((r) => money(r.total_amount))));
    const repairTotal = round25(sum(repairSales.map((r) => money(r.total_amount))));
    const grandTotal = round25(directTotal + repairTotal);
    const labels2 = buckets.map((b) => b.label);
    const directTrend = buckets.map((b) => round25(sum(directSales.filter((r) => inWindow(r.invoice_date, b.start, b.end)).map((r) => money(r.total_amount)))));
    const repairTrend = buckets.map((b) => round25(sum(repairSales.filter((r) => inWindow(r.invoice_date, b.start, b.end)).map((r) => money(r.total_amount)))));
    const directRows = directSales.map((r) => [displayDate(r.invoice_date), r.invoice_code, r.customers?.full_name ?? "Walk-in Customer", "Direct Sale", money(r.total_amount), invoiceStatusLabel5(r.invoice_status)]);
    const repairRows = repairSales.map((r) => [displayDate(r.invoice_date), r.invoice_code, r.customers?.full_name ?? "Walk-in Customer", `Repair Job Sale${r.repair_jobs?.job_code ? ` (${r.repair_jobs.job_code})` : ""}`, money(r.total_amount), invoiceStatusLabel5(r.invoice_status)]);
    return {
      kind,
      ...META[kind],
      period,
      range,
      cards: [
        { label: "Direct Sales", value: directTotal, kind: "money", note: `${directSales.length} direct sale(s)` },
        { label: "Repair Job Sales", value: repairTotal, kind: "money", note: `${repairSales.length} repair job sale(s)` },
        { label: "Total Sales (Direct + Repair)", value: grandTotal, kind: "money", note: `Direct sales + repair job sales = ${grandTotal.toLocaleString("en-LK")}` },
        { label: "Total Records", value: directSales.length + repairSales.length, kind: "number", note: pctNote(changePct(grandTotal, round25(money(prevDirect._sum.total_amount) + money(prevRepair._sum.total_amount)))) }
      ],
      trend: { labels: labels2, primary: directTrend, secondary: repairTrend, primaryLabel: "Direct Sales", secondaryLabel: "Repair Job Sales" },
      table: { headers: ["Date", "Invoice ID", "Customer", "Description", "Amount", "Status"], rows: [...directRows, ...repairRows] },
      sections: [
        { title: "Direct Sales", headers: ["Date", "Invoice ID", "Customer", "Description", "Amount", "Status"], rows: directRows },
        { title: "Repair Job Sales", headers: ["Date", "Invoice ID", "Customer", "Description", "Amount", "Status"], rows: repairRows }
      ]
    };
  }
  if (kind === "attendance") {
    const [rows2, prevRows] = await Promise.all([
      prisma.attendances.findMany({
        where: { attendance_date: { gte: window.from, lt: window.to } },
        select: {
          attendance_code: true,
          employee_name: true,
          attendance_date: true,
          time_in: true,
          time_out: true,
          remarks: true
        },
        orderBy: [{ attendance_date: "desc" }, { time_in: "desc" }]
      }),
      prisma.attendances.findMany({
        where: { attendance_date: { gte: previous.from, lt: previous.to } },
        select: { time_in: true, time_out: true }
      })
    ]);
    const toHours = (tin, tout) => {
      if (!tin || !tout) return 0;
      const diff = (new Date(tout).getTime() - new Date(tin).getTime()) / 36e5;
      return diff > 0 ? round25(diff) : 0;
    };
    const statusOf = (tin, tout) => tin && tout ? "Present" : tin ? "Incomplete" : "Absent";
    const present = rows2.filter((r) => r.time_in && r.time_out).length;
    const incomplete = rows2.filter((r) => r.time_in && !r.time_out).length;
    const totalHours = round25(sum(rows2.map((r) => toHours(r.time_in, r.time_out))));
    const prevPresent = prevRows.filter((r) => r.time_in && r.time_out).length;
    const labels2 = buckets.map((b) => b.label);
    const presentTrend = buckets.map((b) => rows2.filter((r) => inWindow(r.attendance_date, b.start, b.end) && r.time_in && r.time_out).length);
    const hoursTrend = buckets.map((b) => round25(sum(rows2.filter((r) => inWindow(r.attendance_date, b.start, b.end)).map((r) => toHours(r.time_in, r.time_out)))));
    return {
      kind,
      ...META[kind],
      period,
      range,
      cards: [
        { label: "Present Records", value: present, kind: "number", note: pctNote(changePct(present, prevPresent)) },
        { label: "Incomplete Records", value: incomplete, kind: "number", note: "Time in without time out" },
        { label: "Total Working Hours", value: totalHours, kind: "number", note: "Hours (present records)" },
        { label: "Attendance Records", value: rows2.length, kind: "number", note: "Total records in period" }
      ],
      trend: { labels: labels2, primary: presentTrend, secondary: hoursTrend, primaryLabel: "Present", secondaryLabel: "Hours" },
      table: {
        headers: ["Date", "Attendance ID", "Employee", "Time In / Out", "Hours", "Status"],
        rows: rows2.map((r) => {
          const tin = r.time_in ? new Date(r.time_in).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Colombo" }) : "-";
          const tout = r.time_out ? new Date(r.time_out).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Colombo" }) : "-";
          const hrs = toHours(r.time_in, r.time_out);
          return [displayDate(r.attendance_date), r.attendance_code, r.employee_name, `${tin} - ${tout}`, hrs, statusOf(r.time_in, r.time_out)];
        })
      }
    };
  }
  const [rows, prev] = await Promise.all([
    prisma.expenses.findMany({ where: { expense_date: { gte: window.from, lt: window.to } }, select: { expense_code: true, expense_date: true, description: true, amount: true, paid_to: true, expense_status: true }, orderBy: { expense_date: "desc" } }),
    prisma.expenses.aggregate({ where: { expense_date: { gte: previous.from, lt: previous.to } }, _sum: { amount: true } })
  ]);
  const total = round25(sum(rows.map((r) => money(r.amount))));
  const prevTotal = round25(money(prev._sum.amount));
  const labels = buckets.map((b) => b.label);
  const trend = buckets.map((b) => round25(sum(rows.filter((r) => inWindow(r.expense_date, b.start, b.end)).map((r) => money(r.amount)))));
  return {
    kind,
    ...META[kind],
    period,
    range,
    cards: [
      { label: "Total Expenses", value: total, kind: "money", note: pctNote(changePct(total, prevTotal)) },
      { label: "Expense Count", value: rows.length, kind: "number", note: "Records in period" },
      { label: "Average Expense", value: rows.length ? round25(total / rows.length) : 0, kind: "money", note: "Per record" },
      { label: "Largest Expense", value: rows.length ? Math.max(...rows.map((r) => money(r.amount))) : 0, kind: "money", note: "Single highest record" }
    ],
    trend: { labels, primary: trend, secondary: labels.map(() => 0), primaryLabel: "Expenses", secondaryLabel: "" },
    table: {
      headers: ["Date", "Expense ID", "Paid To", "Description", "Amount", "Status"],
      rows: rows.map((e) => [displayDate(e.expense_date), e.expense_code, e.paid_to || "-", shortText2(e.description, "Expense"), money(e.amount), titleCase(e.expense_status) || "Paid"])
    }
  };
}
function pctNote(pct) {
  if (pct === null) return "No previous-period data";
  const dir = pct >= 0 ? "above" : "below";
  return `${Math.abs(pct)}% ${dir} previous period`;
}
function jobAmount(job) {
  const invoiceTotal = sum((job.invoices ?? []).map((invoice) => money(invoice.total_amount)));
  const partsTotal = sum((job.repair_job_parts ?? []).filter((p) => p.stock_status !== "RETURNED").map((p) => money(p.subtotal)));
  const labourTotal = sum((job.repair_job_labour ?? []).map((l) => money(l.subtotal)));
  const estimated = money(job.estimated_cost);
  return invoiceTotal > 0 ? invoiceTotal : estimated > 0 ? estimated : partsTotal + labourTotal;
}
function mixNote(rows) {
  const cash = rows.filter((r) => String(r.payment_method) === "CASH").length;
  return `${cash} cash, ${rows.length - cash} non-cash`;
}
async function getReportHub(periodInput) {
  const period = normalisePeriod(periodInput);
  const { range } = describePeriod(period);
  const kinds = ["profit", "daily-profit", "direct-sales", "repair-jobs", "sales-repairs", "payments", "expenses", "attendance"];
  const details = await Promise.all(kinds.map((k) => getReportDetail(k, period)));
  const cards = details.map((d) => ({
    kind: d.kind,
    title: d.title,
    description: d.description,
    primary: { label: d.cards[0].label, value: d.cards[0].value, kind: d.cards[0].kind },
    secondary: { label: d.cards[1].label, value: d.cards[1].value, kind: d.cards[1].kind }
  }));
  return { period, range, cards };
}

// backend/src/controllers/report.controller.ts
function canSee2(user, permissionKey) {
  if ((user.roles ?? []).includes("Administrator")) return true;
  return (user.permissions ?? []).includes(permissionKey);
}
var getReportHandler = async (req, res) => {
  try {
    const user = res.locals.authUser ?? {
      id: "",
      roles: [],
      permissions: []
    };
    const data = await getReport(req.query.range, req.query.from, req.query.to);
    const visibility = {
      // Aggregate revenue is part of the reporting module itself (the dashboard
      // shows it to the same audience); itemised sales need the Sales module.
      revenue: canSee2(user, "sales.view") || canSee2(user, "reports.view"),
      sales: canSee2(user, "sales.view"),
      repairs: canSee2(user, "repairs.view"),
      inventory: canSee2(user, "inventory.view"),
      purchases: canSee2(user, "purchases.view"),
      payments: canSee2(user, "payments.view") || canSee2(user, "sales.view"),
      expenses: canSee2(user, "expenses.view")
    };
    const tables = emptyTables();
    if (visibility.sales) tables.sales = data.tables.sales;
    if (visibility.repairs) tables.repairs = data.tables.repairs;
    if (visibility.inventory) tables.inventory = data.tables.inventory;
    if (visibility.purchases) tables.purchases = data.tables.purchases;
    if (visibility.payments) tables.payments = data.tables.payments;
    if (visibility.expenses) tables.expenses = data.tables.expenses;
    const payload = {
      ...data,
      summary: {
        ...data.summary,
        ...visibility.revenue ? {} : { revenue: 0, netProfit: 0, marginPct: 0, invoiceCount: 0, revenueChangePct: null },
        ...visibility.expenses ? {} : { expenses: 0, netProfit: 0, marginPct: 0, expensesChangePct: null },
        ...visibility.repairs ? {} : { repairs: 0, partsSold: 0 },
        ...visibility.payments ? {} : { paymentsReceived: 0, outstanding: 0 },
        ...visibility.purchases ? {} : { purchasesValue: 0 }
      },
      trend: {
        labels: data.trend.labels,
        revenue: visibility.revenue ? data.trend.revenue : data.trend.labels.map(() => 0),
        expenses: visibility.expenses ? data.trend.expenses : data.trend.labels.map(() => 0)
      },
      jobStatus: visibility.repairs ? data.jobStatus : { total: 0, items: [] },
      topParts: visibility.inventory || visibility.repairs ? data.topParts : [],
      serviceRevenue: visibility.revenue ? data.serviceRevenue : [],
      tables,
      visibility
    };
    res.status(200).json({ success: true, data: payload });
  } catch (error) {
    console.error("Reports aggregation error:", error);
    res.status(500).json({ success: false, message: "Unable to load report data." });
  }
};
var getDailyProfitHandler = async (req, res) => {
  try {
    const user = res.locals.authUser ?? { id: "", roles: [], permissions: [] };
    if (!canSeeReportKind(user, "daily-profit")) {
      res.status(403).json({ success: false, message: "You do not have permission to view this report." });
      return;
    }
    const data = await getDailyProfitReport({ from: req.query.from, to: req.query.to });
    res.status(200).json({ success: true, data });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to load daily profit report.";
    const invalidInput = /date range|please select/i.test(message);
    console.error("Daily profit report error:", error);
    res.status(invalidInput ? 400 : 500).json({
      success: false,
      message: invalidInput ? message : "Unable to load daily profit report."
    });
  }
};
function canSeeReportKind(user, kind) {
  if ((user.roles ?? []).includes("Administrator")) return true;
  const perms = user.permissions ?? [];
  const has = (p) => perms.includes(p);
  switch (kind) {
    case "profit":
      return has("reports.view") || has("sales.view") || has("expenses.view");
    // Daily profit reveals part margins. Keep it inside the Reports module
    // rather than exposing it to every sales/expense viewer.
    case "daily-profit":
      return has("reports.view");
    case "direct-sales":
      return has("sales.view") || has("reports.view");
    case "repair-jobs":
      return has("repairs.view") || has("reports.view");
    case "payments":
      return has("payments.view") || has("sales.view") || has("reports.view");
    case "expenses":
      return has("expenses.view") || has("reports.view");
    case "sales-repairs":
      return has("sales.view") || has("repairs.view") || has("reports.view");
    case "attendance":
      return has("attendance.view") || has("employees.view") || has("reports.view");
    default:
      return false;
  }
}
var getReportHubHandler = async (req, res) => {
  try {
    const user = res.locals.authUser ?? { id: "", roles: [], permissions: [] };
    const hub = await getReportHub(req.query.period);
    const cards = hub.cards.filter((c) => canSeeReportKind(user, c.kind));
    res.status(200).json({ success: true, data: { ...hub, cards } });
  } catch (error) {
    console.error("Report hub error:", error);
    res.status(500).json({ success: false, message: "Unable to load reports." });
  }
};
var getReportDetailHandler = async (req, res) => {
  try {
    const user = res.locals.authUser ?? { id: "", roles: [], permissions: [] };
    const kind = normaliseKind(req.params.kind);
    if (!kind) {
      res.status(404).json({ success: false, message: "Report not found." });
      return;
    }
    if (!canSeeReportKind(user, kind)) {
      res.status(403).json({ success: false, message: "You do not have permission to view this report." });
      return;
    }
    const detail = await getReportDetail(kind, req.query.period);
    res.status(200).json({ success: true, data: detail });
  } catch (error) {
    console.error("Report detail error:", error);
    res.status(500).json({ success: false, message: "Unable to load report." });
  }
};

// backend/src/routes/report.routes.ts
var router11 = Router11();
router11.use(requireAuth, requirePermission("reports.view"));
router11.get("/", getReportHandler);
router11.get("/hub", getReportHubHandler);
router11.get("/daily-profit", getDailyProfitHandler);
router11.get("/detail/:kind", getReportDetailHandler);
var report_routes_default = router11;

// backend/src/routes/sales.routes.ts
import { Router as Router12 } from "express";

// backend/src/services/salesInvoice.service.ts
var PAYMENT_METHODS3 = ["CASH", "CARD", "BANK_TRANSFER", "CHEQUE", "OTHER"];
var invoiceInclude = {
  customers: true,
  users: { select: { full_name: true } },
  repair_jobs: {
    include: {
      mechanic: true,
      vehicles: true
    }
  },
  sales: { select: { id: true, sale_code: true } },
  invoice_items: {
    include: { parts: { select: { part_code: true, part_name: true } } },
    orderBy: { id: "asc" }
  },
  payment_allocations: {
    include: { payments: { include: { users: { select: { full_name: true } } } } },
    orderBy: { id: "asc" }
  }
};
function round27(value) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}
function paymentMethodLabel2(value) {
  switch (value) {
    case "CARD":
      return "Card";
    case "BANK_TRANSFER":
      return "Bank Transfer";
    case "CHEQUE":
      return "Cheque";
    case "OTHER":
      return "Other";
    case "CASH":
    default:
      return "Cash";
  }
}
function paymentMethodCode2(value) {
  const raw2 = String(value ?? "CASH").trim().toUpperCase().replace(/[\s-]+/g, "_");
  const normalized = raw2 === "BANK" || raw2 === "BANKTRANSFER" ? "BANK_TRANSFER" : raw2;
  if (PAYMENT_METHODS3.includes(normalized)) {
    return normalized;
  }
  throw new Error("Payment method must be Cash, Card, Bank Transfer, Cheque or Other.");
}
function invoiceStatusLabel6(status) {
  switch (status) {
    case "PAID":
      return "Paid";
    case "PARTIAL":
      return "Partially Paid";
    case "CANCELLED":
      return "Cancelled";
    case "UNPAID":
      return "Unpaid";
    default:
      return "Unpaid";
  }
}
function itemKind(type) {
  switch (type) {
    case "PART":
      return "Part";
    case "LABOUR":
      return "Labour";
    case "SERVICE":
      return "Service";
    default:
      return "Other";
  }
}
function mapInvoice2(row) {
  const job = row.repair_jobs;
  const type = row.repair_job_id ? "Repair Invoice" : row.sale_id || row.invoice_type === "Direct Sale" ? "Direct Sale" : row.invoice_type;
  const customer = row.customers;
  const total = money(row.total_amount);
  const paid = money(row.paid_amount);
  const balance = money(row.balance_amount);
  return {
    numericId: row.id.toString(),
    id: row.invoice_code,
    code: row.invoice_code,
    date: displayDate(row.invoice_date),
    invoiceDate: dateInput(row.invoice_date),
    createdAt: isoString(row.created_at),
    dueDate: row.due_date ? dateInput(row.due_date) : "",
    customerId: row.customer_id.toString(),
    customer: customer?.full_name ?? "Walk-in Customer",
    phone: customer?.phone ?? "",
    address: customer?.address ?? "",
    vehicle: row.vehicle_number ?? job?.vehicle_number ?? job?.vehicles?.registration_number ?? "",
    vehicleModel: job?.vehicles?.model ?? "",
    type,
    subtotal: money(row.subtotal),
    discount: money(row.discount),
    additionalCharges: money(row.additional_charges),
    total,
    paid,
    balance,
    status: row.invoice_status,
    statusLabel: invoiceStatusLabel6(row.invoice_status),
    method: paymentMethodLabel2(row.payment_method ?? row.payment_allocations?.[0]?.payments?.payment_method),
    notes: row.notes ?? "",
    repairJobId: row.repair_job_id ? row.repair_job_id.toString() : null,
    repairJobCode: job?.job_code ?? "",
    repairJobStatus: job?.job_status ?? "",
    repairJobStatusLabel: job ? statusLabel2(job.job_status) : "",
    repairJobDescription: job?.description ?? job?.complaint ?? "",
    mechanic: job?.mechanic?.full_name || "Unassigned",
    saleId: row.sale_id ? row.sale_id.toString() : null,
    saleCode: row.sales?.sale_code ?? "",
    createdBy: row.users?.full_name ?? "",
    items: (row.invoice_items ?? []).map((item) => ({
      id: item.id.toString(),
      partId: item.part_id ? item.part_id.toString() : null,
      code: item.parts?.part_code ?? "",
      description: item.description,
      type: item.item_type,
      kind: itemKind(item.item_type),
      quantity: money(item.quantity),
      unitPrice: money(item.unit_price),
      subtotal: money(item.subtotal)
    })),
    payments: (row.payment_allocations ?? []).map((allocation) => {
      const payment = allocation.payments;
      return {
        id: payment?.id?.toString?.() ?? allocation.id.toString(),
        allocationId: allocation.id.toString(),
        code: payment?.payment_code ?? "",
        date: displayDate(payment?.payment_date ?? null),
        createdAt: isoString(payment?.payment_date ?? null),
        amount: money(allocation.allocated_amount),
        method: paymentMethodLabel2(payment?.payment_method),
        status: payment?.payment_status ?? "",
        reference: payment?.reference_number ?? "",
        notes: payment?.notes ?? "",
        receivedBy: payment?.users?.full_name ?? ""
      };
    })
  };
}
async function listInvoices() {
  const rows = await prisma.invoices.findMany({
    include: invoiceInclude,
    orderBy: [{ invoice_date: "desc" }, { id: "desc" }]
  });
  return rows.map(mapInvoice2);
}
async function getInvoiceById(id) {
  const row = await prisma.invoices.findUnique({ where: { id }, include: invoiceInclude });
  return row ? mapInvoice2(row) : null;
}
async function getInvoiceForView(id) {
  const meta = await prisma.invoices.findUnique({
    where: { id },
    select: { repair_job_id: true, invoice_status: true }
  });
  if (meta?.repair_job_id && meta.invoice_status !== "PAID" && meta.invoice_status !== "CANCELLED") {
    try {
      await prisma.$transaction(async (tx) => {
        await syncRepairJobInvoice(tx, meta.repair_job_id, null);
      });
    } catch (error) {
      console.error("Repair invoice re-sync error:", error);
    }
  }
  return getInvoiceById(id);
}
async function nextInvoiceCode2(tx) {
  const max = await tx.invoices.aggregate({ _max: { id: true } });
  let n = Number(max?._max?.id ?? 0) + 1;
  for (; ; ) {
    const code = `INV-${String(n).padStart(4, "0")}`;
    const existing = await tx.invoices.findUnique({ where: { invoice_code: code } });
    if (!existing) return code;
    n += 1;
  }
}
async function nextPaymentCode2(tx) {
  const max = await tx.payments.aggregate({ _max: { id: true } });
  let n = Number(max?._max?.id ?? 0) + 1;
  for (; ; ) {
    const code = `PAY-${String(n).padStart(4, "0")}`;
    const existing = await tx.payments.findUnique({ where: { payment_code: code } });
    if (!existing) return code;
    n += 1;
  }
}
async function ensureRepairInvoice(repairJobId, userId) {
  const invoiceId = await prisma.$transaction(async (tx) => {
    const job = await tx.repair_jobs.findUnique({
      where: { id: repairJobId },
      select: {
        id: true,
        job_status: true,
        repair_job_labour: { select: { id: true } },
        repair_job_parts: { where: { stock_status: { not: "RETURNED" } }, select: { id: true } }
      }
    });
    if (!job) throw new Error("Repair job not found.");
    if (job.job_status === "CANCELLED") {
      throw new Error("Cancelled repair jobs cannot be invoiced.");
    }
    if (!job.repair_job_labour.length && !job.repair_job_parts.length) {
      throw new Error("Add labour or at least one part before creating an invoice.");
    }
    const synced = await syncRepairJobInvoice(tx, repairJobId, userId ?? null);
    if (!synced) {
      throw new Error("This repair job has no customer and cannot be invoiced.");
    }
    if (synced.locked) {
      throw new Error("This repair invoice is finalized and cannot be re-synced.");
    }
    return synced.invoice.id;
  });
  const invoice = await getInvoiceById(invoiceId);
  if (!invoice) throw new Error("Invoice could not be loaded after creation.");
  return invoice;
}
function isManagerOrAdmin3(roles) {
  return Array.isArray(roles) && roles.some((role) => ["Administrator", "Manager"].includes(role));
}
async function updateInvoice(id, input, userId, actorRoles) {
  const existing = await prisma.invoices.findUnique({ where: { id } });
  if (!existing) throw new Error("Invoice not found.");
  if (existing.repair_job_id) {
    await updateRepairJobInvoice(
      existing.repair_job_id,
      {
        discount: input.discount,
        additionalCharges: input.additionalCharges,
        notes: input.notes
      },
      userId ?? null,
      actorRoles
    );
  } else {
    await prisma.$transaction(async (tx) => {
      const invoice2 = await tx.invoices.findUnique({ where: { id } });
      if (!invoice2) throw new Error("Invoice not found.");
      if (invoice2.invoice_status === "CANCELLED") {
        throw new Error("Cancelled invoices cannot be amended.");
      }
      if (invoice2.invoice_status === "PAID" && !isManagerOrAdmin3(actorRoles)) {
        throw new Error("This invoice is finalized. Only an Administrator/Manager can amend it.");
      }
      const items = await tx.invoice_items.findMany({ where: { invoice_id: id } });
      const subtotal = round27(items.reduce((sum2, item) => sum2 + money(item.subtotal), 0));
      const discount = input.discount !== void 0 ? round27(Math.max(0, Number(input.discount) || 0)) : round27(money(invoice2.discount));
      const additional = input.additionalCharges !== void 0 ? round27(Math.max(0, Number(input.additionalCharges) || 0)) : round27(money(invoice2.additional_charges));
      const total = round27(Math.max(0, subtotal - discount + additional));
      const paid = round27(money(invoice2.paid_amount));
      const balance = round27(Math.max(0, total - paid));
      const status = computeInvoiceStatus(total, paid, invoice2.invoice_status);
      await tx.invoices.update({
        where: { id },
        data: {
          subtotal,
          discount,
          additional_charges: additional,
          total_amount: total,
          paid_amount: paid,
          balance_amount: balance,
          invoice_status: status,
          ...input.notes !== void 0 ? { notes: input.notes?.trim() || null } : {},
          ...input.dueDate !== void 0 ? { due_date: input.dueDate ? new Date(input.dueDate) : null } : {},
          ...input.paymentMethod !== void 0 && input.paymentMethod !== null ? { payment_method: paymentMethodCode2(input.paymentMethod) } : {}
        }
      });
    });
  }
  const invoice = await getInvoiceById(id);
  if (!invoice) throw new Error("Invoice could not be reloaded.");
  return invoice;
}
async function recordInvoicePayment(id, input, userId) {
  await prisma.$transaction(async (tx) => {
    const invoice2 = await tx.invoices.findUnique({ where: { id } });
    if (!invoice2) throw new Error("Invoice not found.");
    if (invoice2.invoice_status === "CANCELLED") {
      throw new Error("Cancelled invoices cannot receive payments.");
    }
    const total = round27(money(invoice2.total_amount));
    const paid = round27(money(invoice2.paid_amount));
    const balance = round27(Math.max(0, total - paid));
    if (balance <= 0) throw new Error("This invoice is already fully paid.");
    const amount = round27(Number(input.amount ?? 0));
    if (!Number.isFinite(amount) || amount <= 0) {
      throw new Error("Payment amount must be greater than zero.");
    }
    if (amount > balance) {
      throw new Error(`Payment exceeds the outstanding balance (${balance.toFixed(2)}).`);
    }
    const method = paymentMethodCode2(input.method ?? invoice2.payment_method);
    const paymentDate = input.date ? new Date(input.date) : /* @__PURE__ */ new Date();
    if (Number.isNaN(paymentDate.getTime())) throw new Error("Payment date is invalid.");
    const code = await nextPaymentCode2(tx);
    const payment = await tx.payments.create({
      data: {
        payment_code: code,
        customer_id: invoice2.customer_id,
        payment_date: paymentDate,
        amount,
        payment_method: method,
        payment_status: "COMPLETED",
        reference_number: String(input.reference ?? "").trim() || null,
        notes: String(input.notes ?? "").trim() || null,
        received_by: userId ?? null
      }
    });
    await tx.payment_allocations.create({
      data: {
        payment_id: payment.id,
        invoice_id: id,
        allocated_amount: amount
      }
    });
    const newPaid = round27(paid + amount);
    const newBalance = round27(Math.max(0, total - newPaid));
    const status = computeInvoiceStatus(total, newPaid, invoice2.invoice_status);
    await tx.invoices.update({
      where: { id },
      data: {
        paid_amount: newPaid,
        balance_amount: newBalance,
        invoice_status: status,
        payment_method: method
      }
    });
  });
  const invoice = await getInvoiceById(id);
  if (!invoice) throw new Error("Invoice could not be reloaded.");
  return invoice;
}
async function listBillableRepairJobs() {
  const jobs = await listRepairJobs();
  return jobs.filter((job) => job.statusCode !== "CANCELLED");
}
async function listSaleParts() {
  const rows = await prisma.parts.findMany({
    where: { is_active: true },
    include: { part_stock: true },
    orderBy: { part_name: "asc" }
  });
  return rows.map((part) => {
    const stocks = part.part_stock ?? [];
    return {
      id: part.id.toString(),
      code: part.part_code,
      name: part.part_name,
      category: part.category ?? "",
      brand: part.brand ?? "",
      sellingPrice: money(part.selling_price),
      newQty: Number(stocks.find((stock) => stock.condition_type === "BRAND_NEW")?.quantity ?? 0),
      reconQty: Number(stocks.find((stock) => stock.condition_type === "RECONDITIONED")?.quantity ?? 0)
    };
  });
}
async function createInvoiceForSale(tx, sale, items, userId) {
  if (!sale.customer_id) return null;
  const invoiceCode = await nextInvoiceCode2(tx);
  const total = round27(sale.total_amount);
  const paid = round27(Math.min(total, Math.max(0, Number(sale.paid_amount ?? 0))));
  const balance = round27(Math.max(0, total - paid));
  const status = total <= 0 || paid + 1e-4 >= total ? "PAID" : paid > 0 ? "PARTIAL" : "UNPAID";
  const method = paymentMethodCode2(sale.payment_method ?? "CASH");
  const invoice = await tx.invoices.create({
    data: {
      invoice_code: invoiceCode,
      customer_id: sale.customer_id,
      sale_id: sale.id,
      repair_job_id: null,
      invoice_type: "Direct Sale",
      vehicle_number: null,
      invoice_date: sale.sale_date,
      due_date: null,
      payment_method: method,
      subtotal: round27(sale.subtotal),
      discount: round27(sale.discount),
      additional_charges: 0,
      total_amount: total,
      paid_amount: paid,
      balance_amount: balance,
      invoice_status: status,
      notes: sale.notes ?? null,
      created_by: userId ?? null
    }
  });
  for (const item of items) {
    const conditionLabel2 = item.condition === "RECONDITIONED" ? "Reconditioned" : "Brand New";
    await tx.invoice_items.create({
      data: {
        invoice_id: invoice.id,
        part_id: item.partId,
        description: `${item.name} (${item.code}) [${conditionLabel2}]`,
        item_type: "PART",
        quantity: item.quantity,
        unit_price: item.unitPrice,
        subtotal: item.subtotal
      }
    });
  }
  if (paid > 0) {
    const paymentCode = await nextPaymentCode2(tx);
    const reference = sale.sale_code?.trim() || invoiceCode;
    const payment = await tx.payments.create({
      data: {
        payment_code: paymentCode,
        customer_id: sale.customer_id,
        payment_date: sale.sale_date,
        amount: paid,
        payment_method: method,
        payment_status: "COMPLETED",
        reference_number: reference,
        notes: `Direct sale payment for ${reference}`,
        received_by: userId ?? null
      }
    });
    await tx.payment_allocations.create({
      data: {
        payment_id: payment.id,
        invoice_id: invoice.id,
        allocated_amount: paid
      }
    });
  }
  return invoice.id;
}

// backend/src/services/sales.service.ts
function round28(value) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}
var saleSelect = {
  id: true,
  sale_code: true,
  customer_id: true,
  sale_date: true,
  subtotal: true,
  discount: true,
  total_amount: true,
  paid_amount: true,
  balance_amount: true,
  sale_status: true,
  notes: true,
  sale_items: {
    select: {
      id: true,
      part_id: true,
      condition_type: true,
      quantity: true,
      unit_price: true,
      subtotal: true,
      parts: {
        select: {
          part_code: true,
          part_name: true,
          part_stock: { select: { condition_type: true, quantity: true } }
        }
      }
    }
  }
};
function mapSale(row, customerMap) {
  const customer = customerMap?.get(row.customer_id?.toString()) ?? row.customers;
  return {
    numericId: row.id.toString(),
    id: row.sale_code,
    code: row.sale_code,
    customerId: row.customer_id ? row.customer_id.toString() : null,
    customer: customer?.full_name ?? "Walk-in Customer",
    phone: customer?.phone ?? "",
    date: row.sale_date?.toISOString().slice(0, 10) ?? "",
    subtotal: Number(row.subtotal ?? 0),
    discount: Number(row.discount ?? 0),
    total: Number(row.total_amount ?? 0),
    paid: Number(row.paid_amount ?? 0),
    balance: Number(row.balance_amount ?? 0),
    status: row.sale_status,
    notes: row.notes ?? "",
    items: (row.sale_items ?? []).map((it) => ({
      id: it.id.toString(),
      partId: it.part_id.toString(),
      code: it.parts?.part_code ?? "",
      name: it.parts?.part_name ?? "",
      condition: it.condition_type,
      quantity: Number(it.quantity ?? 0),
      unitPrice: Number(it.unit_price ?? 0),
      subtotal: Number(it.subtotal ?? 0),
      available: (it.parts?.part_stock ?? []).find((s) => s.condition_type === it.condition_type)?.quantity ?? 0
    }))
  };
}
function normalizeItems2(items) {
  if (!Array.isArray(items) || items.length === 0) throw new Error("At least one sale item is required.");
  return items.map((it) => {
    const partId = BigInt(String(it.partId ?? ""));
    const condition = toCondition(it.condition);
    const quantity = toPositiveInt(it.quantity, "Quantity");
    const unitPrice = toMoney(it.unitPrice ?? 0, "Unit price");
    return { partId, condition, quantity, unitPrice, subtotal: Math.round(quantity * unitPrice * 100) / 100 };
  });
}
async function customerMapForSales(rows) {
  const ids = Array.from(new Set(rows.map((r) => r.customer_id?.toString()).filter((id) => Boolean(id))));
  if (ids.length === 0) return /* @__PURE__ */ new Map();
  const customers = await prisma.customers.findMany({
    where: { id: { in: ids.map((id) => BigInt(id)) } },
    select: { id: true, full_name: true, phone: true }
  });
  return new Map(customers.map((c) => [c.id.toString(), c]));
}
async function listSales() {
  const rows = await prisma.sales.findMany({ select: saleSelect, orderBy: [{ sale_date: "desc" }, { id: "desc" }], take: 300 });
  const customers = await customerMapForSales(rows);
  return rows.map((r) => mapSale(r, customers));
}
async function getSaleById(id) {
  const row = await prisma.sales.findUnique({ where: { id }, select: saleSelect });
  if (!row) return null;
  const customers = await customerMapForSales([row]);
  return mapSale(row, customers);
}
async function createSale(input, userId) {
  const items = normalizeItems2(input.items ?? []);
  const discount = toMoney(input.discount ?? 0, "Discount");
  const paidAmount = toMoney(input.paidAmount ?? 0, "Paid amount");
  const subtotal = Math.round(items.reduce((s, i) => s + i.subtotal, 0) * 100) / 100;
  const total = Math.max(0, Math.round((subtotal - discount) * 100) / 100);
  const paid = Math.min(total, Math.max(0, paidAmount));
  const balance = Math.round((total - paid) * 100) / 100;
  const status = "COMPLETED";
  return prisma.$transaction(async (tx) => {
    let customerId = null;
    if (input.customerId) customerId = BigInt(String(input.customerId));
    else if (String(input.customerName ?? "").trim()) {
      const phone = String(input.phone ?? "").trim();
      const name = String(input.customerName).trim();
      const existing = phone ? await tx.customers.findFirst({ where: { phone } }) : null;
      if (existing) customerId = existing.id;
      else {
        const max = await tx.customers.aggregate({ _max: { id: true } });
        let n = Number(max?._max?.id ?? 0) + 1;
        let code2 = `CUS-${String(n).padStart(4, "0")}`;
        while (await tx.customers.findUnique({ where: { customer_code: code2 } })) {
          n++;
          code2 = `CUS-${String(n).padStart(4, "0")}`;
        }
        const c = await tx.customers.create({ data: { customer_code: code2, full_name: name, phone: phone || "N/A", is_active: true } });
        customerId = c.id;
      }
    }
    const partDetails = /* @__PURE__ */ new Map();
    for (const it of items) {
      const part = await tx.parts.findUnique({ where: { id: it.partId }, select: { id: true, is_active: true, part_name: true, part_code: true } });
      if (!part) throw new Error("One or more selected parts were not found.");
      if (!part.is_active) throw new Error(`${part.part_name} is inactive and cannot be sold.`);
      partDetails.set(it.partId.toString(), { name: part.part_name, code: part.part_code });
      const row2 = await tx.part_stock.findUnique({ where: { part_id_condition_type: { part_id: it.partId, condition_type: it.condition } } });
      const available = Number(row2?.quantity ?? 0);
      if (it.quantity > available) {
        throw new Error(`Insufficient ${it.condition === "BRAND_NEW" ? "brand new" : "reconditioned"} stock for ${part.part_name} (${part.part_code}). Available: ${available}.`);
      }
    }
    const code = await nextCode2(tx, "sales", "sale_code", "SAL");
    const sale = await tx.sales.create({
      data: {
        sale_code: code,
        customer_id: customerId,
        sale_date: input.date ? new Date(input.date) : /* @__PURE__ */ new Date(),
        subtotal,
        discount,
        total_amount: total,
        paid_amount: paid,
        balance_amount: balance,
        sale_status: status,
        notes: String(input.notes ?? "").trim() || null,
        created_by: userId ?? null
      }
    });
    await tx.sale_items.createMany({
      data: items.map((it) => ({
        sale_id: sale.id,
        part_id: it.partId,
        condition_type: it.condition,
        quantity: it.quantity,
        unit_price: it.unitPrice,
        subtotal: it.subtotal
      }))
    });
    if (status === "COMPLETED") {
      for (const it of items) {
        await applyStockDelta({
          tx,
          partId: it.partId,
          condition: it.condition,
          delta: -it.quantity,
          movementType: "SALE",
          referenceType: "SALE",
          referenceId: sale.id,
          reason: `Quick/direct sale ${code}`,
          userId: userId ?? null
        });
      }
    }
    await createInvoiceForSale(
      tx,
      {
        id: sale.id,
        sale_code: sale.sale_code,
        customer_id: customerId,
        sale_date: sale.sale_date,
        subtotal,
        discount,
        total_amount: total,
        paid_amount: paid,
        payment_method: String(input.paymentMethod ?? input.payment_method ?? "").trim() || null,
        notes: sale.notes
      },
      items.map((it) => ({
        partId: it.partId,
        condition: it.condition,
        quantity: it.quantity,
        unitPrice: it.unitPrice,
        subtotal: it.subtotal,
        name: partDetails.get(it.partId.toString())?.name ?? "Part",
        code: partDetails.get(it.partId.toString())?.code ?? ""
      })),
      userId ?? null
    );
    const row = await tx.sales.findUnique({ where: { id: sale.id }, select: saleSelect });
    return mapSale(row);
  });
}
async function recordSalePayment(id, input, userId) {
  const amount = toMoney(input.amount, "Payment amount");
  if (amount <= 0) throw new Error("Payment amount must be greater than zero.");
  return prisma.$transaction(async (tx) => {
    const sale = await tx.sales.findUnique({ where: { id }, include: { invoices: true } });
    if (!sale) throw new Error("Sale not found.");
    if (sale.sale_status === "CANCELLED") {
      throw new Error("Cancelled sales cannot receive payments.");
    }
    const invoice = sale.invoices[0] ?? null;
    const total = round28(Number(invoice ? invoice.total_amount : sale.total_amount));
    const alreadyPaid = round28(Number(invoice ? invoice.paid_amount : sale.paid_amount));
    const balance = round28(Math.max(0, total - alreadyPaid));
    if (balance <= 0) throw new Error("This sale is already fully paid.");
    if (amount > balance) {
      throw new Error(`Payment exceeds the outstanding balance (${balance}).`);
    }
    const method = paymentMethodCode2(input.method ?? invoice?.payment_method ?? "CASH");
    const paymentDate = input.date ? new Date(input.date) : /* @__PURE__ */ new Date();
    if (Number.isNaN(paymentDate.getTime())) throw new Error("Payment date is invalid.");
    const newPaid = round28(alreadyPaid + amount);
    const newBalance = round28(Math.max(0, total - newPaid));
    if (invoice) {
      const status = computeInvoiceStatus(total, newPaid, invoice.invoice_status);
      await tx.invoices.update({
        where: { id: invoice.id },
        data: {
          paid_amount: newPaid,
          balance_amount: newBalance,
          invoice_status: status,
          payment_method: method
        }
      });
    }
    if (sale.customer_id) {
      const code = await nextPaymentCode2(tx);
      const payment = await tx.payments.create({
        data: {
          payment_code: code,
          customer_id: sale.customer_id,
          payment_date: paymentDate,
          amount,
          payment_method: method,
          payment_status: "COMPLETED",
          reference_number: String(input.reference ?? "").trim() || invoice?.invoice_code || sale.sale_code,
          notes: String(input.notes ?? "").trim() || `Payment for sale ${sale.sale_code}`,
          received_by: userId ?? null
        }
      });
      if (invoice) {
        await tx.payment_allocations.create({
          data: {
            payment_id: payment.id,
            invoice_id: invoice.id,
            allocated_amount: amount
          }
        });
      }
    }
    await tx.sales.update({
      where: { id },
      data: {
        paid_amount: newPaid,
        balance_amount: newBalance
      }
    });
    const row = await tx.sales.findUnique({ where: { id }, select: saleSelect });
    return mapSale(row);
  });
}
async function cancelSale(id, userId) {
  return prisma.$transaction(async (tx) => {
    const sale = await tx.sales.findUnique({ where: { id }, include: { sale_items: true } });
    if (!sale) throw new Error("Sale not found.");
    if (sale.sale_status === "CANCELLED") {
      const row2 = await tx.sales.findUnique({ where: { id }, select: saleSelect });
      return mapSale(row2);
    }
    const wasDeducted = await tx.stock_movements.findFirst({ where: { reference_type: "SALE", reference_id: id, movement_type: "SALE" }, select: { id: true } });
    const alreadyReturned = await tx.stock_movements.findFirst({ where: { reference_type: "SALE_RETURN", reference_id: id, movement_type: "SALE_RETURN" }, select: { id: true } });
    if (wasDeducted && !alreadyReturned) {
      for (const it of sale.sale_items) {
        await applyStockDelta({
          tx,
          partId: it.part_id,
          condition: it.condition_type,
          delta: Number(it.quantity),
          movementType: "SALE_RETURN",
          referenceType: "SALE_RETURN",
          referenceId: id,
          reason: `Sale cancelled/returned ${sale.sale_code}`,
          userId: userId ?? null
        });
      }
    }
    await tx.invoices.updateMany({
      where: { sale_id: id, invoice_status: { not: "CANCELLED" } },
      data: { invoice_status: "CANCELLED", balance_amount: 0 }
    });
    await tx.sales.update({
      where: { id },
      data: { sale_status: "CANCELLED", balance_amount: 0 }
    });
    const row = await tx.sales.findUnique({ where: { id }, select: saleSelect });
    return mapSale(row);
  });
}

// backend/src/controllers/sales.controller.ts
var listSalesHandler = async (_req, res) => {
  try {
    const data = await listSales();
    res.status(200).json({ success: true, data, count: data.length });
  } catch (error) {
    console.error("List sales error:", error);
    res.status(500).json({ success: false, message: "Unable to load sales." });
  }
};
var getSaleHandler = async (req, res) => {
  try {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(400).json({ success: false, message: "Invalid sale id." });
      return;
    }
    const data = await getSaleById(id);
    if (!data) {
      res.status(404).json({ success: false, message: "Sale not found." });
      return;
    }
    res.status(200).json({ success: true, data });
  } catch (error) {
    console.error("Get sale error:", error);
    res.status(500).json({ success: false, message: "Unable to load sale." });
  }
};
var createSaleHandler = async (req, res) => {
  try {
    const authUser = res.locals.authUser;
    const userId = authUser ? BigInt(authUser.id) : void 0;
    const data = await createSale(req.body ?? {}, userId);
    await writeAudit(req, res, "CREATE_SALE", "sales", BigInt(data.numericId), `Created sale ${data.id} (${data.status})`);
    res.status(201).json({ success: true, message: "Sale completed and inventory updated.", data });
  } catch (error) {
    sendError(res, error, "Unable to complete sale.");
  }
};
var recordSalePaymentHandler = async (req, res) => {
  try {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(400).json({ success: false, message: "Invalid sale id." });
      return;
    }
    const authUser = res.locals.authUser;
    const userId = authUser ? BigInt(authUser.id) : void 0;
    const data = await recordSalePayment(id, req.body ?? {}, userId);
    await writeAudit(req, res, "SALE_PAYMENT", "sales", id, `Recorded customer payment for ${data.id}`);
    res.status(201).json({ success: true, message: "Sale payment recorded successfully.", data });
  } catch (error) {
    sendError(res, error, "Unable to record sale payment.");
  }
};
var cancelSaleHandler = async (req, res) => {
  try {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(400).json({ success: false, message: "Invalid sale id." });
      return;
    }
    const authUser = res.locals.authUser;
    const userId = authUser ? BigInt(authUser.id) : void 0;
    const data = await cancelSale(id, userId);
    await writeAudit(req, res, "CANCEL_SALE", "sales", id, `Cancelled/returned sale ${data.id}`);
    res.status(200).json({ success: true, message: "Sale cancelled and stock restored.", data });
  } catch (error) {
    sendError(res, error, "Unable to cancel sale.");
  }
};
var listInvoicesHandler = async (_req, res) => {
  try {
    const data = await listInvoices();
    res.status(200).json({ success: true, data, count: data.length });
  } catch (error) {
    console.error("List invoices error:", error);
    res.status(500).json({ success: false, message: "Unable to load invoices." });
  }
};
var getInvoiceHandler = async (req, res) => {
  try {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(400).json({ success: false, message: "Invalid invoice id." });
      return;
    }
    const data = await getInvoiceForView(id);
    if (!data) {
      res.status(404).json({ success: false, message: "Invoice not found." });
      return;
    }
    res.status(200).json({ success: true, data });
  } catch (error) {
    console.error("Get invoice error:", error);
    res.status(500).json({ success: false, message: "Unable to load invoice." });
  }
};
var listBillableRepairJobsHandler = async (_req, res) => {
  try {
    const data = await listBillableRepairJobs();
    res.status(200).json({ success: true, data, count: data.length });
  } catch (error) {
    console.error("List billable repair jobs error:", error);
    res.status(500).json({ success: false, message: "Unable to load repair jobs for billing." });
  }
};
var ensureRepairInvoiceHandler = async (req, res) => {
  try {
    const jobId = parseId(req.params.jobId);
    if (!jobId) {
      res.status(400).json({ success: false, message: "Invalid repair job id." });
      return;
    }
    const authUser = res.locals.authUser;
    const userId = authUser ? BigInt(authUser.id) : void 0;
    const data = await ensureRepairInvoice(jobId, userId);
    await writeAudit(req, res, "CREATE_REPAIR_INVOICE", "invoices", BigInt(data.numericId), `Created/synced repair invoice ${data.id} for ${data.repairJobCode || `job ${jobId}`}`);
    res.status(201).json({ success: true, message: "Repair invoice is ready.", data, invoice: data });
  } catch (error) {
    sendError(res, error, "Unable to create the repair invoice.");
  }
};
var updateInvoiceHandler = async (req, res) => {
  try {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(400).json({ success: false, message: "Invalid invoice id." });
      return;
    }
    const body = req.body ?? {};
    const authUser = res.locals.authUser;
    const userId = authUser ? BigInt(authUser.id) : void 0;
    const roles = Array.isArray(authUser?.roles) ? authUser.roles : [];
    const input = {};
    if (body.discount !== void 0) input.discount = Number(body.discount);
    if (body.additionalCharges !== void 0) input.additionalCharges = Number(body.additionalCharges);
    if (body.notes === null) input.notes = null;
    else if (typeof body.notes === "string") input.notes = body.notes;
    if (body.dueDate === null) input.dueDate = null;
    else if (typeof body.dueDate === "string") input.dueDate = body.dueDate;
    if (body.paymentMethod === null) input.paymentMethod = null;
    else if (typeof body.paymentMethod === "string") input.paymentMethod = body.paymentMethod;
    const data = await updateInvoice(id, input, userId, roles);
    await writeAudit(req, res, "UPDATE_INVOICE", "invoices", id, `Updated invoice ${data.id} (${data.statusLabel})`);
    res.status(200).json({ success: true, message: "Invoice updated.", data });
  } catch (error) {
    sendError(res, error, "Unable to update invoice.");
  }
};
var recordInvoicePaymentHandler = async (req, res) => {
  try {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(400).json({ success: false, message: "Invalid invoice id." });
      return;
    }
    const authUser = res.locals.authUser;
    const userId = authUser ? BigInt(authUser.id) : void 0;
    const data = await recordInvoicePayment(id, req.body ?? {}, userId);
    await writeAudit(req, res, "INVOICE_PAYMENT", "invoices", id, `Recorded payment for invoice ${data.id}`);
    res.status(201).json({ success: true, message: "Payment recorded.", data });
  } catch (error) {
    sendError(res, error, "Unable to record invoice payment.");
  }
};
var listSalePartsHandler = async (_req, res) => {
  try {
    const data = await listSaleParts();
    res.status(200).json({ success: true, data, count: data.length });
  } catch (error) {
    console.error("List sale parts error:", error);
    res.status(500).json({ success: false, message: "Unable to load parts." });
  }
};

// backend/src/routes/sales.routes.ts
var router12 = Router12();
router12.use(requireAuth, requirePermission(SALES_PERMISSION));
router12.get("/invoices", listInvoicesHandler);
router12.get("/invoices/:id", getInvoiceHandler);
router12.post("/invoices/repair-jobs/:jobId", ensureRepairInvoiceHandler);
router12.patch("/invoices/:id", updateInvoiceHandler);
router12.post("/invoices/:id/payments", recordInvoicePaymentHandler);
router12.get("/repair-jobs", listBillableRepairJobsHandler);
router12.get("/parts", listSalePartsHandler);
router12.get("/", listSalesHandler);
router12.get("/:id", getSaleHandler);
router12.post("/", createSaleHandler);
router12.post("/:id/cancel", cancelSaleHandler);
router12.post("/:id/payments", recordSalePaymentHandler);
var sales_routes_default = router12;

// backend/src/routes/user.routes.ts
import { Router as Router13 } from "express";

// backend/src/controllers/user.controller.ts
import { hash as hash2 } from "bcryptjs";
var UserValidationError = class extends Error {
  status;
  constructor(message, status = 400) {
    super(message);
    this.name = "UserValidationError";
    this.status = status;
  }
};
function isUniqueConstraintError(error) {
  return typeof error === "object" && error !== null && "code" in error && error.code === "P2002";
}
async function generateUserCode(tx) {
  const rows = await tx.users.findMany({
    where: { user_code: { startsWith: "USR-" } },
    select: { user_code: true }
  });
  let highest = 0;
  for (const row of rows) {
    const suffix = Number(row.user_code.slice("USR-".length));
    if (Number.isInteger(suffix) && suffix > highest) {
      highest = suffix;
    }
  }
  let next = highest + 1;
  while (true) {
    const candidate = `USR-${String(next).padStart(4, "0")}`;
    const existing = await tx.users.findUnique({
      where: { user_code: candidate },
      select: { id: true }
    });
    if (!existing) {
      return candidate;
    }
    next += 1;
  }
}
var getUsers = async (req, res) => {
  try {
    const search = typeof req.query.search === "string" ? req.query.search.trim() : "";
    const role = typeof req.query.role === "string" ? req.query.role.trim() : "All Roles";
    const status = typeof req.query.status === "string" ? req.query.status.trim() : "All Statuses";
    const where = {};
    if (search) {
      where.OR = [
        { full_name: { contains: search } },
        { email: { contains: search } },
        { phone: { contains: search } },
        { username: { contains: search } },
        { user_code: { contains: search } }
      ];
    }
    if (status !== "All Statuses") {
      where.is_active = status === "Active";
    }
    if (role !== "All Roles") {
      where.user_roles = {
        some: {
          roles: {
            role_name: role
          }
        }
      };
    }
    const users = await prisma.users.findMany({
      where,
      include: {
        user_roles: {
          include: {
            roles: true
          }
        },
        permission_overrides: {
          include: {
            permissions: true
          }
        }
      },
      orderBy: { created_at: "desc" }
    });
    const formatted = users.map((u) => {
      const primaryRole = u.user_roles[0]?.roles?.role_name || "Cashier";
      const initials = u.full_name.split(/\s+/).slice(0, 2).map((part) => part[0] || "").join("").toUpperCase();
      return {
        id: u.id.toString(),
        userCode: u.user_code,
        name: u.full_name,
        initials: initials || "U",
        email: u.email || "",
        phone: u.phone || "",
        username: u.username,
        role: primaryRole,
        roles: u.user_roles.map((ur) => ur.roles.role_name),
        status: u.is_active ? "Active" : "Inactive",
        lastLogin: displayDateTime(u.last_login_at) || "Never",
        joined: displayDate(u.created_at),
        color: "#2563eb"
      };
    });
    res.status(200).json({ success: true, users: formatted });
  } catch (error) {
    console.error("Get users error:", error);
    res.status(500).json({ success: false, message: "Failed to fetch users." });
  }
};
var getUserById = async (req, res) => {
  try {
    const id = BigInt(String(req.params.id));
    const u = await prisma.users.findUnique({
      where: { id },
      include: {
        user_roles: {
          include: {
            roles: true
          }
        },
        permission_overrides: {
          include: {
            permissions: true
          }
        }
      }
    });
    if (!u) {
      res.status(404).json({ success: false, message: "User not found." });
      return;
    }
    const primaryRole = u.user_roles[0]?.roles?.role_name || "Cashier";
    const initials = u.full_name.split(/\s+/).slice(0, 2).map((part) => part[0] || "").join("").toUpperCase();
    res.status(200).json({
      success: true,
      user: {
        id: u.id.toString(),
        userCode: u.user_code,
        name: u.full_name,
        initials: initials || "U",
        email: u.email || "",
        phone: u.phone || "",
        username: u.username,
        role: primaryRole,
        roles: u.user_roles.map((ur) => ur.roles.role_name),
        status: u.is_active ? "Active" : "Inactive",
        lastLogin: displayDateTime(u.last_login_at) || "Never",
        joined: displayDate(u.created_at),
        color: "#2563eb"
      }
    });
  } catch (error) {
    console.error("Get user by ID error:", error);
    res.status(500).json({ success: false, message: "Failed to fetch user." });
  }
};
var getPermissions = async (_req, res) => {
  try {
    const permissions = await prisma.permissions.findMany({
      orderBy: { id: "asc" }
    });
    const formatted = permissions.map((p) => ({
      id: p.id.toString(),
      key: p.permission_key,
      name: p.permission_name,
      module: p.module_name,
      description: p.description
    }));
    res.status(200).json({ success: true, permissions: formatted });
  } catch (error) {
    console.error("Get permissions error:", error);
    res.status(500).json({ success: false, message: "Failed to fetch permissions." });
  }
};
var getUserPermissions = async (req, res) => {
  try {
    const userId = BigInt(String(req.params.id));
    const user = await prisma.users.findUnique({
      where: { id: userId },
      include: {
        user_roles: {
          include: {
            roles: {
              include: {
                role_permissions: {
                  include: {
                    permissions: true
                  }
                }
              }
            }
          }
        },
        permission_overrides: {
          include: {
            permissions: true
          }
        }
      }
    });
    if (!user) {
      res.status(404).json({ success: false, message: "User not found." });
      return;
    }
    const rolePermissionKeys = /* @__PURE__ */ new Set();
    for (const ur of user.user_roles) {
      for (const rp of ur.roles.role_permissions) {
        rolePermissionKeys.add(rp.permissions.permission_key);
      }
    }
    const overrides = user.permission_overrides.map((po) => ({
      permissionKey: po.permissions.permission_key,
      effect: po.effect
    }));
    res.status(200).json({
      success: true,
      rolePermissions: Array.from(rolePermissionKeys),
      overrides
    });
  } catch (error) {
    console.error("Get user permissions error:", error);
    res.status(500).json({ success: false, message: "Failed to fetch user permissions." });
  }
};
var updateUserPermissions = async (req, res) => {
  try {
    const userId = BigInt(String(req.params.id));
    const { overrides } = req.body;
    const adminUserId = res.locals.authUser ? BigInt(res.locals.authUser.id) : null;
    if (!Array.isArray(overrides)) {
      res.status(400).json({ success: false, message: "Invalid overrides format." });
      return;
    }
    if (overrides.some(
      (override) => !override || typeof override.permissionKey !== "string" || !override.permissionKey.trim() || override.effect !== "ALLOW" && override.effect !== "DENY"
    )) {
      res.status(400).json({
        success: false,
        message: "Each override must include a permission key and an ALLOW or DENY effect."
      });
      return;
    }
    const user = await prisma.users.findUnique({
      where: { id: userId },
      select: { id: true }
    });
    if (!user) {
      res.status(404).json({ success: false, message: "User not found." });
      return;
    }
    const requestedOverrides = /* @__PURE__ */ new Map();
    for (const override of overrides) {
      const key = String(override.permissionKey).trim();
      requestedOverrides.set(key, override.effect);
    }
    await prisma.$transaction(async (tx) => {
      await tx.user_permission_overrides.deleteMany({
        where: { user_id: userId }
      });
      for (const [permissionKey, effect] of requestedOverrides) {
        const perm = await tx.permissions.findUnique({
          where: { permission_key: permissionKey }
        });
        if (!perm) {
          throw new UserValidationError(
            `Unknown permission "${permissionKey}".`
          );
        }
        await tx.user_permission_overrides.create({
          data: {
            user_id: userId,
            permission_id: perm.id,
            effect,
            changed_by: adminUserId
          }
        });
      }
    });
    res.status(200).json({ success: true, message: "User permissions updated successfully." });
  } catch (error) {
    if (error instanceof UserValidationError) {
      res.status(error.status).json({ success: false, message: error.message });
      return;
    }
    if (typeof error === "object" && error !== null && "code" in error && error.code === "P2025") {
      res.status(404).json({ success: false, message: "User not found." });
      return;
    }
    console.error("Update user permissions error:", error);
    res.status(500).json({ success: false, message: "Failed to update user permissions." });
  }
};
var createUser = async (req, res) => {
  try {
    const body = req.body ?? {};
    const fullName = typeof body.fullName === "string" ? body.fullName.trim() : "";
    const username = typeof body.username === "string" ? body.username.trim() : "";
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const phone = typeof body.phone === "string" ? body.phone.trim() : "";
    const password = typeof body.password === "string" ? body.password : "";
    const roleName = typeof body.role === "string" && body.role.trim() ? body.role.trim() : "Cashier";
    const status = typeof body.status === "string" ? body.status : "Active";
    if (!fullName || !username || !password) {
      throw new UserValidationError(
        "Full name, username and password are required."
      );
    }
    if (fullName.length < 2) {
      throw new UserValidationError("Full name must contain at least 2 characters.");
    }
    if (username.length < 3) {
      throw new UserValidationError(
        "Username must contain at least 3 characters."
      );
    }
    if (!/^[A-Za-z0-9._-]+$/.test(username)) {
      throw new UserValidationError(
        "Username may only contain letters, numbers, dots, underscores and hyphens."
      );
    }
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new UserValidationError("Please enter a valid email address.");
    }
    if (password.length < 8) {
      throw new UserValidationError(
        "Password must contain at least 8 characters."
      );
    }
    const existingUser = await prisma.users.findFirst({
      where: { OR: [{ username }, ...email ? [{ email }] : []] }
    });
    if (existingUser) {
      throw new UserValidationError(
        "That username or email is already registered.",
        409
      );
    }
    const passwordHash = await hash2(password, 10);
    const isActive = typeof body.isActive === "boolean" ? body.isActive : status !== "Inactive";
    const newUser = await prisma.$transaction(async (tx) => {
      const dbRole = await tx.roles.findUnique({
        where: { role_name: roleName }
      });
      if (!dbRole) {
        throw new UserValidationError(
          `The selected role "${roleName}" does not exist.`
        );
      }
      const userCode = await generateUserCode(tx);
      return tx.users.create({
        data: {
          user_code: userCode,
          username,
          email: email || null,
          phone: phone || null,
          full_name: fullName,
          password_hash: passwordHash,
          is_active: isActive,
          user_roles: {
            create: {
              role_id: dbRole.id
            }
          }
        },
        include: {
          user_roles: {
            include: {
              roles: true
            }
          }
        }
      });
    });
    res.status(201).json({
      success: true,
      message: "User created successfully.",
      user: {
        id: newUser.id.toString(),
        userCode: newUser.user_code,
        name: newUser.full_name,
        username: newUser.username,
        email: newUser.email,
        phone: newUser.phone,
        role: newUser.user_roles[0]?.roles.role_name ?? roleName,
        roles: newUser.user_roles.map((userRole) => userRole.roles.role_name),
        status: newUser.is_active ? "Active" : "Inactive"
      }
    });
  } catch (error) {
    if (error instanceof UserValidationError) {
      res.status(error.status).json({ success: false, message: error.message });
      return;
    }
    if (isUniqueConstraintError(error)) {
      res.status(409).json({
        success: false,
        message: "That username or email is already registered."
      });
      return;
    }
    console.error("Create user error:", error);
    res.status(500).json({ success: false, message: "Failed to create user." });
  }
};
var updateUser = async (req, res) => {
  try {
    const id = BigInt(String(req.params.id));
    const body = req.body ?? {};
    const fullName = typeof body.fullName === "string" ? body.fullName.trim() : "";
    const username = typeof body.username === "string" ? body.username.trim() : "";
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const phone = typeof body.phone === "string" ? body.phone.trim() : "";
    const role = typeof body.role === "string" ? body.role.trim() : "";
    const status = typeof body.status === "string" ? body.status : "Active";
    if (fullName.length < 2) {
      throw new UserValidationError("Full name must contain at least 2 characters.");
    }
    if (username.length < 3) {
      throw new UserValidationError(
        "Username must contain at least 3 characters."
      );
    }
    if (!/^[A-Za-z0-9._-]+$/.test(username)) {
      throw new UserValidationError(
        "Username may only contain letters, numbers, dots, underscores and hyphens."
      );
    }
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new UserValidationError("Please enter a valid email address.");
    }
    if (status !== "Active" && status !== "Inactive") {
      throw new UserValidationError("Invalid account status.");
    }
    const duplicate = await prisma.users.findFirst({
      where: {
        id: { not: id },
        OR: [{ username }, ...email ? [{ email }] : []]
      },
      select: { id: true }
    });
    if (duplicate) {
      throw new UserValidationError(
        "That username or email is already registered.",
        409
      );
    }
    const isActive = status !== "Inactive";
    await prisma.$transaction(async (tx) => {
      if (role) {
        const dbRole = await tx.roles.findUnique({
          where: { role_name: role }
        });
        if (!dbRole) {
          throw new UserValidationError(
            `The selected role "${role}" does not exist.`
          );
        }
        await tx.users.update({
          where: { id },
          data: {
            full_name: fullName,
            email: email || null,
            phone: phone || null,
            username,
            is_active: isActive
          }
        });
        await tx.user_roles.deleteMany({ where: { user_id: id } });
        await tx.user_roles.create({
          data: {
            user_id: id,
            role_id: dbRole.id
          }
        });
        return;
      }
      await tx.users.update({
        where: { id },
        data: {
          full_name: fullName,
          email: email || null,
          phone: phone || null,
          username,
          is_active: isActive
        }
      });
    });
    res.status(200).json({ success: true, message: "User updated successfully." });
  } catch (error) {
    if (error instanceof UserValidationError) {
      res.status(error.status).json({ success: false, message: error.message });
      return;
    }
    if (isUniqueConstraintError(error)) {
      res.status(409).json({
        success: false,
        message: "That username or email is already registered."
      });
      return;
    }
    if (typeof error === "object" && error !== null && "code" in error && error.code === "P2025") {
      res.status(404).json({ success: false, message: "User not found." });
      return;
    }
    console.error("Update user error:", error);
    res.status(500).json({ success: false, message: "Failed to update user." });
  }
};
var setUserStatus = async (req, res) => {
  try {
    const id = BigInt(String(req.params.id));
    const { status } = req.body;
    if (status !== "Active" && status !== "Inactive") {
      res.status(400).json({ success: false, message: "Invalid account status." });
      return;
    }
    const isActive = status === "Active";
    await prisma.users.update({
      where: { id },
      data: { is_active: isActive }
    });
    if (!isActive) {
      await prisma.sessions.deleteMany({ where: { user_id: id } });
    }
    res.status(200).json({ success: true, message: `User status updated to ${status}.` });
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === "P2025") {
      res.status(404).json({ success: false, message: "User not found." });
      return;
    }
    console.error("Set user status error:", error);
    res.status(500).json({ success: false, message: "Failed to update user status." });
  }
};
var resetUserPassword = async (req, res) => {
  try {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(400).json({ success: false, message: "Invalid user id." });
      return;
    }
    const { newPassword } = req.body;
    if (!newPassword || newPassword.length < 8) {
      res.status(400).json({ success: false, message: "Password must be at least 8 characters." });
      return;
    }
    const existing = await prisma.users.findUnique({ where: { id }, select: { id: true } });
    if (!existing) {
      res.status(404).json({ success: false, message: "User not found." });
      return;
    }
    const passwordHash = await hash2(newPassword, 10);
    await prisma.users.update({
      where: { id },
      data: { password_hash: passwordHash }
    });
    res.status(200).json({ success: true, message: "Password reset successfully." });
  } catch (error) {
    console.error("Reset password error:", error);
    res.status(500).json({ success: false, message: "Failed to reset password." });
  }
};
var getRoles = async (_req, res) => {
  try {
    const roles = await prisma.roles.findMany({
      include: {
        role_permissions: {
          include: {
            permissions: true
          }
        }
      }
    });
    const formatted = roles.map((r) => ({
      id: r.id.toString(),
      roleName: r.role_name,
      description: r.description,
      permissions: r.role_permissions.map((rp) => rp.permissions.permission_key)
    }));
    res.status(200).json({ success: true, roles: formatted });
  } catch (error) {
    console.error("Get roles error:", error);
    res.status(500).json({ success: false, message: "Failed to fetch roles." });
  }
};

// backend/src/routes/user.routes.ts
var router13 = Router13();
router13.use(requireAuth, requirePermission(USER_MANAGEMENT_PERMISSION));
router13.get("/", getUsers);
router13.get("/roles", getRoles);
router13.get("/permissions", getPermissions);
router13.get("/:id", getUserById);
router13.post("/", createUser);
router13.put("/:id", updateUser);
router13.patch("/:id/status", setUserStatus);
router13.post("/:id/reset-password", resetUserPassword);
router13.get("/:id/permissions", getUserPermissions);
router13.put("/:id/permissions", updateUserPermissions);
var user_routes_default = router13;

// backend/src/routes/settings.routes.ts
import { Router as Router14 } from "express";

// backend/src/controllers/settings.controller.ts
var getSettingsHandler = async (_req, res) => {
  try {
    const data = await getSettings();
    res.status(200).json({ success: true, data });
  } catch (error) {
    console.error("Get settings error:", error);
    res.status(500).json({ success: false, message: "Unable to load settings." });
  }
};
var getPublicBrandingHandler = async (_req, res) => {
  try {
    const data = await getSettings();
    res.status(200).json({
      success: true,
      data: {
        business: data.business,
        logo: data.logo ?? ""
      }
    });
  } catch (error) {
    console.error("Get public branding error:", error);
    res.status(500).json({ success: false, message: "Unable to load branding." });
  }
};
var updateSettingsHandler = async (req, res) => {
  try {
    const data = await updateSettings(req.body ?? {});
    res.status(200).json({ success: true, data, message: "Settings saved successfully." });
  } catch (error) {
    console.error("Update settings error:", error);
    res.status(500).json({ success: false, message: "Unable to save settings." });
  }
};

// backend/src/routes/settings.routes.ts
var router14 = Router14();
router14.get("/branding", getPublicBrandingHandler);
router14.use(requireAuth, requirePermission(SETTINGS_PERMISSION));
router14.get("/", getSettingsHandler);
router14.put("/", updateSettingsHandler);
var settings_routes_default = router14;

// backend/src/routes/supplier.routes.ts
import { Router as Router15 } from "express";

// backend/src/controllers/supplier.controller.ts
var listSuppliersHandler2 = async (_req, res) => {
  try {
    const data = await listSuppliers();
    res.status(200).json({ success: true, data, count: data.length });
  } catch (error) {
    console.error("List suppliers error:", error);
    res.status(500).json({ success: false, message: "Unable to load suppliers." });
  }
};
var getSupplierHandler = async (req, res) => {
  try {
    const data = await getSupplierById(req.params.id);
    if (!data) {
      res.status(404).json({ success: false, message: "Supplier not found." });
      return;
    }
    res.status(200).json({ success: true, data });
  } catch (error) {
    console.error("Get supplier error:", error);
    res.status(500).json({ success: false, message: "Unable to load supplier." });
  }
};
var createSupplierHandler2 = async (req, res) => {
  try {
    const data = await createSupplier(req.body ?? {});
    await writeAudit(
      req,
      res,
      "CREATE_SUPPLIER",
      "suppliers",
      BigInt(data.id),
      `Created supplier ${data.code} (${data.company})`
    );
    res.status(201).json({ success: true, message: "Supplier created successfully.", data });
  } catch (error) {
    sendError(res, error, "Unable to create the supplier.");
  }
};
var updateSupplierHandler = async (req, res) => {
  try {
    const data = await updateSupplier(req.params.id, req.body ?? {});
    await writeAudit(
      req,
      res,
      "UPDATE_SUPPLIER",
      "suppliers",
      BigInt(data.id),
      `Updated supplier ${data.code} (${data.company})`
    );
    res.status(200).json({ success: true, message: "Supplier updated successfully.", data });
  } catch (error) {
    sendError(res, error, "Unable to update the supplier.");
  }
};
var setSupplierActiveHandler = async (req, res) => {
  try {
    const active = Boolean(req.body?.active);
    const data = await setSupplierActive(req.params.id, active);
    await writeAudit(
      req,
      res,
      active ? "ACTIVATE_SUPPLIER" : "DEACTIVATE_SUPPLIER",
      "suppliers",
      BigInt(data.id),
      `${active ? "Activated" : "Deactivated"} supplier ${data.code} (${data.company})`
    );
    res.status(200).json({
      success: true,
      message: active ? "Supplier activated successfully." : "Supplier deactivated successfully.",
      data
    });
  } catch (error) {
    sendError(res, error, "Unable to update the supplier status.");
  }
};

// backend/src/routes/supplier.routes.ts
var router15 = Router15();
router15.use(requireAuth, requirePermission(SUPPLIERS_PERMISSION));
router15.get("/", listSuppliersHandler2);
router15.post("/", createSupplierHandler2);
router15.get("/:id", getSupplierHandler);
router15.patch("/:id", updateSupplierHandler);
router15.patch("/:id/status", setSupplierActiveHandler);
var supplier_routes_default = router15;

// backend/src/routes/vehicle.routes.ts
import { Router as Router16 } from "express";

// backend/src/services/vehicle.service.ts
var vehicleInclude = {
  // Do not include customers: imported data contains vehicles whose customer
  // was deleted, and MongoDB Prisma throws on an inconsistent required relation.
  vehicle_types: true,
  _count: { select: { repair_jobs: true } },
  repair_jobs: {
    orderBy: { created_at: "desc" },
    take: 1,
    select: { created_at: true }
  }
};
function mapVehicle(row, customerMap) {
  const lastJob = row.repair_jobs?.[0];
  const lastDate = lastJob?.created_at ?? row.created_at;
  const customer = customerMap?.get(row.customer_id?.toString()) ?? row.customers;
  return {
    numericId: row.id.toString(),
    id: row.vehicle_code,
    reg: row.registration_number,
    customerId: row.customer_id?.toString() ?? "",
    customer: customer?.full_name ?? "",
    phone: customer?.phone ?? "",
    type: row.vehicle_types?.type_name ?? "Vehicle",
    brand: row.make ?? "",
    model: row.model ?? "",
    year: row.year ?? null,
    colour: row.colour ?? "",
    fuel: row.fuel_type ?? "",
    chassis: row.chassis_number ?? "",
    engine: row.engine_number ?? "",
    last: displayDate(lastDate),
    jobs: row._count?.repair_jobs ?? 0,
    createdAt: isoString(row.created_at)
  };
}
async function customerMapForVehicles(rows) {
  const ids = Array.from(
    new Set(rows.map((r) => r.customer_id?.toString()).filter((id) => Boolean(id)))
  );
  if (ids.length === 0) return /* @__PURE__ */ new Map();
  const customers = await prisma.customers.findMany({
    where: { id: { in: ids.map((id) => BigInt(id)) } },
    select: { id: true, full_name: true, phone: true }
  });
  return new Map(customers.map((c) => [c.id.toString(), c]));
}
async function listVehicles() {
  const rows = await prisma.vehicles.findMany({
    include: vehicleInclude,
    orderBy: { created_at: "desc" },
    take: 500
  });
  const customerMap = await customerMapForVehicles(rows);
  return rows.map((r) => mapVehicle(r, customerMap));
}
async function getVehicle(id) {
  const row = await prisma.vehicles.findUnique({ where: { id }, include: vehicleInclude });
  if (!row) return null;
  const customerMap = await customerMapForVehicles([row]);
  return mapVehicle(row, customerMap);
}
async function resolveCustomerId(value) {
  const raw2 = String(value ?? "").trim();
  if (!raw2) return null;
  const numeric = /^\d+$/.test(raw2) ? BigInt(raw2) : null;
  if (numeric) {
    const byId = await prisma.customers.findUnique({ where: { id: numeric } });
    if (byId) return byId.id;
  }
  const byCode = await prisma.customers.findUnique({ where: { customer_code: raw2 } });
  if (byCode) return byCode.id;
  return null;
}
async function resolveOrCreateCustomer(input) {
  const resolved = await resolveCustomerId(input.customerId);
  if (resolved) return resolved;
  const name = (input.customerName ?? "").trim();
  const phone = (input.customerPhone ?? "").trim();
  if (!name) throw new Error("Customer is required.");
  if (!phone) throw new Error("Customer phone number is required.");
  const created = await prisma.customers.create({
    data: {
      customer_code: await nextCode("customers", "customer_code", "CUS"),
      full_name: name,
      phone
    }
  });
  return created.id;
}
async function resolveVehicleTypeId(typeName) {
  const name = (typeName ?? "").trim() || "Car";
  const existing = await prisma.vehicle_types.findUnique({ where: { type_name: name } });
  if (existing) return existing.id;
  const created = await prisma.vehicle_types.create({ data: { type_name: name } });
  return created.id;
}
function parseYear(value) {
  if (value === null || value === void 0 || value === "") return null;
  const n = Number(value);
  if (!Number.isFinite(n)) return null;
  const year = Math.trunc(n);
  if (year < 1900 || year > 2100) throw new Error("Manufactured year must be valid.");
  return year;
}
async function createVehicle(input) {
  const customerId = await resolveOrCreateCustomer(input);
  const reg = (input.registrationNumber ?? "").trim();
  if (!reg) throw new Error("Registration number is required.");
  if (!/^[A-Za-z0-9 -]{3,30}$/.test(reg)) {
    throw new Error("Registration number format is invalid.");
  }
  const existing = await prisma.vehicles.findUnique({ where: { registration_number: reg } });
  if (existing) throw new Error("A vehicle with this registration number already exists.");
  const vehicleTypeId = await resolveVehicleTypeId(input.type);
  const year = parseYear(input.year);
  const created = await prisma.vehicles.create({
    data: {
      vehicle_code: await nextCode("vehicles", "vehicle_code", "VEH"),
      customer_id: customerId,
      vehicle_type_id: vehicleTypeId,
      registration_number: reg,
      make: (input.brand ?? "").trim() || null,
      model: (input.model ?? "").trim() || null,
      year,
      colour: (input.colour ?? "").trim() || null,
      fuel_type: (input.fuel ?? "").trim() || null,
      chassis_number: (input.chassis ?? "").trim() || null,
      engine_number: (input.engine ?? "").trim() || null,
      notes: (input.notes ?? "").trim() || null
    },
    include: vehicleInclude
  });
  return mapVehicle(created);
}
async function updateVehicle(id, input) {
  const existing = await prisma.vehicles.findUnique({ where: { id } });
  if (!existing) throw new Error("Vehicle not found.");
  const data = { updated_at: /* @__PURE__ */ new Date() };
  if (input.customerId !== void 0 || input.customerName !== void 0 || input.customerPhone !== void 0) {
    const resolved = await resolveCustomerId(input.customerId);
    if (resolved) {
      data.customer_id = resolved;
    } else if ((input.customerName ?? "").trim()) {
      data.customer_id = await resolveOrCreateCustomer(input);
    } else if (input.customerId !== void 0) {
      throw new Error("Customer is required.");
    }
  }
  if (input.registrationNumber !== void 0) {
    const reg = input.registrationNumber.trim();
    if (!reg) throw new Error("Registration number is required.");
    if (!/^[A-Za-z0-9 -]{3,30}$/.test(reg)) {
      throw new Error("Registration number format is invalid.");
    }
    const dup = await prisma.vehicles.findUnique({ where: { registration_number: reg } });
    if (dup && dup.id !== id) throw new Error("A vehicle with this registration number already exists.");
    data.registration_number = reg;
  }
  if (input.type !== void 0) {
    data.vehicle_type_id = await resolveVehicleTypeId(input.type);
  }
  if (input.brand !== void 0) data.make = input.brand.trim() || null;
  if (input.model !== void 0) data.model = input.model.trim() || null;
  if (input.year !== void 0) data.year = parseYear(input.year);
  if (input.colour !== void 0) data.colour = input.colour.trim() || null;
  if (input.fuel !== void 0) data.fuel_type = input.fuel.trim() || null;
  if (input.chassis !== void 0) data.chassis_number = input.chassis.trim() || null;
  if (input.engine !== void 0) data.engine_number = input.engine.trim() || null;
  if (input.notes !== void 0) data.notes = input.notes.trim() || null;
  const updated = await prisma.vehicles.update({ where: { id }, data, include: vehicleInclude });
  return mapVehicle(updated);
}

// backend/src/controllers/vehicle.controller.ts
function readInput2(body) {
  return {
    customerId: typeof body.customerId === "string" ? body.customerId : body.customerId != null ? String(body.customerId) : void 0,
    customerName: typeof body.customerName === "string" ? body.customerName : void 0,
    customerPhone: typeof body.customerPhone === "string" ? body.customerPhone : void 0,
    registrationNumber: typeof body.registrationNumber === "string" ? body.registrationNumber : void 0,
    type: typeof body.type === "string" ? body.type : void 0,
    brand: typeof body.brand === "string" ? body.brand : void 0,
    model: typeof body.model === "string" ? body.model : void 0,
    year: body.year,
    colour: typeof body.colour === "string" ? body.colour : void 0,
    fuel: typeof body.fuel === "string" ? body.fuel : void 0,
    chassis: typeof body.chassis === "string" ? body.chassis : void 0,
    engine: typeof body.engine === "string" ? body.engine : void 0,
    notes: typeof body.notes === "string" ? body.notes : void 0
  };
}
var listVehiclesHandler = async (_req, res) => {
  try {
    const vehicles = await listVehicles();
    res.status(200).json({ success: true, data: vehicles, count: vehicles.length });
  } catch (error) {
    console.error("List vehicles error:", error);
    res.status(500).json({ success: false, message: "Unable to load vehicles." });
  }
};
var getVehicleHandler = async (req, res) => {
  try {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(400).json({ success: false, message: "Invalid vehicle id." });
      return;
    }
    const vehicle = await getVehicle(id);
    if (!vehicle) {
      res.status(404).json({ success: false, message: "Vehicle not found." });
      return;
    }
    res.status(200).json({ success: true, data: vehicle });
  } catch (error) {
    console.error("Get vehicle error:", error);
    res.status(500).json({ success: false, message: "Unable to load vehicle." });
  }
};
var createVehicleHandler = async (req, res) => {
  try {
    const vehicle = await createVehicle(readInput2(req.body ?? {}));
    await writeAudit(
      req,
      res,
      "CREATE_VEHICLE",
      "vehicles",
      BigInt(vehicle.numericId),
      `Created vehicle ${vehicle.id} (${vehicle.reg})`
    );
    res.status(201).json({ success: true, message: "Vehicle created successfully.", data: vehicle });
  } catch (error) {
    sendError(res, error, "Unable to create vehicle.");
  }
};
var updateVehicleHandler = async (req, res) => {
  try {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(400).json({ success: false, message: "Invalid vehicle id." });
      return;
    }
    const vehicle = await updateVehicle(id, readInput2(req.body ?? {}));
    await writeAudit(
      req,
      res,
      "UPDATE_VEHICLE",
      "vehicles",
      id,
      `Updated vehicle ${vehicle.id} (${vehicle.reg})`
    );
    res.status(200).json({ success: true, message: "Vehicle updated successfully.", data: vehicle });
  } catch (error) {
    sendError(res, error, "Unable to update vehicle.");
  }
};

// backend/src/routes/vehicle.routes.ts
var router16 = Router16();
router16.use(requireAuth, requirePermission(VEHICLES_PERMISSION));
router16.get("/", listVehiclesHandler);
router16.get("/:id", getVehicleHandler);
router16.post("/", createVehicleHandler);
router16.patch("/:id", updateVehicleHandler);
var vehicle_routes_default = router16;

// backend/src/server.ts
import "dotenv/config";
import express from "express";
import cors from "cors";
import helmet from "helmet";
var app = express();
var PORT = Number(process.env.API_PORT || 5e3);
var extraAllowedOrigins = new Set(
  (process.env.CORS_ORIGINS ?? "").split(",").map((origin) => origin.trim()).filter(Boolean)
);
for (const value of [
  process.env.VERCEL_URL,
  process.env.VERCEL_PROJECT_PRODUCTION_URL,
  process.env.VERCEL_BRANCH_URL
]) {
  if (typeof value === "string" && value.trim()) {
    const normalized = value.trim().replace(/^https?:\/\//, "");
    extraAllowedOrigins.add(`https://${normalized}`);
  }
}
app.use(helmet());
app.set("trust proxy", 1);
app.use(
  cors((req, callback) => {
    const origin = req.header("Origin");
    const host = String(req.header("x-forwarded-host") ?? req.header("host") ?? "").split(",")[0].trim();
    let sameOrigin = false;
    try {
      sameOrigin = Boolean(origin && host && new URL(origin).host === host);
    } catch {
      sameOrigin = false;
    }
    if (!origin || /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin) || extraAllowedOrigins.has(origin) || sameOrigin) {
      callback(null, { origin: true, credentials: true });
      return;
    }
    callback(new Error("Not allowed by CORS"));
  })
);
app.use(express.json({ limit: "10mb" }));
app.use(cookieParser());
app.use("/api/auth", auth_routes_default);
app.use("/api/attendances", attendance_routes_default);
app.use("/api/customers", customer_routes_default);
app.use("/api/dashboard", dashboard_routes_default);
app.use("/api/employees", employee_routes_default);
app.use("/api/expenses", expense_routes_default);
app.use("/api/inventory", inventory_routes_default);
app.use("/api/payments", payment_routes_default);
app.use("/api/purchases", purchase_routes_default);
app.use("/api/suppliers", supplier_routes_default);
app.use("/api/repair-jobs", repairJob_routes_default);
app.use("/api/reports", report_routes_default);
app.use("/api/sales", sales_routes_default);
app.use("/api/users", user_routes_default);
app.use("/api/settings", settings_routes_default);
app.use("/api/vehicles", vehicle_routes_default);
app.get("/", (_req, res) => {
  res.json({
    success: true,
    message: "CHAMAL AUTO PARTS API is running"
  });
});
app.get("/api/health", async (_req, res) => {
  try {
    await prisma.users.count();
    res.status(200).json({
      success: true,
      message: "Backend and MongoDB database are connected",
      database: "Connected",
      txTimeout: 2e4
    });
  } catch (error) {
    console.error("Database health check failed:", error);
    res.status(503).json({
      success: false,
      message: "Backend is running, but database connection failed",
      database: "Disconnected"
    });
  }
});
var server_default = app;
if (process.env.VERCEL !== "1") {
  app.listen(PORT, () => {
    console.log(`CHAMAL AUTO PARTS API running at http://localhost:${PORT}`);
  });
}
export {
  server_default as default
};
