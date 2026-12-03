// What the Postwith node does, apart from n8n itself: the requests each operation sends to Postwith's public API
// (https://api.postwith.app/v1, described at /v1/openapi.json) and how answers become items. It imports nothing at
// run time, so the tests load it as it is and the package has no run-time dependencies (n8n's rule for verified nodes).

export const API_BASE = 'https://api.postwith.app/v1';

export type Method = 'GET' | 'POST';
/** Sends one request to Postwith with the person's API key and gives back the parsed JSON answer. */
export type Request = (method: Method, path: string, body?: Record<string, unknown>) => Promise<unknown>;
export type Json = Record<string, unknown>;

function record(value: unknown): Json {
	return value !== null && typeof value === 'object' && !Array.isArray(value) ? (value as Json) : {};
}

/** Postwith answers { data, summary }; this is the data, with the plain-English summary kept beside it. */
function answer(value: unknown): Json {
	const body = record(value);
	const data = record(body.data);
	return typeof body.summary === 'string' ? { ...data, summary: body.summary } : data;
}

/** Links or IDs typed one per line or separated by commas. */
export function parseList(text: unknown): string[] {
	if (typeof text !== 'string') return [];
	return text
		.split(/[\n,]/)
		.map((item) => item.trim())
		.filter((item) => item !== '');
}

/** The offset of an IANA time zone at a given moment, like +02:00 or -05:00. */
export function zoneOffset(timeZone: string, at: Date): string {
	const part = new Intl.DateTimeFormat('en-US', { timeZone, timeZoneName: 'longOffset' })
		.formatToParts(at)
		.find((item) => item.type === 'timeZoneName')?.value;
	const match = part?.match(/GMT([+-]\d{2}):?(\d{2})?/);
	if (!match) return '+00:00';
	return `${match[1]}:${match[2] ?? '00'}`;
}

/**
 * When the post goes out, as Postwith takes it: "now", or a date-time with its offset. n8n's date field gives a
 * local time in the workflow's time zone (sometimes without an offset), so the zone's offset at that time is added.
 */
export function goesOut(mode: unknown, dateTime: unknown, timeZone: string): string {
	if (mode !== 'later') return 'now';
	if (typeof dateTime !== 'string' || dateTime.trim() === '') {
		throw new Error('Choose a date and time for the post, or set When to Now.');
	}
	const value = dateTime.trim();
	if (/(Z|[+-]\d{2}:?\d{2})$/.test(value)) return value;
	const local = value.length === 16 ? `${value}:00` : value.slice(0, 19);
	if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/.test(local)) {
		throw new Error(`"${value}" isn't a date and time Postwith can read. Use the date picker, or a value like 2026-12-05T09:00.`);
	}
	// The offset at that wall-clock time: read it once at the time as if it were UTC, then again at the corrected moment
	// so a date near a daylight-saving change gets the offset that applies on that day.
	const guess = new Date(`${local}Z`);
	const first = zoneOffset(timeZone, guess);
	const corrected = new Date(guess.getTime() - offsetMinutes(first) * 60_000);
	return `${local}${zoneOffset(timeZone, corrected)}`;
}

function offsetMinutes(offset: string): number {
	const match = offset.match(/^([+-])(\d{2}):(\d{2})$/);
	if (!match) return 0;
	const minutes = Number(match[2]) * 60 + Number(match[3]);
	return match[1] === '-' ? -minutes : minutes;
}

/** The plain words in a Postwith error, or n8n's own message when the answer had none. */
export function errorMessage(error: unknown): string {
	const seen = record(error);
	const bodies = [seen.response && record(seen.response).body, seen.body, seen.description, seen.cause && record(seen.cause).body];
	for (const raw of bodies) {
		let body: unknown = raw;
		if (typeof body === 'string') {
			try {
				body = JSON.parse(body);
			} catch {
				continue;
			}
		}
		const message = record(record(body).error).message;
		if (typeof message === 'string' && message !== '') return message;
	}
	return error instanceof Error ? error.message : 'Postwith did not answer as expected.';
}

export type PostOptions = {
	name?: string;
	title?: string;
	altText?: string;
	youtubeWhoCanWatch?: string;
	youtubeMadeForKids?: boolean;
	pinterestBoards?: { board?: Array<{ accountId?: string; boardId?: string }> };
	pinterestLink?: string;
	tiktokPostMode?: string;
	tiktokWhoCanView?: string;
	tiktokAllowComments?: boolean;
	linkedinWhoCanSee?: string;
	aiGenerated?: boolean;
	topic?: string;
	campaign?: string;
	series?: string;
};

export type CreatePostInput = {
	accountIds: string[];
	caption: string;
	mediaLinks: string[];
	mediaIds: string[];
	when: string;
	timeZone: string;
	options: PostOptions;
};

