// Token secret generation and digesting.
//
// Secrets are 32 random bytes (Bun's CSPRNG) rendered as base64url with a
// "wb_" prefix. Because the secret is high-entropy and never human-chosen,
// a SHA-256 digest is the appropriate stored form: preimage resistance of the
// hash plus 256 bits of entropy makes the digest useless for recovery, and no
// password-stretching is needed. The digest is compared with a
// timing-safe primitive after an indexed prefix lookup.

export const TOKEN_SECRET_PREFIX = "wb_";
