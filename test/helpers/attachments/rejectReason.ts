interface SchemaFailure {
  readonly message?: string;
  readonly details?: { readonly issues?: readonly { readonly message?: string }[] };
}

/** The readable reason a rejection carries, including schema issue text. */
export async function rejectReason(promise: Promise<unknown>): Promise<string> {
  try {
    await promise;
    return "<resolved without error>";
  } catch (error) {
    const failure = error as SchemaFailure;
    const issues = failure.details?.issues?.map((issue) => issue.message ?? "").join(" ") ?? "";
    return `${failure.message ?? ""} ${issues}`;
  }
}
