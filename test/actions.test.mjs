import assert from 'node:assert/strict';
import test from 'node:test';
import {
	accountChoices,
	addMediaFromLink,
	cancelPost,
	createPost,
	createPostBody,
	errorMessage,
	getPost,
	goesOut,
	listAccounts,
	listBoards,
	parseList,
	schedulePost,
} from '../nodes/Postwith/actions.ts';

// The Postwith node's requests and answers, against a pretend Postwith that records what it was sent and answers the
// way https://api.postwith.app/v1/openapi.json describes.

const IG = '11111111-1111-4111-8111-111111111111';
const PIN = '22222222-2222-4222-8222-222222222222';
const POST = '33333333-3333-4333-8333-333333333333';

function postwith(answers = {}) {
	const calls = [];
	let media = 0;
	const request = async (method, path, body) => {
		calls.push({ method, path, ...(body ? { body } : {}) });
		const key = `${method} ${path}`;
		if (key in answers) return answers[key];
		if (key === 'POST /media') {
			media += 1;
			return { data: { mediaId: `m${media}`, type: 'photo' }, summary: 'Added a photo.' };
		}
		if (key === 'POST /posts') {
			return { data: { postId: POST, versions: [{ network: 'Instagram', state: 'draft' }] }, summary: 'A draft for 1 account.' };
		}
		if (key === `POST /posts/${POST}/schedule`) {
			return { data: { postId: POST, versions: 1, practice: false }, summary: 'Scheduled for Fri, Dec 5 at 9:00 AM.' };
		}
		throw new Error(`unexpected ${key}`);
	};
	return { calls, request };
}

function input(overrides = {}) {
	return {
		accountIds: [IG],
		caption: 'Fresh sourdough at 7 tomorrow',
		mediaLinks: [],
		mediaIds: [],
		when: '2026-12-05T09:00:00-06:00',
		timeZone: 'America/Chicago',
		options: {},
		...overrides,
	};
}

test('links and IDs can be typed one per line or with commas', () => {
	assert.deepEqual(parseList(' https://a.test/1.jpg,\nhttps://a.test/2.jpg \n\n'), ['https://a.test/1.jpg', 'https://a.test/2.jpg']);
	assert.deepEqual(parseList(undefined), []);
	assert.deepEqual(parseList(''), []);
});

