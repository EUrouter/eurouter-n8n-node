import type {
	IAuthenticateGeneric,
	ICredentialTestRequest,
	ICredentialType,
	INodeProperties,
} from 'n8n-workflow';

export class EUrouterApi implements ICredentialType {
	name = 'eUrouterApi';

	displayName = 'EUrouter API';

	icon = 'file:../nodes/EUrouterChatModel/eurouter-icon.svg' as const;

	documentationUrl = 'https://www.eurouter.ai/docs/concepts/authentication';

	properties: INodeProperties[] = [
		{
			displayName: 'API Key',
			name: 'apiKey',
			type: 'string',
			typeOptions: { password: true },
			required: true,
			default: '',
			description:
				'Your EUrouter API key. Create one in your <a href="https://www.eurouter.ai/dashboard/keys" target="_blank">EUrouter dashboard</a>.',
		},
		{
			displayName:
				'<b>App Attribution</b> (optional): requests count as <b>n8n</b> in EUrouter\'s public app rankings. If you set your own App URL and App Title, your app can appear there. Leave the fields empty if you don\'t want that. <a href="https://www.eurouter.ai/docs/concepts/app-attribution" target="_blank">Learn more</a>.',
			name: 'attributionNotice',
			type: 'notice',
			default: '',
		},
		{
			displayName: 'App URL',
			name: 'appUrl',
			type: 'string',
			default: '',
			placeholder: 'https://n8n.io',
			description:
				'Overrides the <code>HTTP-Referer</code> header. Leave empty to attribute requests to n8n.',
		},
		{
			displayName: 'App Title',
			name: 'appTitle',
			type: 'string',
			default: '',
			placeholder: 'n8n',
			description:
				'Overrides the <code>X-EUrouter-Title</code> header. Used only together with an App URL.',
		},
		{
			displayName: 'App Categories',
			name: 'appCategories',
			type: 'string',
			default: '',
			placeholder: 'programming-app,cloud-agent',
			description:
				'Overrides the <code>X-EUrouter-Categories</code> header. Use comma-separated values from EUrouter\'s allowed list. Leave empty for the default <code>programming-app,cloud-agent</code>.',
		},
		{
			displayName: 'Base URL',
			name: 'url',
			type: 'hidden',
			default: 'https://api.eurouter.ai/v1',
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
			baseURL: '={{ $credentials.url }}',
			url: '/key',
			method: 'GET',
		},
		rules: [
			{
				type: 'responseSuccessBody',
				properties: {
					key: 'data.type',
					value: 'management',
					message: 'This is a management key. Use an inference key to call models.',
				},
			},
		],
	};
}
