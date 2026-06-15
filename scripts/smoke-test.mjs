const baseUrl = process.env.SMOKE_BASE_URL ?? "http://localhost:3000";

async function check(path, expectedStatus = 200) {
  const response = await fetch(new URL(path, baseUrl), {
    redirect: "manual",
    headers: { "user-agent": "clipflow-smoke-test/1.0" },
  });
  if (response.status !== expectedStatus) {
    const body = await response.text();
    throw new Error(
      `${path} returned ${response.status}, expected ${expectedStatus}: ${body.slice(0, 300)}`,
    );
  }
  console.log(`ok ${response.status} ${path}`);
  return response;
}

async function checkJson(path, init, expectedStatus) {
  const response = await fetch(new URL(path, baseUrl), {
    ...init,
    headers: {
      "content-type": "application/json",
      "user-agent": "clipflow-smoke-test/1.0",
      ...(init.headers ?? {}),
    },
  });
  const payload = await response.json();
  if (response.status !== expectedStatus) {
    throw new Error(
      `${init.method ?? "GET"} ${path} returned ${response.status}, expected ${expectedStatus}: ${JSON.stringify(payload).slice(0, 300)}`,
    );
  }
  console.log(`ok ${response.status} ${init.method ?? "GET"} ${path}`);
  return payload;
}

await check("/");
await check("/sign-in");
const healthResponse = await check("/api/health");
const health = await healthResponse.json();
if (!["demo", "production"].includes(health.mode)) {
  throw new Error("Health response did not include a valid mode.");
}
await check("/api/auth/providers");

if (health.mode === "demo") {
  await check("/dashboard");
  await check("/videos");
  await check("/analytics");
  await check("/api/analytics");
  await check("/api/youtube/videos");

  const generation = await checkJson(
    "/api/clips/generate",
    {
      method: "POST",
      body: JSON.stringify({
        videoId: "v-1",
        requestedCount: 4,
        preferences: {
          targetDuration: "15-30",
          captionStyle: "karaoke",
          contentFocus: "educational",
          faceTracking: false,
        },
      }),
    },
    202,
  );
  if (generation.job.preferences.captionStyle !== "karaoke") {
    throw new Error("Generation preferences were not persisted.");
  }
  await check(`/api/clips/status/${generation.job.id}`);

  await checkJson(
    "/api/clips/c-1",
    {
      method: "PATCH",
      body: JSON.stringify({
        title: "Smoke-tested clip",
        hashtags: ["#smoke", "#deployment"],
      }),
    },
    200,
  );

  await checkJson(
    "/api/schedule",
    {
      method: "POST",
      headers: { "idempotency-key": `smoke-${Date.now()}` },
      body: JSON.stringify({
        clipId: "c-1",
        platform: "instagram",
        scheduledFor: new Date(Date.now() + 10 * 60 * 1000).toISOString(),
        title: "Smoke-tested scheduled clip",
        hashtags: ["#smoke"],
      }),
    },
    201,
  );

  await checkJson(
    "/api/clips/generate",
    {
      method: "POST",
      headers: { origin: "https://malicious.example" },
      body: JSON.stringify({ videoId: "v-1", requestedCount: 1 }),
    },
    403,
  );
}

console.log(`Smoke test passed against ${baseUrl} (${health.mode} mode).`);
