import crypto from "node:crypto";

const SCRYPT_KEYLEN = 64;
const SCRYPT_SALT_BYTES = 16;

function scryptAsync(password: string, salt: string, keylen: number): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    crypto.scrypt(password, salt, keylen, (err, derivedKey) => {
      if (err) {
        reject(err);
        return;
      }
      resolve(derivedKey);
    });
  });
}

/**
 * Hash a plaintext password with Node.js crypto.scrypt and a 16-byte random salt.
 */
export async function hashPassword(password: string): Promise<string> {
  const saltHex = crypto.randomBytes(SCRYPT_SALT_BYTES).toString("hex");
  const derived = await scryptAsync(password, saltHex, SCRYPT_KEYLEN);
  return `scrypt$${saltHex}$${derived.toString("hex")}`;
}

/**
 * Verify a plaintext password against a stored scrypt$<saltHex>$<hashHex> string in constant time.
 */
export async function verifyPassword(password: string, storedHash: string): Promise<boolean> {
  const parts = storedHash.split("$");
  if (parts.length !== 3 || parts[0] !== "scrypt") {
    return false;
  }

  const [, saltHex, hashHex] = parts;
  if (!saltHex || !hashHex) {
    return false;
  }

  let expectedBuffer: Buffer;
  try {
    expectedBuffer = Buffer.from(hashHex, "hex");
  } catch {
    return false;
  }

  if (expectedBuffer.length !== SCRYPT_KEYLEN) {
    return false;
  }

  const derived = await scryptAsync(password, saltHex, SCRYPT_KEYLEN);
  if (derived.length !== expectedBuffer.length) {
    return false;
  }

  return crypto.timingSafeEqual(derived, expectedBuffer);
}

/**
 * Generate a cryptographically random URL-safe opaque token (default 32 bytes).
 */
export function generateOpaqueToken(byteLength = 32): string {
  return crypto.randomBytes(byteLength).toString("base64url");
}

/**
 * Generate a 22-character base64url gallery capability token (16 random bytes).
 */
export function generateGalleryShareToken(): string {
  return crypto.randomBytes(16).toString("base64url");
}

/**
 * Compute a hex-encoded SHA-256 digest of a token or rate-limit bucket key.
 */
export function sha256Hex(value: string): string {
  return crypto.createHash("sha256").update(value).digest("hex");
}
