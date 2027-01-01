import type { IExecuteFunctions, IDataObject, JsonObject } from 'n8n-workflow';
import { NodeApiError, NodeOperationError, sleep } from 'n8n-workflow';

export const BASE_URL = 'https://api.magichour.ai/v1';

// Lets Magic Hour attribute usage to this integration. Coordinated with
// backend rather than invented: if the API stops recognising it, the header is
// simply ignored.
export const SOURCE_HEADERS = {
	'X-MagicHour-Source': 'n8n',
	'User-Agent': 'magic-hour-n8n/1.0',
};

const TERMINAL_OK = ['complete', 'completed'];
const TERMINAL_BAD = ['error', 'errored', 'failed', 'canceled', 'cancelled'];

// Consecutive failed status checks to ride out before giving up.
const MAX_FAILED_CHECKS = 5;

export interface JobResult {
	projectId: string;
	status: string;
	creditsCharged?: number;
	downloads: string[];
	raw: IDataObject;
}

/** One place that talks to Magic Hour, so auth and attribution cannot drift. */
export async function magicHourRequest(
	this: IExecuteFunctions,
	method: 'GET' | 'POST' | 'DELETE',
	path: string,
	data?: IDataObject,
	timeout?: number,
): Promise<IDataObject> {
	try {
		return (await this.helpers.httpRequestWithAuthentication.call(this, 'magicHourApi', {
			method,
			url: `${BASE_URL}${path}`,
			headers: { ...SOURCE_HEADERS },
			...(method === 'GET' ? { qs: data } : { body: data }),
			...(timeout === undefined ? {} : { timeout }),
			json: true,
		})) as IDataObject;
	} catch (error) {
		// n8n returns an existing NodeApiError unchanged, ignoring constructor options.
		const apiError = new NodeApiError(this.getNode(), error as JsonObject);
		apiError.message = describeError(apiError);
		throw apiError;
	}
}

/** Turn Magic Hour's errors into something a workflow author can act on. */
function describeError(err: NodeApiError): string {
	const code = Number(err.httpCode);
	if (code === 401 || code === 403) {
		return 'Magic Hour rejected the API key. Check the credential, or create a new key at https://magichour.ai/developer?tab=api-keys.';
	}
	if (code === 402) {
		const details = err.context.data as IDataObject | undefined;
		if (details?.code === 'insufficient_credits') {
			const reason = (details.next_action as IDataObject | undefined)?.reason;
			const billingUrl = 'https://magichour.ai/developer?tab=analytics-billing';
			if (reason === 'auto_reload_pending') {
				return `Magic Hour Auto Reload is in progress. Wait until the balance covers this request before retrying. Check the balance at ${billingUrl}`;
			}
			if (reason === 'payment_failed') {
				return 'Magic Hour Auto Reload failed. The account owner can update the payment method at https://magichour.ai/settings';
			}
			if (reason === 'spending_limit_reached') {
				return `The next Magic Hour Auto Reload would exceed the monthly spending limit. Review the limit and balance at ${billingUrl}`;
			}
			return `Not enough Magic Hour credits for this request. Check the balance and Auto Reload status for the account linked to this API key at ${billingUrl}`;
		}
		if (details?.code === 'subscription_required') {
			return 'This Magic Hour request requires paid access. Start a subscription at https://docs.magichour.ai/billing/subscription-pricing. On Free, a qualifying credit pack purchase or a successful Auto Reload grants Creator-level access on supported endpoints. Manage credits at https://magichour.ai/developer?tab=analytics-billing';
		}
		if (details?.code === 'plan_upgrade_required') {
			return 'These settings require a higher Magic Hour tier. Choose a supported model, resolution or duration (https://docs.magichour.ai/billing/resolution-limits), or upgrade your plan. On Free, a qualifying credit pack purchase or a successful Auto Reload grants Creator-level access on supported endpoints. Manage credits at https://magichour.ai/developer?tab=analytics-billing';
		}
		return 'Magic Hour requires payment for this request. Check your plan and credit balance.';
	}
	if (code === 429) {
		return 'Magic Hour rate limit reached. Reduce the batch size or add a Wait node between items.';
	}
	if (code === 400 || code === 422) {
		return `Magic Hour rejected the request: ${err.message ?? 'check the inputs for this operation'}`;
	}
	return err.message ?? 'Magic Hour request failed';
}

