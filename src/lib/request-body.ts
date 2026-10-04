export async function readRequestBody(request: Request, maxBytes: number) {
  const contentLength = request.headers.get("content-length");
  if (contentLength !== null) {
    const parsedLength = Number(contentLength);
    if (!Number.isSafeInteger(parsedLength) || parsedLength < 0) throw new Error("INVALID_CONTENT_LENGTH");
    if (parsedLength > maxBytes) throw new Error("PAYLOAD_TOO_LARGE");
  }

  const body = await request.text();
  if (Buffer.byteLength(body, "utf8") > maxBytes) throw new Error("PAYLOAD_TOO_LARGE");
  return body;
}
