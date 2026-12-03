import type {
	IDataObject,
	IExecuteFunctions,
	IHttpRequestMethods,
	ILoadOptionsFunctions,
	INodeExecutionData,
	INodePropertyOptions,
	INodeType,
	INodeTypeDescription,
	JsonObject,
} from 'n8n-workflow';
import { NodeApiError, NodeConnectionTypes, NodeOperationError } from 'n8n-workflow';
import {
	API_BASE,
	accountChoices,
	addMediaFromLink,
	cancelPost,
	createPost,
	errorMessage,
	getPost,
	goesOut,
	listAccounts,
	listBoards,
	parseList,
	schedulePost,
	type Json,
	type PostOptions,
	type Request,
} from './actions';
import { properties } from './description';

/** Requests to Postwith's API with the node's Postwith credential (the API key, sent as a Bearer token). */
function requester(context: IExecuteFunctions | ILoadOptionsFunctions): Request {
	return async (method, path, body) =>
		context.helpers.httpRequestWithAuthentication.call(context, 'postwithApi', {
			method: method as IHttpRequestMethods,
			url: `${API_BASE}${path}`,
			headers: { 'user-agent': 'n8n-nodes-postwith' },
			json: true,
			...(body ? { body } : {}),
		});
}

export class Postwith implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'Postwith',
		name: 'postwith',
		icon: { light: 'file:postwith.svg', dark: 'file:postwith.dark.svg' },
		group: ['output'],
		version: 1,
		subtitle: '={{$parameter["operation"] + ": " + $parameter["resource"]}}',
		description:
			'Post and schedule to Instagram, Facebook, Threads, TikTok, YouTube, Pinterest and LinkedIn with Postwith',
		defaults: { name: 'Postwith' },
		usableAsTool: true,
		inputs: [NodeConnectionTypes.Main],
		outputs: [NodeConnectionTypes.Main],
		credentials: [{ name: 'postwithApi', required: true }],
		properties,
	};

	methods = {
		loadOptions: {
			async getAccounts(this: ILoadOptionsFunctions): Promise<INodePropertyOptions[]> {
				return accountChoices(requester(this));
			},
		},
	};

	async execute(this: IExecuteFunctions): Promise<INodeExecutionData[][]> {
		const items = this.getInputData();
		const out: INodeExecutionData[] = [];
		const request = requester(this);

		for (let index = 0; index < items.length; index++) {
			try {
				const resource = this.getNodeParameter('resource', index) as string;
				const operation = this.getNodeParameter('operation', index) as string;
				let results: Json[];

				if (resource === 'account' && operation === 'getAll') {
					results = await listAccounts(request);
				} else if (resource === 'account' && operation === 'getBoards') {
					results = await listBoards(request, this.getNodeParameter('accountId', index) as string);
				} else if (resource === 'media' && operation === 'addFromLink') {
					results = [await addMediaFromLink(request, this.getNodeParameter('url', index) as string)];
				} else if (resource === 'post' && operation === 'create') {
					const mediaSource = this.getNodeParameter('mediaSource', index) as string;
					const mode = this.getNodeParameter('when', index) as string;
					const timeZone = this.getTimezone();
					results = [
						await createPost(
							request,
							{
								accountIds: this.getNodeParameter('accountIds', index) as string[],
								caption: this.getNodeParameter('caption', index) as string,
								mediaLinks: mediaSource === 'links' ? parseList(this.getNodeParameter('mediaLinks', index, '')) : [],
								mediaIds: mediaSource === 'ids' ? parseList(this.getNodeParameter('mediaIds', index, '')) : [],
								when: goesOut(mode, mode === 'later' ? this.getNodeParameter('dateTime', index, '') : '', timeZone),
								timeZone,
								options: this.getNodeParameter('options', index, {}) as PostOptions,
							},
							this.getNodeParameter('schedule', index, true) as boolean,
						),
					];
				} else if (resource === 'post' && operation === 'schedule') {
					results = [await schedulePost(request, this.getNodeParameter('postId', index) as string)];
				} else if (resource === 'post' && operation === 'get') {
					results = [await getPost(request, this.getNodeParameter('postId', index) as string)];
				} else if (resource === 'post' && operation === 'cancel') {
					results = [await cancelPost(request, this.getNodeParameter('postId', index) as string)];
				} else {
					throw new NodeOperationError(this.getNode(), `"${operation}" isn't something the Postwith node does`, {
						itemIndex: index,
					});
				}

				for (const result of results) out.push({ json: result as IDataObject, pairedItem: { item: index } });
			} catch (error) {
				const message = errorMessage(error);
				if (this.continueOnFail()) {
					out.push({ json: { error: message }, pairedItem: { item: index } });
					continue;
				}
				// An answer from Postwith (it has a status) is an API error, with Postwith's own words as its message;
				// anything else, such as a missing caption, is the node's.
				const status = (error as { httpCode?: unknown; response?: { status?: unknown } }).httpCode ??
					(error as { response?: { status?: unknown } }).response?.status;
				if (status !== undefined) {
					throw new NodeApiError(this.getNode(), error as JsonObject, { message, itemIndex: index });
				}
				throw new NodeOperationError(this.getNode(), message, { itemIndex: index });
			}
		}

		return [out];
	}
}