/**
 * Upload binary data from the previous node.
 *
 * This is what lets Google Drive connect straight to Magic Hour: the user
 * never has to host a file publicly. Magic Hour issues a presigned URL, the
 * bytes go straight to it, and the returned file path is what generation
 * takes.
 */
export async function uploadBinary(
	this: IExecuteFunctions,
	itemIndex: number,
	binaryProperty: string,
	kind: 'image' | 'video' | 'audio',
): Promise<string> {
	const binary = this.helpers.assertBinaryData(itemIndex, binaryProperty);
	const buffer = await this.helpers.getBinaryDataBuffer(itemIndex, binaryProperty);
	const extension = (binary.fileExtension ?? defaultExtension(kind)).replace(/^\./, '');

	const response = await magicHourRequest.call(this, 'POST', '/files/upload-urls', {
		items: [{ type: kind, extension }],
	});

	const items = (response.items ?? []) as Array<{ upload_url?: string; file_path?: string }>;
	const target = items[0];
	if (!target?.upload_url || !target.file_path) {
		throw new NodeOperationError(
			this.getNode(),
			'Magic Hour did not return an upload URL. Try again, or check that the file type is supported.',
			{ itemIndex },
		);
	}

	await this.helpers.httpRequest({
		method: 'PUT',
		url: target.upload_url,
		body: buffer,
		headers: { 'Content-Type': binary.mimeType || mimeFor(kind) },
	});

	return target.file_path;
}

function defaultExtension(kind: 'image' | 'video' | 'audio'): string {
	return kind === 'image' ? 'png' : kind === 'video' ? 'mp4' : 'mp3';
}

function mimeFor(kind: 'image' | 'video' | 'audio'): string {
	return kind === 'image' ? 'image/png' : kind === 'video' ? 'video/mp4' : 'audio/mpeg';
}

/** No status code means the connection dropped or timed out. */
function isTemporary(error: unknown): boolean {
	const code = Number((error as NodeApiError).httpCode);
	return !code || code === 429 || code >= 500;
}

/**
 * Poll until the job finishes.
 *
 * Backs off gradually so a ten-minute video does not mean hundreds of
 * requests, and reports the elapsed time on timeout so the user knows whether
 * to raise the limit or whether something is actually stuck.
 */
export async function waitForCompletion(
	this: IExecuteFunctions,
	projectId: string,
	namespace: 'video-projects' | 'image-projects' | 'audio-projects',
	timeoutSeconds: number,
	itemIndex: number,
): Promise<JobResult> {
	const deadline = Date.now() + timeoutSeconds * 1000;
	let interval = 5000;
	let failedChecks = 0;
	let status = '';
	const waitBeforeNextCheck = async () => {
		const delay = Math.min(interval, deadline - Date.now());
		if (delay > 0) await sleep(delay);
	};

	for (let remaining = deadline - Date.now(); remaining > 0; remaining = deadline - Date.now()) {
		let body: IDataObject;
		try {
			body = await magicHourRequest.call(this, 'GET', `/${namespace}/${projectId}`, undefined, remaining);
			failedChecks = 0;
		} catch (error) {
			// One bad status check must not end a wait for a job that is still running.
			failedChecks++;
			if (!isTemporary(error) || failedChecks > MAX_FAILED_CHECKS) {
				throw new NodeApiError(this.getNode(), error as JsonObject);
			}
			await waitBeforeNextCheck();
			continue;
		}
		status = String(body.status ?? '').toLowerCase();

		if (TERMINAL_OK.includes(status) || TERMINAL_BAD.includes(status)) {
			const downloads = ((body.downloads ?? []) as Array<{ url?: string }>)
				.map((d) => d.url)
				.filter((url): url is string => Boolean(url));
			return {
				projectId,
				status,
				creditsCharged: body.credits_charged as number | undefined,
				downloads,
				raw: body,
			};
		}

		await waitBeforeNextCheck();
		interval = Math.min(Math.round(interval * 1.3), 30000);
	}

	throw new NodeOperationError(
		this.getNode(),
		`Magic Hour did not finish within ${timeoutSeconds}s (last status: ${status || 'unknown'}). The job may still be running.`,
		{ itemIndex },
	);
}
