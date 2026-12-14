import type { BlobStore } from "../storage/types";

export interface CheckResult {
  readonly name: string;
  readonly ok: boolean;
  readonly detail: string;
}

// --- Restore ------------------------------------------------------------------

export interface BackupValidation {
  readonly ok: boolean;
  readonly reason?: string;
  readonly schemaVersion?: number;
}

// --- Doctor -------------------------------------------------------------------

export interface DoctorOptions {
  readonly host?: string;
  readonly port?: number;
}

export interface DoctorAttachmentChecks {
  readonly store: BlobStore;
}
