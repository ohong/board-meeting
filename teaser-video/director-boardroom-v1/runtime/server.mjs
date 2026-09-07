import { timingSafeEqual } from "node:crypto";
import { appendFile, mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { join } from "node:path";
import { resolveProxyConfig, handleRequest } from "@fal-ai/server-proxy";

const MODEL = "minimax/h3-max/director";
const MAX_JSON_BYTES = 256 * 1024;
const MAX_RECORDING_CHUNK_BYTES = 24 * 1024 * 1024;
const MAX_RECORDING_BYTES = 512 * 1024 * 1024;

function headerValue(value) {
  return Array.isArray(value) ? value[0] : value;
}

function authorized(request, token) {
  const supplied = headerValue(request.headers["x-director-session"]);
  if (typeof supplied !== "string") return false;
  const expectedBytes = Buffer.from(token);
  const suppliedBytes = Buffer.from(supplied);
  return expectedBytes.length === suppliedBytes.length && timingSafeEqual(expectedBytes, suppliedBytes);
}

async function readBody(request, maxBytes) {
  const chunks = [];
  let bytes = 0;
  for await (const chunk of request) {
    bytes += chunk.length;
    if (bytes > maxBytes) throw new Error("request body exceeds the local runtime limit");
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

function send(response, status, body, headers = {}) {
  if (response.headersSent) return;
  response.writeHead(status, {
    "cache-control": "no-store",
    "content-security-policy": "default-src 'self'; connect-src 'self'; img-src 'self' data: https:; media-src 'self' blob:; style-src 'self' 'unsafe-inline'; script-src 'self'",
    "x-content-type-options": "nosniff",
    ...headers,
  });
  response.end(body);
}

function sendJson(response, status, value) {
  send(response, status, `${JSON.stringify(value)}\n`, { "content-type": "application/json; charset=utf-8" });
}

function validateEvent(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("event must be a JSON object");
  }
  if (typeof value.type !== "string" || value.type.length < 1 || value.type.length > 100) {
    throw new Error("event.type must contain 1 to 100 characters");
  }
  return value;
}

export async function createDirectorServer({
  bundle,
  falKey,
  host = "127.0.0.1",
  indexPath,
  outputDir,
  port = 0,
  sessionToken,
}) {
  if (!bundle || !falKey || !indexPath || !outputDir || !sessionToken) {
    throw new Error("director server configuration is incomplete");
  }

  await mkdir(outputDir, { recursive: true });
  const eventsPath = join(outputDir, "events.ndjson");
  const partialRecordingPath = join(outputDir, "director-boardroom.partial.webm");
  const recordingPath = join(outputDir, "director-boardroom.webm");
  const recordingMetadataPath = join(outputDir, "recording.json");
  const index = await readFile(indexPath);
  let eventWrites = Promise.resolve();
  let nextSequence = 0;
  let recordingBytes = 0;
  let recordingComplete = false;

  const proxyConfig = resolveProxyConfig({
    allowUnauthorizedRequests: false,
    allowedEndpoints: [MODEL],
    isAuthenticated: (behavior) => {
      const supplied = behavior.getHeader("x-director-session");
      const requestLike = { headers: { "x-director-session": supplied } };
      return authorized(requestLike, sessionToken);
    },
    resolveFalAuth: async () => `Key ${falKey}`,
  });

  const server = createServer(async (request, response) => {
    try {
      const url = new URL(request.url ?? "/", `http://${host}`);
      if (request.method === "GET" && url.pathname === "/") {
        return send(response, 200, index, { "content-type": "text/html; charset=utf-8" });
      }
      if (request.method === "GET" && url.pathname === "/director-client.js") {
        return send(response, 200, bundle, { "content-type": "text/javascript; charset=utf-8" });
      }
      if (url.pathname === "/api/fal/proxy") {
        return await handleRequest(
          {
            id: "boardroom-director-local",
            method: request.method,
            getRequestBody: async () => (await readBody(request, 2 * 1024 * 1024)).toString("utf8"),
            getHeaders: () => request.headers,
            getHeader: (name) => headerValue(request.headers[name.toLowerCase()]) ?? null,
            sendHeader: (name, value) => {
              if (!response.headersSent) response.setHeader(name, value);
            },
            respondWith: (status, data) => sendJson(response, status, { error: data }),
            sendResponse: async (upstream) => {
              response.statusCode = upstream.status;
              const body = Buffer.from(await upstream.arrayBuffer());
              response.end(body);
            },
          },
          proxyConfig,
        );
      }

      if (!authorized(request, sessionToken)) {
        return sendJson(response, 401, { error: "unauthorized" });
      }

      if (request.method === "POST" && url.pathname === "/api/events") {
        const raw = await readBody(request, MAX_JSON_BYTES);
        const event = validateEvent(JSON.parse(raw.toString("utf8")));
        const persisted = { serverAt: new Date().toISOString(), ...event };
        eventWrites = eventWrites.then(() => appendFile(eventsPath, `${JSON.stringify(persisted)}\n`, "utf8"));
        await eventWrites;
        return sendJson(response, 202, { accepted: true });
      }

      if (request.method === "POST" && url.pathname === "/api/recording/chunk") {
        if (recordingComplete) return sendJson(response, 409, { error: "recording already complete" });
        const sequence = Number(url.searchParams.get("sequence"));
        if (!Number.isSafeInteger(sequence) || sequence !== nextSequence) {
          return sendJson(response, 409, { error: `expected recording chunk ${nextSequence}` });
        }
        const chunk = await readBody(request, MAX_RECORDING_CHUNK_BYTES);
        if (recordingBytes + chunk.length > MAX_RECORDING_BYTES) {
          return sendJson(response, 413, { error: "recording exceeds 512 MiB" });
        }
        await writeFile(partialRecordingPath, chunk, { flag: sequence === 0 ? "wx" : "a" });
        recordingBytes += chunk.length;
        nextSequence += 1;
        return sendJson(response, 202, { bytes: chunk.length, sequence });
      }

      if (request.method === "POST" && url.pathname === "/api/recording/complete") {
        if (recordingComplete) return sendJson(response, 409, { error: "recording already complete" });
        const raw = await readBody(request, MAX_JSON_BYTES);
        const metadata = JSON.parse(raw.toString("utf8"));
        if (!Number.isSafeInteger(metadata?.chunks) || metadata.chunks !== nextSequence || nextSequence < 1) {
          return sendJson(response, 409, { error: "recording chunk count does not match" });
        }
        await rename(partialRecordingPath, recordingPath);
        recordingComplete = true;
        await writeFile(
          recordingMetadataPath,
          `${JSON.stringify({ ...metadata, bytes: recordingBytes, completedAt: new Date().toISOString() }, null, 2)}\n`,
          { encoding: "utf8", flag: "wx" },
        );
        return sendJson(response, 201, { bytes: recordingBytes, path: "director-boardroom.webm" });
      }

      return sendJson(response, 404, { error: "not found" });
    } catch (error) {
      const message = error instanceof SyntaxError ? "invalid JSON" : error instanceof Error ? error.message : "request failed";
      sendJson(response, 400, { error: message });
    }
  });

  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, host, resolve);
  });
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("local director server did not bind a TCP port");

  return {
    eventsPath,
    origin: `http://${host}:${address.port}`,
    recordingMetadataPath,
    recordingPath,
    async close() {
      await eventWrites;
      await new Promise((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
    },
  };
}