test("a time from n8n's date picker goes out in the workflow's time zone, daylight saving included", () => {
	assert.equal(goesOut('now', '', 'America/Chicago'), 'now');
	assert.equal(goesOut('later', '2026-12-05T09:00:00', 'America/Chicago'), '2026-12-05T09:00:00-06:00');
	assert.equal(goesOut('later', '2026-07-05T09:00', 'America/Chicago'), '2026-07-05T09:00:00-05:00');
	assert.equal(goesOut('later', '2026-12-05T09:00:00.000', 'Europe/Istanbul'), '2026-12-05T09:00:00+03:00');
	assert.equal(goesOut('later', '2026-12-05T09:00:00', 'Asia/Kolkata'), '2026-12-05T09:00:00+05:30');
	assert.equal(goesOut('later', '2026-12-05T09:00:00+01:00', 'America/Chicago'), '2026-12-05T09:00:00+01:00');
	assert.equal(goesOut('later', '2026-12-05T15:00:00Z', 'America/Chicago'), '2026-12-05T15:00:00Z');
	assert.throws(() => goesOut('later', '', 'UTC'), /Choose a date and time/);
	assert.throws(() => goesOut('later', 'next friday', 'UTC'), /isn't a date and time/);
});

test('accounts come one item each, and the picker shows the network and name of those that can post', async () => {
	const { request, calls } = postwith({
		'GET /accounts': {
			data: {
				accounts: [
					{ id: IG, network: 'Instagram', name: '@bakery', canPost: true, followers: 1200 },
					{ id: PIN, network: 'Pinterest', name: 'Bakery', canPost: true, note: 'Pins need a board' },
					{ id: 'gone', network: 'TikTok', name: '@old', canPost: false },
				],
			},
			summary: '3 accounts.',
		},
	});
	const accounts = await listAccounts(request);
	assert.equal(accounts.length, 3);
	assert.equal(accounts[0]?.followers, 1200);
	assert.deepEqual(await accountChoices(request), [
		{ name: 'Instagram · @bakery', value: IG },
		{ name: 'Pinterest · Bakery', value: PIN, description: 'Pins need a board' },
	]);
	assert.deepEqual(calls.map((call) => `${call.method} ${call.path}`), ['GET /accounts', 'GET /accounts']);
});

test("a Pinterest account's boards come one item each", async () => {
	const { request, calls } = postwith({
		[`GET /accounts/${PIN}/boards`]: { data: { boards: [{ boardId: 'b1', name: 'Breads' }] }, summary: '1 board.' },
	});
	assert.deepEqual(await listBoards(request, PIN), [{ boardId: 'b1', name: 'Breads' }]);
	assert.equal(calls[0]?.path, `/accounts/${PIN}/boards`);
});

test('media is added from public https links only', async () => {
	const { request, calls } = postwith();
	assert.deepEqual(await addMediaFromLink(request, ' https://cdn.test/loaf.jpg '), {
		mediaId: 'm1',
		type: 'photo',
		summary: 'Added a photo.',
	});
	assert.deepEqual(calls[0]?.body, { url: 'https://cdn.test/loaf.jpg' });
	await assert.rejects(addMediaFromLink(request, 'http://cdn.test/loaf.jpg'), /public https links/);
	assert.equal(calls.length, 1);
});

test('a post adds its media links in order, makes the draft, then schedules it', async () => {
	const { request, calls } = postwith();
	const result = await createPost(
		request,
		input({ mediaLinks: ['https://cdn.test/1.jpg', 'https://cdn.test/2.jpg'], mediaIds: ['m9'] }),
		true,
	);
	assert.deepEqual(
		calls.map((call) => `${call.method} ${call.path}`),
		['POST /media', 'POST /media', 'POST /posts', `POST /posts/${POST}/schedule`],
	);
	const body = calls[2]?.body ?? {};
	assert.equal(body.mediaId, 'm1');
	assert.deepEqual(body.moreMediaIds, ['m2', 'm9']);
	assert.equal(body.when, '2026-12-05T09:00:00-06:00');
	assert.equal(body.timezone, 'America/Chicago');
	assert.equal(result.postId, POST);
	assert.equal(result.scheduled, true);
	assert.equal(result.summary, 'Scheduled for Fri, Dec 5 at 9:00 AM.');
	assert.ok(Array.isArray(result.versions));
});

test('with Schedule It off, the post stays a draft to check in Postwith', async () => {
	const { request, calls } = postwith();
	const result = await createPost(request, input({ mediaIds: ['m9'] }), false);
	assert.deepEqual(calls.map((call) => call.path), ['/posts']);
	assert.equal(result.scheduled, false);
	assert.equal(result.summary, 'A draft for 1 account.');
});

test('a text post sends no media, and nothing is sent when the post is incomplete', async () => {
	const { request, calls } = postwith();
	await createPost(request, input(), true);
	assert.equal('mediaId' in (calls[0]?.body ?? {}), false);

	const empty = postwith();
	await assert.rejects(createPost(empty.request, input({ accountIds: [] }), true), /at least one account/);
	await assert.rejects(createPost(empty.request, input({ caption: '  ' }), true), /Write a caption/);
	const eleven = Array.from({ length: 11 }, (_, index) => `https://cdn.test/${index}.jpg`);
	await assert.rejects(createPost(empty.request, input({ mediaLinks: eleven }), true), /up to 10 photos/);
	assert.deepEqual(empty.calls, []);
});

test("each network's choices go where Postwith's API expects them, and empty ones are left out", () => {
	const body = createPostBody(
		input({
			accountIds: [IG, PIN],
			options: {
				name: ' Weekend loaf ',
				title: 'Sourdough',
				altText: '',
				youtubeWhoCanWatch: 'unlisted',
				pinterestBoards: { board: [{ accountId: PIN, boardId: 'b1' }, { accountId: '', boardId: 'x' }] },
				pinterestLink: 'https://bakery.test/order',
				tiktokPostMode: 'direct',
				tiktokWhoCanView: 'everyone',
				tiktokAllowComments: true,
				linkedinWhoCanSee: 'connections',
				aiGenerated: true,
				topic: 'Bread',
				campaign: ' ',
				series: 'Weekend bakes',
			},
		}),
		['m1'],
	);
	assert.deepEqual(body, {
		caption: 'Fresh sourdough at 7 tomorrow',
		accountIds: [IG, PIN],
		when: '2026-12-05T09:00:00-06:00',
		timezone: 'America/Chicago',
		mediaId: 'm1',
		name: 'Weekend loaf',
		title: 'Sourdough',
		youtube: { whoCanWatch: 'unlisted', madeForKids: false },
		pinterest: { boards: [{ accountId: PIN, boardId: 'b1' }], link: 'https://bakery.test/order' },
		tiktok: { postMode: 'direct', whoCanView: 'everyone', allowComments: true, aiGenerated: true },
		instagram: { aiGenerated: true },
		linkedin: { whoCanSee: 'connections' },
		labels: { topic: 'Bread', series: 'Weekend bakes' },
	});
	assert.deepEqual(Object.keys(createPostBody(input(), [])), ['caption', 'accountIds', 'when', 'timezone']);
});

test('schedule, get and cancel reach the post by its ID', async () => {
	const { request, calls } = postwith({
		[`GET /posts/${POST}`]: { data: { postId: POST, status: 'scheduled', versions: [] }, summary: 'Scheduled.' },
		[`POST /posts/${POST}/cancel`]: { data: { postId: POST, cancelled: 1 }, summary: 'Cancelled 1 version.' },
	});
	assert.equal((await schedulePost(request, ` ${POST} `)).practice, false);
	assert.equal((await getPost(request, POST)).status, 'scheduled');
	assert.equal((await cancelPost(request, POST)).cancelled, 1);
	assert.deepEqual(
		calls.map((call) => `${call.method} ${call.path}`),
		[`POST /posts/${POST}/schedule`, `GET /posts/${POST}`, `POST /posts/${POST}/cancel`],
	);
});

test("Postwith's own words reach the person when a request fails", () => {
	const body = { error: { code: 'invalid_request', message: 'YouTube needs a title.' } };
	assert.equal(errorMessage({ response: { body } }), 'YouTube needs a title.');
	assert.equal(errorMessage({ description: JSON.stringify(body) }), 'YouTube needs a title.');
	assert.equal(errorMessage({ cause: { body } }), 'YouTube needs a title.');
	assert.equal(errorMessage(new Error('socket hang up')), 'socket hang up');
	assert.equal(errorMessage('weird'), 'Postwith did not answer as expected.');
});
