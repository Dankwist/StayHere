const base = new URL(process.argv[2] || "http://127.0.0.1:5181");
async function get(path, status, check) {
  const response = await fetch(new URL(path, base), {
    signal: AbortSignal.timeout(15000),
  });
  if (response.status !== status)
    throw new Error(`${path}: expected ${status}, got ${response.status}`);
  if (check && !check(await response.json()))
    throw new Error(`${path}: unexpected response`);
  console.log(`${status} ${path}`);
}
await get("/", 200);
await get("/api/health", 200, (body) => body.status === "ok" && body.database === "up");
await get(
  "/api/rooms",
  200,
  (body) => Array.isArray(body) && body.length > 0 && Boolean(body[0].category),
);
await get("/api/profile", 401);