/** The body of POST /posts: only what was filled in, in the shape Postwith's API describes. */
export function createPostBody(input: CreatePostInput, mediaIds: string[]): Json {
	const { options } = input;
	const body: Json = {
		caption: input.caption,
		accountIds: input.accountIds,
		when: input.when,
		timezone: input.timeZone,
	};
	if (mediaIds.length > 0) body.mediaId = mediaIds[0];
	if (mediaIds.length > 1) body.moreMediaIds = mediaIds.slice(1);
	for (const key of ['name', 'title', 'altText'] as const) {
		const value = options[key]?.trim();
		if (value) body[key] = value;
	}
	if (options.youtubeWhoCanWatch) {
		body.youtube = { whoCanWatch: options.youtubeWhoCanWatch, madeForKids: options.youtubeMadeForKids === true };
	}
	const boards = (options.pinterestBoards?.board ?? [])
		.filter((item) => item.accountId && item.boardId)
		.map((item) => ({ accountId: item.accountId, boardId: item.boardId }));
	if (boards.length > 0) {
		body.pinterest = { boards, ...(options.pinterestLink?.trim() ? { link: options.pinterestLink.trim() } : {}) };
	}
	const tiktok: Json = {};
	if (options.tiktokPostMode) tiktok.postMode = options.tiktokPostMode;
	if (options.tiktokWhoCanView) tiktok.whoCanView = options.tiktokWhoCanView;
	if (options.tiktokAllowComments !== undefined) tiktok.allowComments = options.tiktokAllowComments;
	if (options.aiGenerated) tiktok.aiGenerated = true;
	if (Object.keys(tiktok).length > 0) body.tiktok = tiktok;
	if (options.aiGenerated) body.instagram = { aiGenerated: true };
	if (options.linkedinWhoCanSee) body.linkedin = { whoCanSee: options.linkedinWhoCanSee };
	const details: Json = {};
	for (const key of ['topic', 'campaign', 'series'] as const) {
		const value = options[key]?.trim();
		if (value) details[key] = value;
	}
	if (Object.keys(details).length > 0) body.labels = details;
	return body;
}

/** Every account the API key can post to, one item each. */
export async function listAccounts(request: Request): Promise<Json[]> {
	const accounts = record(record(await request('GET', '/accounts')).data).accounts;
	return Array.isArray(accounts) ? accounts.map(record) : [];
}

/** Accounts as n8n's account picker shows them: "Instagram · @bakery". */
export async function accountChoices(request: Request): Promise<Array<{ name: string; value: string; description?: string }>> {
	return (await listAccounts(request))
		.filter((account) => account.canPost !== false && typeof account.id === 'string')
		.map((account) => ({
			name: `${String(account.network ?? 'Account')} · ${String(account.name ?? account.id)}`,
			value: String(account.id),
			...(typeof account.note === 'string' ? { description: account.note } : {}),
		}));
}

/** One Pinterest account's boards, one item each. */
export async function listBoards(request: Request, accountId: string): Promise<Json[]> {
	const boards = record(record(await request('GET', `/accounts/${encodeURIComponent(accountId)}/boards`)).data).boards;
	return Array.isArray(boards) ? boards.map(record) : [];
}

/** Adds one photo or video from a public https link to the person's media in Postwith. */
export async function addMediaFromLink(request: Request, url: string): Promise<Json> {
	if (!/^https:\/\//i.test(url.trim())) {
		throw new Error(`Postwith takes media from public https links. "${url}" isn't one.`);
	}
	return answer(await request('POST', '/media', { url: url.trim() }));
}

/**
 * Makes the post: adds any media links to Postwith first (in the order given), makes the draft with a version for each
 * account, then schedules it unless asked to keep it as a draft. Postwith returns the same draft if this runs twice.
 */
export async function createPost(request: Request, input: CreatePostInput, schedule: boolean): Promise<Json> {
	if (input.accountIds.length === 0) throw new Error('Choose at least one account to post to.');
	if (input.caption.trim() === '') throw new Error('Write a caption for the post.');
	if (input.mediaLinks.length + input.mediaIds.length > 10) {
		throw new Error('A post takes one video, or up to 10 photos.');
	}
	const added: string[] = [];
	for (const link of input.mediaLinks) {
		const media = await addMediaFromLink(request, link);
		if (typeof media.mediaId !== 'string') throw new Error(`Postwith couldn't add ${link}.`);
		added.push(media.mediaId);
	}
	const draft = answer(await request('POST', '/posts', createPostBody(input, [...added, ...input.mediaIds])));
	const postId = draft.postId;
	if (!schedule || typeof postId !== 'string') return { ...draft, scheduled: false };
	const scheduled = answer(await request('POST', `/posts/${encodeURIComponent(postId)}/schedule`));
	return {
		...draft,
		scheduled: true,
		summary: typeof scheduled.summary === 'string' ? scheduled.summary : draft.summary,
	};
}

export async function schedulePost(request: Request, postId: string): Promise<Json> {
	return answer(await request('POST', `/posts/${encodeURIComponent(postId.trim())}/schedule`));
}

export async function getPost(request: Request, postId: string): Promise<Json> {
	return answer(await request('GET', `/posts/${encodeURIComponent(postId.trim())}`));
}

export async function cancelPost(request: Request, postId: string): Promise<Json> {
	return answer(await request('POST', `/posts/${encodeURIComponent(postId.trim())}/cancel`));
}
