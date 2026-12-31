# ADR 0002 · Private R2 storage for gallery photos

Accepted for local development. This updates the gallery storage choice in [ADR 0001](0001-full-stack-nextjs.md). Documents continue to use Google Cloud Storage.

The owner wants to test wedding photos locally while limiting exposure to usage charges. Use separate private Cloudflare R2 Standard buckets for development and production. MongoDB stores wedding-scoped photo records and guest link permissions. Every query includes the bucket so development photos stay isolated even if environments share a database.

Next.js receives one bounded file per request. It checks access, decodes the image, creates WebP copies and reserves storage before writing to R2. This keeps write credentials and control of uploaded bytes on the server. The trade-off is local CPU and memory use for image processing. Only thumbnails and previews receive short-lived signed read URLs.

Real writes require development mode, the dedicated development bucket and a matching loopback host. The hosted gallery stays disabled. Any future hosted rollout needs separate review of upload infrastructure, abuse controls, cleanup and costs. See the [gallery guide](../GALLERY_PLAN.md).
