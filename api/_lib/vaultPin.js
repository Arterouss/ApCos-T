import { createHash } from "crypto";
import { connectDB } from "./telegramDb.js";

const SETTINGS_COLLECTION = "settings";
const PIN_SETTING_KEY = "vault_pin_hash";

export function hashVaultPin(pin) {
  const normalized = String(pin || "").trim();
  return createHash("sha256")
    .update(`apicos_vault_v1::${normalized}`)
    .digest("hex");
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
  const doc = await db.collection(SETTINGS_COLLECTION).findOne({ key: PIN_SETTING_KEY });
  if (!doc?.value) {
    return { valid: true, hasPin: false };
  }
  const hashed = hashVaultPin(pin);
  return { valid: doc.value === hashed, hasPin: true };
}

export async function setVaultPin({ currentPin = "", newPin = "" }) {
  const db = await connectDB();
  const col = db.collection(SETTINGS_COLLECTION);
  const existing = await col.findOne({ key: PIN_SETTING_KEY });

  if (existing?.value) {
    const currentHashed = hashVaultPin(currentPin);
    if (existing.value !== currentHashed) {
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
