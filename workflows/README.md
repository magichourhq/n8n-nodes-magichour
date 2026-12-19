# Product photo → downloadable video

Animate a product photo with Magic Hour, then download the MP4 directly in n8n. Start with one image before connecting a catalog.

## Install and run

1. Use self-hosted n8n. In Settings → Community Nodes → Install, enter `@magichourhq/n8n-nodes-magichour`. Unverified community nodes cannot be installed on n8n Cloud.
2. Create a [Magic Hour API key](https://magichour.ai/developer?tab=api-keys) and save it in a **Magic Hour API** credential in n8n. Select that credential on the Magic Hour node. Never paste a key into the workflow JSON.
3. Import [image-to-video.example.json](image-to-video.example.json). The included photo is Magic Hour's fictional AURORA product, not a customer asset. Replace its URL with your own authorized product photo when adapting.
4. Review the prompt, duration and resolution, and check the [current API pricing and account estimate](https://help.magichour.ai/en/articles/8350794-api-pricing-calculator-and-usage-based-billing). Executing Magic Hour creates a billable generation on your account; the sample requests five seconds at 720p.
5. Run the workflow once. Magic Hour returns `projectId`, `externalId`, `creditsCharged` and `outputUrl`. Open **Download Video → Binary → data** to preview or save the MP4. Inspect the complete video for product shape, label accuracy and unwanted motion before using it.

## Existing demonstration

![Synthetic AURORA product photo](https://raw.githubusercontent.com/magichourhq/skills/e43c205454e2b98f155cf1632cf158220c564907/examples/aurora/guided-image.png)

[Watch the existing Magic Hour product animation](https://github.com/magichourhq/skills/blob/e43c205454e2b98f155cf1632cf158220c564907/examples/aurora/guided-video.mp4). It was generated through the web interface on September 10, 2026 with LTX-2.5, 480p and a one-second request. It illustrates the input/output, not an execution of this n8n workflow or its five-second settings. [Source, prompt and provenance](https://github.com/magichourhq/skills/tree/e43c205454e2b98f155cf1632cf158220c564907/examples/aurora).

## Scale to a product sheet

Import [A-product-video-automation.json](../templates/A-product-video-automation.json). Configure Google Sheets and Drive credentials, select a sheet and destination folder, and start with one row:

| product_id | image_url | prompt |
| --- | --- | --- |
| aurora-001 | Your authorized, downloadable image URL | Slow camera push-in; keep the product, label and colors unchanged. |

`prompt` is optional. The workflow preserves each row's `product_id` as `externalId` and saves `<product_id>_product.mp4` to Drive. Google OAuth setup is separate from Magic Hour authentication. Review credit use on one item before running a batch.

## Recover without another generation

Keep the original execution and its `projectId`. If waiting times out, the error includes that ID; the job may still be running. Use a Magic Hour node with **Resource → Project**, **Operation → Get Status**, **Project Type → Video** and that same ID. A completed project returns `status: complete` and `downloads[].url`; download the first URL with an HTTP Request node set to **Response Format → File**. Project status uses the raw API shape, unlike the generation node's `status: succeeded` and `outputUrl`. Preserve the full signed URL. Do not rerun a billable create to retrieve an existing result.

To save the recovered video in Dropbox, connect the [Dropbox node](https://docs.n8n.io/integrations/builtin/app-nodes/n8n-nodes-base.dropbox/) after HTTP Request. Choose **File → Upload**, enable **Binary Data**, and pass the downloaded file in the `data` field. Save it as `<project-id>.mp4` in a folder you use for Magic Hour videos. If delivery fails, look up the same project ID for a fresh download URL and upload to the same Dropbox path.

## Dub a video

Import [dub-video.example.json](dub-video.example.json) to translate speech, preserve the speaker's voice and sync their lips. The workflow uses [Video Translator](https://docs.magichour.ai/api-reference/video-projects/ai-video-translator) through HTTP Request and the official Magic Hour node to check the result. You need permission to use the footage and voice.

1. Install the [verified Magic Hour node](https://n8n.io/integrations/magic-hour/) from the nodes panel as an n8n Cloud owner or admin, or install `@magichourhq/n8n-nodes-magichour` on a self-hosted instance. Select the same **Magic Hour API** credential on **Estimate dubbing credits**, **Create dub** and **Get video status**. Keep the download node unauthenticated.
2. Leave `maxCredits` at 0. Run once and read `estimated_credits` and `nextStep` in **Review estimate and settings**. This step is free and sends no video. If `projectId` contains only spaces, the workflow stops here even when your limit covers the estimate.
3. In **Dubbing settings**, set `videoUrl` to a direct HTTPS MP4 with speech in the first five seconds. Choose a supported `targetLanguage` (default `Spanish`) and a unique `dubId` for this job, such as a fresh UUID. Keep private links out of shared exports.
4. To approve a paid run, set `maxCredits` to your limit and run again. The workflow requests a fresh estimate for seconds 0–5 at 480p and submits only if the quote fits. This is a local check, not a price lock. Save the `id` and `credits_charged` from **Create dub**. Reset `maxCredits` to 0 afterward.
5. The workflow checks status up to 20 times, waiting 30 seconds between checks. Open **Download dubbed video → Binary → data**. Listen through the clip and check the translation, voice and lip timing.

**Resume a job.** Enter its `id` in `projectId` and run again. The workflow skips estimation and creation and fetches [the same project](https://docs.magichour.ai/api-reference/video-projects/get-video-details). Use this path after a timeout or expired download link. For a failed or canceled project, inspect the status before deciding whether to start over.

**Lost the create response?** Look up `n8n-dub-<dubId>` in [your video projects](https://docs.magichour.ai/api-reference/video-projects/list-video-projects) first. Magic Hour reuses the same request key for 24 hours. Keep the same account, `dubId` and inputs if retrying that exact request within the window. After 24 hours another submission can charge again.
