# @magichourhq/n8n-nodes-magichour

[![npm](https://img.shields.io/npm/v/@magichourhq/n8n-nodes-magichour)](https://www.npmjs.com/package/@magichourhq/n8n-nodes-magichour)

Generate and edit video, image and audio with [Magic Hour](https://magichour.ai)
from inside n8n.

This is the official Magic Hour node, maintained by Magic Hour. It covers the
same **27 generation endpoints** as the Apify Actors in
[`magic-hour-channels`](https://github.com/magichourhq/magic-hour-channels),
driven from a shared catalog (`catalog/operations.json`).

## Installation

**Self-hosted** — Settings → Community Nodes → Install, then enter
`@magichourhq/n8n-nodes-magichour`.

On **n8n Cloud**, select **+** in the editor and search for
[Magic Hour](https://n8n.io/integrations/magic-hour/). Under **More from the
community**, an owner or admin can select **Magic Hour** and then **Install**.
Everyone on the instance can then use the node.

If Magic Hour doesn't appear, ask the instance owner to check that
**Verified community nodes** is on under **Instance settings** in the
[n8n Cloud console](https://docs.n8n.io/deploy/use-n8n-cloud/use-the-cloud-console).

See [n8n's community-node installation options](https://docs.n8n.io/integrations/community-nodes/installation-and-management/).

**Local / unpublished** — from this repo:

```bash
yarn install
yarn build
# then link into your n8n custom extensions folder, or:
yarn dev
```

### Moving from the unscoped `n8n-nodes-magichour`

Versions up to 0.2.3 were published without a scope, as `n8n-nodes-magichour`.
That package no longer gets updates. n8n identifies a node by its package name,
so workflows that use the old node need to point at the new one:

1. Install `@magichourhq/n8n-nodes-magichour`. Both packages can be
   installed at the same time, and your **Magic Hour API** credential works
   with both.
2. Change only the `type` of each Magic Hour node. Add `@magichourhq/`
   before `n8n-nodes-magichour.magicHour` or `n8n-nodes-magichour.magicHourTool`.
   Leave prompts, credentials and other settings alone.

   **On self-hosted n8n**, you can keep the workflow ID. Run this in Bash
   on the n8n host with the same database settings as your instance. Set
   `WORKFLOW_ID` to the ID from an unpublished workflow's URL. Importing
   replaces the saved workflow. Review it before publishing.

   ```bash
   (
     set -eu
     umask 077
     : "${WORKFLOW_ID:?Set WORKFLOW_ID to the ID from the workflow URL}"
     dir=$(mktemp -d)
     n8n export:workflow --id="$WORKFLOW_ID" --output="$dir/original.json"
     printf 'Backup saved in %s/original.json\n' "$dir"

     node - "$dir" "$WORKFLOW_ID" <<'NODE'
   const fs = require('node:fs');
   const [dir, id] = process.argv.slice(2);
   const workflows = JSON.parse(fs.readFileSync(`${dir}/original.json`, 'utf8'));
   const [workflow] = workflows;
   if (workflows.length !== 1 || workflow.id !== id) throw Error('Check the exported workflow ID');
   if (workflow.active || workflow.activeVersionId) throw Error('Unpublish the workflow first');

   const oldTypes = ['n8n-nodes-magichour.magicHour', 'n8n-nodes-magichour.magicHourTool'];
   const nodes = workflow.nodes.filter(node => oldTypes.includes(node.type));
   if (!nodes.length) throw Error('No unscoped Magic Hour nodes found');
   for (const node of nodes) node.type = '@magichourhq/' + node.type;
   fs.writeFileSync(`${dir}/updated.json`, JSON.stringify(workflows));
   NODE
     n8n import:workflow --input="$dir/updated.json"
   )
   ```

   Keep the original export somewhere private. The temporary directory
   may be cleared automatically.

   **In the editor**, download the workflow, update the same node types
   in the JSON and import it as a new workflow. You can also delete each
   Magic Hour node and add it again from the new package.
3. After every workflow uses the new node, uninstall `n8n-nodes-magichour`.

## Credentials

You need a Magic Hour API key. Create one in the
[developer dashboard](https://magichour.ai/developer?tab=api-keys), then add it
once as a **Magic Hour API** credential. Every Magic Hour node in your
workflows reuses it. Generations are billed to that account (BYOK — there is no
n8n pay-per-event layer like Apify PPE).

Saving the credential verifies the key with a read-only call, so a wrong key
fails immediately rather than on your first generation.

## Operations

### Video (11)

| Operation | Endpoint |
|---|---|
| Image to Video | `/image-to-video` |
| Text to Video | `/text-to-video` |
| Video Face Swap | `/face-swap` |
| Talking Photo | `/ai-talking-photo` |
| Lip Sync | `/lip-sync` |
| Character Replace | `/character-replace` |
| Edit Video | `/ai-video-editor` |
| Video to Video | `/video-to-video` |
| Audio to Video | `/audio-to-video` |
| Auto Subtitles | `/auto-subtitle-generator` |
| Animation | `/animation` |

For **Image to Video** and **Text to Video**, leave Model and Resolution at
their defaults to let Magic Hour choose both. If you select a model on Free,
choose a [supported model and resolution](https://docs.magichour.ai/api-reference/models)
such as LTX 2.5 at 480p. A named model can otherwise default to a paid resolution.

If a saved workflow uses `kling-2.5-audio`, choose a model that supports audio
before running it. The API rejects that retired option.

### Image (14)

| Operation | Endpoint |
|---|---|
| Generate Image | `/ai-image-generator` |
| Edit Image | `/ai-image-editor` |
| Image Face Swap | `/face-swap-photo` |
| Upscale Image | `/ai-image-upscaler` |
| Remove Background | `/image-background-remover` |
| Headshot | `/ai-headshot-generator` |
| Clothes Changer | `/ai-clothes-changer` |
| Head Swap | `/head-swap` |
| Body Swap | `/body-swap` |
| Face Editor | `/ai-face-editor` |
| GIF Generator | `/ai-gif-generator` |
| Meme Generator | `/ai-meme-generator` |
| Photo Colorizer | `/photo-colorizer` |
| QR Code Generator | `/ai-qr-code-generator` |

### Audio (2)

| Operation | Endpoint |
|---|---|
| Voice Generator | `/ai-voice-generator` |
| Voice Cloner | `/ai-voice-cloner` |

### Project

| Operation | Inputs |
|---|---|
| Get Status | project ID, project type |

## Files come straight from the previous node

Every media input accepts either a **file from the previous node** or a
**URL**. "From Previous Node" is the default, so this works with no hosting
step of your own:

```
Google Drive → Magic Hour (Talking Photo) → Google Drive
```

Behind the scenes the node requests a presigned upload URL from Magic Hour,
uploads the bytes, and passes the resulting file reference to the generation.
You never have to make a file publicly reachable.

## Waiting for generations

Magic Hour generations are asynchronous. **Wait for Completion** is on by
default: the node creates the job, polls with backoff, and returns the finished
media URL, so the next node can use it directly.

Turn it off to get the project ID immediately and poll separately with the
**Get Status** operation — useful for very long jobs or when you would rather
not hold a workflow open.

**Timeout** defaults to 15 minutes. On timeout the node reports the project ID,
and the job keeps running on Magic Hour, so nothing is lost.

## Output

All generation operations use the same output shape (aligned with the Apify Actor dataset):

```json
{
  "schemaVersion": "1.0",
  "externalId": "row-42",
  "status": "succeeded",
  "operation": "imageToVideo",
  "slug": "image-to-video",
  "outputUrl": "https://...",
  "downloadUrl": "https://...",
  "downloadUrls": ["https://..."],
  "mediaType": "video/mp4",
  "projectId": "clx1234567890",
  "creditsCharged": 120,
  "errorCode": null,
  "errorMessage": null
}
```

Set **Additional Fields → External ID** to round-trip your own catalog key through a batch.

Magic Hour download URLs expire, so add a node that saves the file if you need
to keep it.

## Pricing

Choose **Credit Estimate** and then **Image to Video** or **Text to Video**.
Use the same Magic Hour credential, duration, model and resolution as the Video
step. Leave model and resolution unset in both steps to use the account defaults.
For a batch, reference the same input fields in both steps.

Use an If node to check that `{{ $json.estimated_credits }}` is a number
within your budget.
Stop on errors or send failed estimates to a separate error output.
Only connect the approved branch to the Video step. The estimate returns the
quote, so read the prompt or image URL from the original input node.

The [estimate](https://docs.magichour.ai/api-reference/video-projects/estimate-video-credits)
doesn't upload media, start a project or spend credits. Check your balance,
plan and [model limits](https://docs.magichour.ai/api-reference/models) separately.
For example, Seedance 2.0 Fast can return a quote for three seconds even
though generation requires at least four.

Unlike Apify Store PPE, n8n does not take a platform cut on generations.
Credits are charged on the caller's Magic Hour account only. Use
`creditsCharged` on the output (and
[Magic Hour pricing](https://magichour.ai/pricing)) for cost tracking.

## Batches and loops

Each input item is processed in turn, and output items are paired back to their
input, so results stay aligned when you feed in a spreadsheet or a folder.

Turn on **Continue On Fail** if you would rather a 200-row batch skip a bad row
than stop. Failed items come through with `status: "failed"` and an
`errorMessage`.

Magic Hour rate-limits heavy bursts; if you hit one, the node says so and a
Wait node between items resolves it.

## Example workflows

- [Animate a product photo](workflows/README.md#install-and-run) and download the MP4.
- [Dub the first five seconds of speech](workflows/README.md#dub-a-video) into another language. Start with a free estimate or retrieve an existing project by ID.
- [Make a talking avatar](templates/C-ugc-talking-photo.json) from a portrait and a recording in Google Drive. Use assets you have permission to animate. Running the template spends credits.

## Templates (§11)

| Template | File |
|---|---|
| A — Product video automation | [`templates/A-product-video-automation.json`](templates/A-product-video-automation.json) |
| B — Social video factory | [`templates/B-social-video-factory.json`](templates/B-social-video-factory.json) |
| C — UGC talking photo | [`templates/C-ugc-talking-photo.json`](templates/C-ugc-talking-photo.json) |

Launch status vs the official brief: [`STATUS.md`](STATUS.md). E2E checklist: [`TESTING.md`](TESTING.md).

## Coverage check

```bash
yarn coverage
```

Fails if `catalog/operations.json` lists an endpoint the node does not expose.
Refresh the catalog from `magic-hour-channels` when Magic Hour ships new APIs.

## Use with AI Agents

Import [recover-project-with-ai.example.json](workflows/recover-project-with-ai.example.json)
to ask an AI Agent for the status of an existing image project without creating
another Magic Hour generation.

1. Install the node using the [installation instructions](#installation).
   This example was tested on self-hosted n8n.
2. Select your **Magic Hour API** credential on **Get existing Magic Hour image**
   and an **Ollama** credential on **Local Ollama Chat Model**. Ollama must be
   reachable from n8n and serve the selected model. Only
   `qwen2.5:7b-instruct-q4_K_M` was validated; configure your own model and credentials.
3. Replace `YOUR_EXISTING_IMAGE_PROJECT_ID` on the Magic Hour tool with an image
   project ID you already own, then run the workflow. The agent reports the
   returned project ID, status and credits charged.

The tool is fixed to **Project → Get Status → Image**; retries are off and the
agent is limited to three iterations. GET does not create a new Magic Hour job,
but your chosen model may have its own costs. An incomplete job can be checked
again with the same ID; do not repeat its original generation.

Get Status returns the raw API shape, including `status: complete` and signed
URLs in `downloads[].url`. The full tool response is sent to the configured
model, so choose a model appropriate for your project data. The prompt asks the
agent to omit URLs from its answer. To save a completed result, use the original
full URL in an HTTP Request download without a Magic Hour authorization header.

## Errors

The node translates Magic Hour's responses into actionable messages: an invalid
key points at the developer dashboard, insufficient credits says so plainly,
and a rate limit suggests the fix rather than repeating the status code.

## Links

Same support surface as the Magic Hour Apify Actors:

| | URL |
|---|---|
| Product | https://magichour.ai |
| API docs | https://docs.magichour.ai |
| API keys | https://magichour.ai/developer?tab=api-keys |
| Pricing | https://magichour.ai/pricing |
| Support | support@magichour.ai |
| Community | https://discord.gg/JX5rgsZaJp |
| Issues (this node) | https://github.com/magichourhq/n8n-nodes-magichour/issues |

## License

[MIT](LICENSE)

## Recover an accepted job

With Continue On Fail enabled, a generation that times out or encounters a polling
error returns `status: failed` with its accepted `projectId`, known `creditsCharged`,
and the input `externalId`. Save those fields and use Project > Get Status with the
same ID and media type. Do not repeat the create action to recover a rendering delay.
A completed job with no usable download returns an error instead of `succeeded`.
Failed-job credit refunds are reflected when the provider returns the final charge.

Development verification: `yarn build`, `yarn lint`, then
`node --test scripts/recovery.test.cjs`. The recovery suite uses controlled HTTP
responses and spends no credits.
