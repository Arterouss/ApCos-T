import { createHash, randomBytes, scryptSync, timingSafeEqual } from "crypto";
import { connectDB } from "./telegramDb.js";

const SETTINGS_COLLECTION = "settings";
const PIN_SETTING_KEY = "vault_pin_hash";
const SCRYPT_PREFIX = "scrypt:v1:";

function hashLegacyVaultPin(pin) {
  const normalized = String(pin || "").trim();
  return createHash("sha256")
    .update(`apicos_vault_v1::${normalized}`)
    .digest("hex");
}

export function hashVaultPin(pin) {
  const normalized = String(pin || "").trim();
  const salt = randomBytes(16).toString("hex");
  const derived = scryptSync(normalized, salt, 64).toString("hex");
  return `${SCRYPT_PREFIX}${salt}:${derived}`;
}

function comparePinHash(pin, storedValue) {
  const normalized = String(pin || "").trim();
  if (!storedValue || typeof storedValue !== "string") {
    return { valid: false, isLegacy: false };
  }

  if (storedValue.startsWith(SCRYPT_PREFIX)) {
    const rest = storedValue.slice(SCRYPT_PREFIX.length);
    const [salt, expectedHex] = rest.split(":");
    if (!salt || !expectedHex) return { valid: false, isLegacy: false };
    const actual = scryptSync(normalized, salt, 64);
    const expected = Buffer.from(expectedHex, "hex");
    if (actual.length !== expected.length) return { valid: false, isLegacy: false };
    return { valid: timingSafeEqual(actual, expected), isLegacy: false };
  }

  const legacyActual = Buffer.from(hashLegacyVaultPin(normalized), "hex");
  const legacyExpected = Buffer.from(storedValue, "hex");
  if (legacyActual.length !== legacyExpected.length) return { valid: false, isLegacy: true };
  return { valid: timingSafeEqual(legacyActual, legacyExpected), isLegacy: true };
}

export async function getVaultPinStatus() {
  const db = await connectDB();
  const doc = await db.collection(SETTINGS_COLLECTION).findOne({ key: PIN_SETTING_KEY });
  return {
    hasPin: Boolean(doc?.value),
    updatedAt: doc?.updatedAt || null,
  };
}

export async function verifyVaultPin(pin) {
  const db = await connectDB();
  const col = db.collection(SETTINGS_COLLECTION);
  const doc = await col.findOne({ key: PIN_SETTING_KEY });
  if (!doc?.value) {
    return { valid: true, hasPin: false };
  }
  const { valid, isLegacy } = comparePinHash(pin, doc.value);
  if (valid && isLegacy) {
    // Transparently migrate legacy SHA-256 hash to salted scrypt on valid unlock
    await col.updateOne(
      { key: PIN_SETTING_KEY },
      { $set: { value: hashVaultPin(pin), updatedAt: Date.now() } }
    );
  }
  return { valid, hasPin: true };
}

export async function setVaultPin({ currentPin = "", newPin = "" }) {
  const db = await connectDB();
  const col = db.collection(SETTINGS_COLLECTION);
  const existing = await col.findOne({ key: PIN_SETTING_KEY });

  if (existing?.value) {
    const { valid } = comparePinHash(currentPin, existing.value);
    if (!valid) {
      return { success: false, error: "PIN lama tidak sesuai." };
    }
  }

  const cleanNewPin = String(newPin || "").trim();
  if (!cleanNewPin) {
    await col.deleteOne({ key: PIN_SETTING_KEY });
    return { success: true, hasPin: false };
  }

  if (!/^\d{4,6}$/.test(cleanNewPin)) {
    return { success: false, error: "PIN harus terdiri dari 4 sampai 6 angka." };
  }

  const newHashed = hashVaultPin(cleanNewPin);
  await col.updateOne(
    { key: PIN_SETTING_KEY },
    {
      $set: {
        key: PIN_SETTING_KEY,
        value: newHashed,
        updatedAt: Date.now(),
      },
    },
    { upsert: true }
  );

  return { success: true, hasPin: true };
}
