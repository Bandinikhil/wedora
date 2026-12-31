# Private gallery · local testing

Implemented for local review in Vivahly. See [ADR 0002](adr/0002-gallery-r2.md) for storage decisions.

## Try it

1. Start `npm run dev`, sign in and open [Gallery](http://localhost:3000/gallery) or open an album from a celebration. Choose **Upload photos** and select or drop up to 20 files. Choose a celebration or leave them unassigned. Retry failed files without re-uploading successful ones.
2. Open a photo. Swipe or use the arrow keys to navigate. Zoom for details and press Escape to close. Members can edit captions, change celebrations and delete their own photos. Admins and Managers can manage all photos. Archived celebrations retain existing photos and reject new uploads.
3. As Admin, open **Guest links** and create an upload link for the wedding or a celebration. Open it in a private window on this computer. Submit a test photo. An Admin or Manager can approve or reject it in **Needs review**. Approval adds it to the private gallery.
4. As Admin, choose **Select photos**, select up to 100 and use **Share selected**. Check the preview and create a separate viewing link. Guests can see and save only the selected viewing copies. New photos stay private. Manage individual selections, replace or revoke links from **Guest links**.

Links expire after seven days. Each wedding can have 20 active links. An upload link allows up to 40 new reservations per minute. The app validates the link purpose, expiry, active wedding and optional celebration on every guest request. Archiving pauses event-specific links. Local links and saved QR codes point to this computer's loopback address. Test them on this computer.

## Configuration

| Environment | Private Standard bucket | Object access | `R2_GALLERY_ENABLED` | Browser CORS |
| --- | --- | --- | --- | --- |
| Next.js on this computer | `wedora-gallery-dev` | Read and write | `true` | `http://localhost:3000` only |
| Vercel Production | `wedora-gallery-prod` | Read only | `false` | No origins |
| Vercel Preview | None configured | None | Unset | None |

Use the server-only keys listed in [the environment template](../.env.example). Keep local credentials in the ignored root `.env.local` and never copy them into Vercel. A new deployment picks up changes to Vercel variables.

Set `APP_URL=http://localhost:3000` locally and restart the dev server after changing variables. Missing storage settings pause the gallery. Real writes require development mode, matching loopback host headers, the dedicated development bucket and no Vercel runtime. Server-side uploads do not require browser write access to R2. Keep public bucket access off.

Both buckets share the account's [R2 allowance](https://developers.cloudflare.com/r2/pricing/). The USD 0.01 email alert only warns. The in-app quota limits stored bytes per wedding. It cannot cap account costs, including requests or other weddings.

## Data and recovery

- JPEG, PNG and still WebP files up to 15 MB and 50 megapixels are supported. Convert HEIC to JPEG first. The client sends up to three files concurrently to Next.js, each with a unique retry key.
- MongoDB reserves up to 1 GB per wedding in each bucket, counting originals, 2400 px previews and 640 px thumbnails, including pending and staged uploads. The longest edge of each viewing copy is capped. The server applies orientation and strips embedded metadata from the viewing copies. The original stays private and may retain location data.
- Photo records live in `photos` and link records in `gallery_links`. Only a successful storage write and final authorization check make a staged photo visible. Guest photos start in review. R2 stores files under `weddings/<wedding-id>/photos/<photo-id>/`. The one-day lifecycle rule for `temporary/` does not delete gallery photos.
- Signed reads expire after two minutes. Revocation blocks new reads immediately. Already issued URLs may work until expiry and saved copies remain with recipients.
- Deletion and rejection immediately hide photos. Cleanup runs after the response and on later member gallery visits in batches of up to 20. Interrupted staging becomes eligible after an hour. For a storage failure, restore access and revisit the local gallery after two minutes. Records count toward the quota until cleanup succeeds.

Run `npm run test:gallery` for a production build and Playwright checks with disposable MongoDB and a loopback storage mock. See [routes](ROUTE_MAP.md) for the HTTP endpoints.
