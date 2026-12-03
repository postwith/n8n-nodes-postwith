import type { IAuthenticateGeneric, ICredentialTestRequest, ICredentialType, INodeProperties } from 'n8n-workflow';

export class PostwithApi implements ICredentialType {
	name = 'postwithApi';

	displayName = 'Postwith API';

	icon = 'file:../nodes/Postwith/postwith.svg' as const;

	documentationUrl = 'https://postwith.app/docs/api/';

	properties: INodeProperties[] = [
		{
			displayName: 'API Key',
			name: 'apiKey',
			type: 'string',
			typeOptions: { password: true },
			required: true,
			default: '',
			description: 'Make one in Postwith › Settings › Developers. It starts with pwk_ and is shown once.',
		},
	];

	authenticate: IAuthenticateGeneric = {
		type: 'generic',
		properties: {
			headers: {
				Authorization: '=Bearer {{$credentials.apiKey}}',
			},
		},
	};

	test: ICredentialTestRequest = {
		request: {
			baseURL: 'https://api.postwith.app/v1',
			url: '/accounts',
		},
	};
}
