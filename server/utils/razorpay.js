import Razorpay from "razorpay";
import crypto from "crypto";

let razorpayInstance = null;
let cachedKeyId = null;
let cachedKeySecret = null;

export function getRazorpayKeys() {
  return {
    keyId: (process.env.RAZORPAY_KEY_ID || "").trim(),
    keySecret: (process.env.RAZORPAY_KEY_SECRET || "").trim(),
  };
}

export function isRazorpayConfigured() {
  const { keyId, keySecret } = getRazorpayKeys();
  return Boolean(keyId && keySecret);
}

export function getRazorpayClient() {
  const { keyId, keySecret } = getRazorpayKeys();
  if (!keyId || !keySecret) return null;

  if (!razorpayInstance || cachedKeyId !== keyId || cachedKeySecret !== keySecret) {
    razorpayInstance = new Razorpay({
      key_id: keyId,
      key_secret: keySecret,
    });
    cachedKeyId = keyId;
    cachedKeySecret = keySecret;
  }

  return razorpayInstance;
}

export async function createRazorpayOrder({ amountInInr, receipt, notes = {} }) {
  const client = getRazorpayClient();
  if (!client) {
    throw new Error("Razorpay is not configured on the server.");
  }

  const amountPaise = Math.round(Number(amountInInr) * 100);
  if (!Number.isFinite(amountPaise) || amountPaise <= 0) {
    throw new Error("Invalid payment amount.");
  }

  const safeReceipt = String(receipt || `rcpt_${Date.now()}`).slice(0, 40);

  return client.orders.create({
    amount: amountPaise,
    currency: "INR",
    receipt: safeReceipt,
    notes,
  });
}

export function verifyRazorpaySignature({ orderId, paymentId, signature }) {
  const { keySecret } = getRazorpayKeys();
  if (!keySecret || !orderId || !paymentId || !signature) return false;

  const expected = crypto
    .createHmac("sha256", keySecret)
    .update(`${orderId}|${paymentId}`)
    .digest("hex");

  try {
    return crypto.timingSafeEqual(
      Buffer.from(expected, "utf8"),
      Buffer.from(String(signature), "utf8")
    );
  } catch {
    return false;
  }
}
