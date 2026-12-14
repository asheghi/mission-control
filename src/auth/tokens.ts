 // 43 = base64url(32 bytes)

export interface GeneratedSecret {
  readonly plaintext: string;
  readonly prefix: string;
  readonly digest: string;
}
