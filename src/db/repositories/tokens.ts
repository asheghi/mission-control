export interface TokenRow {
  readonly id: number;
  readonly participant_id: number;
  readonly name: string;
  readonly token_prefix: string;
  readonly secret_digest: string;
  readonly created_at: string;
  readonly last_used_at: string | null;
  readonly revoked_at: string | null;
}
