import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { properties } from '../nodes/Postwith/description.ts';

// The node's fields and package as n8n reads them, and the rules n8n checks for verified community nodes that can be
// checked without n8n installed (n8n-node lint checks the rest).

const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));

test('the package is named and marked as n8n asks, with no run-time dependencies', () => {
	assert.match(pkg.name, /^n8n-nodes-/);
	assert.ok(pkg.keywords.includes('n8n-community-node-package'));
	assert.equal(pkg.dependencies, undefined);
	assert.deepEqual(pkg.n8n.nodes, ['dist/nodes/Postwith/Postwith.node.js']);
	assert.deepEqual(pkg.n8n.credentials, ['dist/credentials/PostwithApi.credentials.js']);
	assert.equal(pkg.license, 'MIT');
});

test('every resource offers operations, each with an action', () => {
	const resources = properties.find((property) => property.name === 'resource')?.options;
	assert.deepEqual(resources.map((item) => item.value), ['account', 'media', 'post']);
	for (const resource of resources) {
		const operations = properties.find(
			(property) => property.name === 'operation' && property.displayOptions?.show?.resource?.[0] === resource.value,
		);
		assert.ok(operations, resource.value);
		for (const option of operations.options) assert.ok(option.action, resource.value);
	}
});

test('options are in alphabetical order, as n8n asks', () => {
	const check = (list, where) => {
		const names = list.map((item) => item.displayName ?? item.name ?? '');
		assert.deepEqual(names, [...names].sort((a, b) => a.localeCompare(b)), where);
	};
	const options = properties.find((property) => property.name === 'options');
	check(options?.options, 'post options');
	for (const property of properties) {
		if (property.name === 'operation') check(property.options, `${property.displayOptions?.show?.resource}`);
	}
});

test('the fields that need an account load them from Postwith', () => {
	for (const name of ['accountIds', 'accountId']) {
		const field = properties.find((property) => property.name === name);
		assert.equal(field?.typeOptions?.loadOptionsMethod, 'getAccounts', name);
		assert.match(String(field?.displayName), /Names? or IDs?$/, name);
	}
});

test("marketing words stay out: Postwith's own notes are offered as topic, campaign and series", () => {
	const text = JSON.stringify(properties);
	assert.equal(/\blabels?\b|\btags?\b/i.test(text), false);
});
