import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';

// The built node (dist, as n8n loads it) run through execute() and its account picker, with a stand-in for n8n's
// context: the parameters a person filled in, the workflow's time zone, and Postwith's answers. npm test builds first.

const require = createRequire(import.meta.url);
const { Postwith } = require('../dist/nodes/Postwith/Postwith.node.js');
const { PostwithApi } = require('../dist/credentials/PostwithApi.credentials.js');
const { NodeApiError, NodeOperationError } = require('n8n-workflow');

const IG = '11111111-1111-4111-8111-111111111111';
const POST = '33333333-3333-4333-8333-333333333333';

function context(parameters, answer, { continueOnFail = false, items = 1 } = {}) {
	const sent = [];
	return {
		sent,
		getInputData: () => Array.from({ length: items }, () => ({ json: {} })),
		getNodeParameter: (name, _index, fallback) => (name in parameters ? parameters[name] : fallback),
		getTimezone: () => 'America/Chicago',
		getNode: () => ({ name: 'Postwith', type: 'n8n-nodes-postwith.postwith', typeVersion: 1, position: [0, 0], parameters: {} }),
		continueOnFail: () => continueOnFail,
		helpers: {
			async httpRequestWithAuthentication(credential, options) {
				assert.equal(credential, 'postwithApi');
				assert.equal(options.json, true);
				sent.push(options);
				return answer(options);
			},
		},
	};
}

function postwith(options) {
	const path = options.url.replace('https://api.postwith.app/v1', '');
	if (options.method === 'POST' && path === '/media') return { data: { mediaId: 'm1', type: 'photo' }, summary: 'Added.' };
	if (options.method === 'POST' && path === '/posts') return { data: { postId: POST, versions: [] }, summary: 'A draft.' };
	if (path === `/posts/${POST}/schedule`) return { data: { postId: POST, versions: 1 }, summary: 'Scheduled for Fri at 9:00 AM.' };
	if (path === '/accounts') {
		return { data: { accounts: [{ id: IG, network: 'Instagram', name: '@bakery', canPost: true }] }, summary: '1 account.' };
	}
	throw new Error(`unexpected ${options.method} ${path}`);
}

test('Create posts a photo from a link at 9 AM in the workflow time zone, and schedules it', async () => {
	const node = new Postwith();
	const ctx = context(
		{
			resource: 'post',
			operation: 'create',
			accountIds: [IG],
			caption: 'Fresh sourdough at 7',
			mediaSource: 'links',
			mediaLinks: 'https://cdn.test/loaf.jpg',
			when: 'later',
			dateTime: '2026-12-05T09:00:00',
			schedule: true,
			options: { topic: 'Bread' },
		},
		postwith,
	);
	const [out] = await node.execute.call(ctx);
	assert.deepEqual(
		ctx.sent.map((options) => `${options.method} ${options.url}`),
		[
			'POST https://api.postwith.app/v1/media',
			'POST https://api.postwith.app/v1/posts',
			`POST https://api.postwith.app/v1/posts/${POST}/schedule`,
		],
	);
	assert.equal(ctx.sent[1].body.when, '2026-12-05T09:00:00-06:00');
	assert.deepEqual(ctx.sent[1].body.labels, { topic: 'Bread' });
	assert.equal(ctx.sent[0].headers['user-agent'], 'n8n-nodes-postwith');
	assert.equal(out.length, 1);
	assert.equal(out[0].json.scheduled, true);
	assert.deepEqual(out[0].pairedItem, { item: 0 });
});

test('Get Many gives one item per account, and the picker lists them', async () => {
	const node = new Postwith();
	const [out] = await node.execute.call(context({ resource: 'account', operation: 'getAll' }, postwith));
	assert.equal(out[0].json.name, '@bakery');
	const choices = await node.methods.loadOptions.getAccounts.call(context({}, postwith));
	assert.deepEqual(choices, [{ name: 'Instagram · @bakery', value: IG }]);
});

test("a refusal from Postwith becomes an API error with Postwith's words; a missing caption is the node's", async () => {
	const node = new Postwith();
	const refused = () => {
		const error = new Error('Request failed with status code 400');
		error.httpCode = '400';
		error.response = { status: 400, body: { error: { code: 'invalid_request', message: 'YouTube needs a title.' } } };
		throw error;
	};
	const parameters = { resource: 'post', operation: 'schedule', postId: POST };
	await assert.rejects(node.execute.call(context(parameters, refused)), (error) => {
		assert.ok(error instanceof NodeApiError);
		assert.equal(error.message, 'YouTube needs a title.');
		return true;
	});
	const incomplete = { resource: 'post', operation: 'create', accountIds: [IG], caption: ' ', mediaSource: 'none', when: 'now' };
	await assert.rejects(node.execute.call(context(incomplete, postwith)), (error) => {
		assert.ok(error instanceof NodeOperationError);
		assert.match(error.message, /Write a caption/);
		return true;
	});
});

test('with Continue On Fail, each item that fails becomes an item with its error', async () => {
	const node = new Postwith();
	const ctx = context({ resource: 'media', operation: 'addFromLink', url: 'http://not-https.test/a.jpg' }, postwith, {
		continueOnFail: true,
		items: 2,
	});
	const [out] = await node.execute.call(ctx);
	assert.equal(out.length, 2);
	assert.match(out[1].json.error, /public https links/);
	assert.deepEqual(out[1].pairedItem, { item: 1 });
	assert.equal(ctx.sent.length, 0);
});

test('the credential sends the API key as a Bearer token and is checked by listing accounts', () => {
	const credential = new PostwithApi();
	assert.equal(credential.name, 'postwithApi');
	assert.equal(credential.authenticate.properties.headers.Authorization, '=Bearer {{$credentials.apiKey}}');
	assert.equal(credential.test.request.baseURL, 'https://api.postwith.app/v1');
	assert.equal(credential.test.request.url, '/accounts');
	assert.equal(credential.properties[0].typeOptions.password, true);
});
