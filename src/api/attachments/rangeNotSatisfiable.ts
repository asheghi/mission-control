/** A range the object cannot satisfy: the protocol answer is 416. */
export function rangeNotSatisfiable(size: number, requestId: string): Response {
  return new Response(null, {
    status: 416,
    headers: {
      "Content-Range": `bytes */${size}`,
      "Accept-Ranges": "bytes",
      "X-Request-Id": requestId,
    },
  });
}
