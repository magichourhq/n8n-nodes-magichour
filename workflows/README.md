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

Import [A-product-video-automation.json](../templates/A-product-video-automation.json). Configure Google Sheets and Drive credentials, select a sheet and destination folder, and start with one row:

| product_id | image_url | prompt |
| --- | --- | --- |
| aurora-001 | Your authorized, downloadable image URL | Slow camera push-in; keep the product, label and colors unchanged. |

`prompt` is optional. The workflow preserves each row's `product_id` as `externalId` and saves `<product_id>_product.mp4` to Drive. Google OAuth setup is separate from Magic Hour authentication. Review credit use on one item before running a batch.

## Recover without another generation

Keep the original execution and its `projectId`. If waiting times out, the error includes that ID; the job may still be running. Use a Magic Hour node with **Resource → Project**, **Operation → Get Status**, **Project Type → Video** and that same ID. A completed project returns `status: complete` and `downloads[].url`; download the first URL with an HTTP Request node set to **Response Format → File**. Project status uses the raw API shape, unlike the generation node's `status: succeeded` and `outputUrl`. Preserve the full signed URL. Do not rerun a billable create to retrieve an existing result.

To save the recovered video in Dropbox, connect the [Dropbox node](https://docs.n8n.io/integrations/builtin/app-nodes/n8n-nodes-base.dropbox/) after HTTP Request. Choose **File → Upload**, enable **Binary Data**, and pass the downloaded file in the `data` field. Save it as `<project-id>.mp4` in a folder you use for Magic Hour videos. If delivery fails, look up the same project ID for a fresh download URL and upload to the same Dropbox path.
