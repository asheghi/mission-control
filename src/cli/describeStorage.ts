/** A one-line, credential-free description of where attachments will live. */
export function describeStorage(config: { backend: string; directory?: string; bucket?: string; endpoint?: string; prefix?: string }): string {
  if (config.backend === "s3") {
    const where = config.endpoint !== undefined ? `${config.bucket} at ${config.endpoint}` : String(config.bucket);
    return `s3 (${where}${config.prefix !== undefined ? `, prefix ${config.prefix}` : ""})`;
  }
  return `filesystem (${config.directory ?? "blobs"})`;
}
