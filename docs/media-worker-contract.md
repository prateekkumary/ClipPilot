# Media Worker Contract

Production mode delegates transcript extraction and FFmpeg rendering to a
separate worker service. This keeps CPU-heavy, long-running media work outside
the Next.js request lifecycle.

The app authenticates requests with:

```text
Authorization: Bearer <MEDIA_WORKER_SECRET>
Content-Type: application/json
```

## `POST /v1/transcript`

Request:

```json
{
  "sourceUrl": "https://signed-or-provider-media-url"
}
```

Response:

```json
{
  "segments": [
    {
      "start": 0,
      "end": 4.2,
      "text": "Timestamped transcript text"
    }
  ]
}
```

The worker should:

1. Validate the source host against an allowlist.
2. Download with size and duration limits.
3. Extract mono audio with FFmpeg.
4. Transcribe with word or segment timestamps.
5. Delete temporary files after completion.

## `POST /v1/render`

Request:

```json
{
  "sourceUrl": "https://signed-or-provider-media-url",
  "startTime": 42,
  "endTime": 84,
  "aspectRatio": "9:16",
  "captionStyle": "impact",
  "faceTracking": true,
  "transcript": [
    {
      "start": 42,
      "end": 46,
      "text": "Caption text",
      "style": "impact"
    }
  ]
}
```

Response:

```json
{
  "videoUrl": "https://cdn.example.com/clips/clip-id.mp4",
  "thumbnailUrl": "https://cdn.example.com/clips/clip-id.jpg",
  "duration": 42
}
```

Returned media URLs must be HTTPS and publicly readable by the target social
platform long enough for pull-based publishing.

## Worker Requirements

- Run jobs in isolated temporary directories.
- Never pass user input directly into a shell command.
- Enforce maximum source size, clip duration, and output size.
- Use argument arrays with `spawn`, not shell interpolation.
- Scan file signatures instead of trusting MIME headers.
- Encrypt provider and storage credentials.
- Emit structured logs using the ClipFlow job ID.
- Make render operations idempotent.
