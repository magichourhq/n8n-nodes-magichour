# Product photo → downloadable video

Check the cost of animating one product photo, then download the MP4 directly in n8n. The first run only estimates credits. If you already have a video project ID, you can download that video without starting another generation.

## Install and run

1. On n8n Cloud, an owner or admin can install [Magic Hour](https://n8n.io/integrations/magic-hour/) from the nodes panel. On self-hosted n8n, go to **Settings → Community Nodes → Install** and enter `@magichourhq/n8n-nodes-magichour`.
2. Import [image-to-video.example.json](image-to-video.example.json). The included photo is Magic Hour's fictional AURORA product, not a customer asset. Replace its URL with your own authorized product photo when adapting.
3. Save a [Magic Hour API key](https://magichour.ai/developer?tab=api-keys) in a **Magic Hour API** credential. Select it on **Estimate video credits**, **Create video (uses credits)** and **Get video status**. Leave both file downloads unauthenticated.
4. In **Product settings**, leave `projectId` empty and `maxCredits` at 0. Run once and read `estimated_credits` and `nextStep` in **Review estimate**. Spaces alone in `projectId` block creation even when the estimate fits your limit. The workflow uses the account defaults for a five-second video. It sends no image for this estimate. A quote does not check plan eligibility or balance.
5. To create a video, review the prompt and set `maxCredits` to the most you want to spend. Run again. The workflow checks a fresh quote before fetching the image. This limit only checks the estimate. Generation spends credits, and each new run with the limit enabled can create another video.
6. Save the `projectId` from **Create video (uses credits)** and reset `maxCredits` to 0. Open **Download Video → Binary → data**. Watch the whole MP4 and check the shape, label and motion.

**Recover an existing video.** Put its ID in `projectId` and run the workflow. It skips the estimate, image fetch and creation. If the project is still processing, keep that ID and check again later. If you lost the create response, check [your video projects](https://docs.magichour.ai/api-reference/video-projects/list-video-projects) before running another generation.

## Existing demonstration

![Synthetic AURORA product photo](https://raw.githubusercontent.com/magichourhq/skills/e43c205454e2b98f155cf1632cf158220c564907/examples/aurora/guided-image.png)

[Watch the existing Magic Hour product animation](https://github.com/magichourhq/skills/blob/e43c205454e2b98f155cf1632cf158220c564907/examples/aurora/guided-video.mp4). It was generated through the web interface on September 10, 2026 with LTX-2.5, 480p and a one-second request. It illustrates the input/output, not an execution of this n8n workflow or its five-second settings. [Source, prompt and provenance](https://github.com/magichourhq/skills/tree/e43c205454e2b98f155cf1632cf158220c564907/examples/aurora).

## Scale to a product sheet

Import [A-product-video-automation.json](../templates/A-product-video-automation.json) for product photos or [B-social-video-factory.json](../templates/B-social-video-factory.json) for text prompts. Select your Google Sheets, Magic Hour API and Google Drive credentials, then choose the sheet and destination folder. Both templates read the sheet without editing it.

| product_id | image_url | prompt | create_video | project_id |
| --- | --- | --- | --- | --- |
| aurora-001 | Your authorized, downloadable image URL | Slow camera push-in; keep the product, label and colors unchanged. | | |

For product photos, `prompt` is optional. For social videos, use `row_id`, `prompt`, `aspect_ratio`, `create_video` and `project_id`. The prompt is required and the aspect ratio defaults to `9:16`. Give every row a unique ID.

1. Leave `create_video` blank on every row. Run the workflow and open **Review skipped rows** to check the input and `nextStep`. A nonempty `project_id`, including spaces, skips creation.
2. Set `create_video` to exactly `YES` on one new row. **Each approved row spends credits without an estimate.** The workflow saves `<product_id>_product.mp4` or `<row_id>_social.mp4` to Drive before starting the next row. An error stops the batch.
3. **Before rerunning**, match finished videos to their rows using `externalId`. Check the stopped row for a project ID in the error or node output, too. Copy each accepted ID into `project_id` and clear `create_video`. Leaving a row approved with no saved ID can charge you again. If the outcome is unclear, check [your video projects](https://docs.magichour.ai/api-reference/video-projects/list-video-projects) first. Recover missing files by ID using the steps below.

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
