import test from "node:test";
import assert from "node:assert/strict";

import { getCustomerModePatch, getCustomerSelectPatch } from "../src/components/RepairJobs";

test("switching to existing customer clears selection and customer detail fields", () => {
  const patch = getCustomerModePatch("existing");

  assert.deepEqual(patch, {
    customerMode: "existing",
    customerId: "",
    customerName: "",
    customerPhone: "",
    customerEmail: "",
    customerAddress: "",
  });
});

test("switching to new customer clears existing selection and enables fresh entry", () => {
  const patch = getCustomerModePatch("new");

  assert.deepEqual(patch, {
    customerMode: "new",
    customerId: "",
    customerName: "",
    customerPhone: "",
    customerEmail: "",
    customerAddress: "",
  });
});

test("selecting an existing customer populates all details from that record", () => {
  const patch = getCustomerSelectPatch({
    id: "42",
    name: "Nimal Perera",
    phone: "0771234567",
    email: "nimal@example.com",
    address: "No 10, Kandy Road, Kurunegala",
  });

  assert.deepEqual(patch, {
    customerId: "42",
    customerName: "Nimal Perera",
    customerPhone: "0771234567",
    customerEmail: "nimal@example.com",
    customerAddress: "No 10, Kandy Road, Kurunegala",
  });
});

test("clearing/missing customer selection does not leave stale details behind", () => {
  const patch = getCustomerSelectPatch(undefined);

  assert.deepEqual(patch, {
    customerId: "",
    customerName: "",
    customerPhone: "",
    customerEmail: "",
    customerAddress: "",
  });
});
