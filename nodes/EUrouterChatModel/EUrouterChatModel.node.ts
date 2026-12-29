import { supplyModel } from '@n8n/ai-node-sdk';
import {
	NodeConnectionTypes,
	type INodeType,
	type INodeTypeDescription,
	type ISupplyDataFunctions,
	type SupplyData,
} from 'n8n-workflow';
import {
	buildChatAdditionalParams,
	CHAT_MODELS_ONLY,
	createEUrouterDefaultHeaders,
	type EUrouterChatRouting,
	type EUrouterCredentialData,
	type EUrouterResponseFormat,
} from '../shared/eurouterAi';

export class EUrouterChatModel implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'EUrouter Chat Model',
		name: 'eUrouterChatModel',
		icon: 'file:eurouter-icon.svg',
		group: ['transform'],
		version: [1],
		description:
			'One API for 170+ AI models, handled in Europe',
		defaults: {
			name: 'EUrouter Chat Model',
		},
		subtitle: '={{ $parameter.model }}',
		codex: {
			categories: ['AI'],
			subcategories: {
				AI: ['Language Models', 'Root Nodes'],
				'Language Models': ['Chat Models (Recommended)'],
			},
			resources: {
				primaryDocumentation: [
					{
						url: 'https://www.eurouter.ai/docs/api/chat',
					},
				],
			},
		},

		inputs: [],

		outputs: [NodeConnectionTypes.AiLanguageModel],
		outputNames: ['Model'],
		credentials: [
			{
				name: 'eUrouterApi',
				required: true,
			},
		],
		requestDefaults: {
			ignoreHttpStatusErrors: true,
			baseURL: '={{ $credentials?.url }}',
		},
		properties: [
			{
				displayName:
					'Every request is handled in Europe. Use the <b>Provider Routing & Privacy</b> options below to lock down to a specific country, EU-owned providers only, a retention limit, or no training-data collection.',
				name: 'eUrouterNotice',
				type: 'notice',
				default: '',
			},
			{
				displayName: 'Model',
				name: 'model',
				type: 'options',
				description: 'Which EUrouter model to use. The list is fetched live and shows the models that can chat. <a href="https://www.eurouter.ai/models" target="_blank">Browse all models</a>. Tip: switch the field to Expression to add <code>:floor</code> (cheapest) or <code>:nitro</code> (fastest) to a model name.',
				typeOptions: {
					loadOptions: {
						routing: {
							request: {
								method: 'GET',
								url: '/models',
							},
							output: {
								postReceive: [
									{
										type: 'rootProperty',
										properties: {
											property: 'data',
										},
									},
									{
										type: 'filter',
										properties: {
											pass: CHAT_MODELS_ONLY,
										},
									},
									{
										type: 'setKeyValue',
										properties: {
											name: '={{$responseItem.id}}',
											value: '={{$responseItem.id}}',
										},
									},
									{
										type: 'sort',
										properties: {
											key: 'name',
										},
									},
								],
							},
						},
					},
				},
				default: 'claude-sonnet-4-6',
			},
			{
				displayName: 'Sampling Options',
				name: 'options',
				placeholder: 'Add Option',
				description: 'Generation parameters such as temperature, token limits, response format, retries, and timeout',
				type: 'collection',
				default: {},
				options: [
					{
						displayName: 'Frequency Penalty',
						name: 'frequencyPenalty',
						default: 0,
						typeOptions: { maxValue: 2, minValue: -2, numberPrecision: 1 },
						description:
							'Penalize tokens based on how often they have already appeared, reducing verbatim repetition. Range: -2 to 2.',
						type: 'number',
					},
					{
						displayName: 'Max Retries',
						name: 'maxRetries',
						default: 2,
						description: 'How many times the SDK should retry transient network failures',
						type: 'number',
					},
					{
						displayName: 'Maximum Number of Tokens',
						name: 'maxTokens',
						default: -1,
						description:
							'Hard cap on the number of tokens the model may generate. Set to <code>-1</code> for the model default.',
						type: 'number',
						typeOptions: {
							maxValue: 128000,
						},
					},
					{
						displayName: 'Presence Penalty',
						name: 'presencePenalty',
						default: 0,
						typeOptions: { maxValue: 2, minValue: -2, numberPrecision: 1 },
						description:
							'Penalize tokens that have appeared at all, encouraging the model to introduce new topics. Range: -2 to 2.',
						type: 'number',
					},
					{
						displayName: 'Response Format',
						name: 'responseFormat',
						default: 'text',
						type: 'options',
						description: 'Force the model to return free text or strict JSON',
						options: [
							{
								name: 'Text',
								value: 'text',
								description: 'Plain text response (default)',
							},
							{
								name: 'JSON Object',
								value: 'json_object',
								description:
									'Constrain the model to return valid JSON. Only supported on JSON-capable models.',
							},
						],
					},
					{
						displayName: 'Sampling Temperature',
						name: 'temperature',
						default: 0.7,
						typeOptions: { maxValue: 2, minValue: 0, numberPrecision: 1 },
						description:
							'How random the output should be. <code>0</code> is deterministic; <code>2</code> is highly varied. Use this <i>or</i> Top P, not both.',
						type: 'number',
					},
					{
						displayName: 'Timeout (Ms)',
						name: 'timeout',
						default: 360000,
						description:
							'Per-request timeout in milliseconds. Default is 6 minutes for reasoning-heavy models.',
						type: 'number',
					},
					{
						displayName: 'Top P',
						name: 'topP',
						default: 1,
						typeOptions: { maxValue: 1, minValue: 0, numberPrecision: 1 },
						description:
							'Nucleus sampling. <code>0.5</code> considers only the half-most-likely tokens. Use this <i>or</i> Temperature, not both.',
						type: 'number',
					},
				],
			},
			{
				displayName: 'Provider Routing & Privacy',
				name: 'routing',
				placeholder: 'Add Routing Option',
				description:
					'Control how EUrouter selects providers, where your data lives, and how long it can be retained. See <a href="https://www.eurouter.ai/docs/concepts/routing" target="_blank">Routing docs</a>.',
				type: 'collection',
				default: {},
				options: [
					{
						displayName: 'Allow Fallbacks',
						name: 'allowFallbacks',
						type: 'boolean',
						default: true,
						description: 'Whether to automatically retry with another provider if the first one fails',
					},
					{
						displayName: 'Data Collection',
						name: 'dataCollection',
						type: 'options',
						default: '',
						description: 'Whether providers may use your request data for training their own models',
						options: [
							{
								name: 'Default',
								value: '',
								description: 'Use the default per-provider policy',
							},
							{
								name: 'Allow',
								value: 'allow',
								description: 'Permit providers to use data for training',
							},
							{
								name: 'Deny (Recommended for Sensitive Data)',
								value: 'deny',
								description: 'Only route to providers that contractually do not train on your data',
							},
						],
					},
					{
						displayName: 'Data Residency',
						name: 'dataResidency',
						type: 'options',
						default: '',
						description: 'Restrict inference to providers physically located in the chosen region',
						options: [
							{
								name: 'Any in Europe (Default)',
								value: '',
								description: 'Any provider in EUrouter\'s European pool',
							},
							{
								name: 'European Union',
								value: 'eu',
								description:
									'Hosts in EUrouter\'s EU region. Some may also process data in Norway, Iceland, Liechtenstein or Switzerland.',
							},
							{
								name: 'France Only',
								value: 'fr',
								description: 'Providers physically located in France',
							},
							{
								name: 'Germany Only',
								value: 'de',
								description: 'Providers physically located in Germany',
							},
						],
					},
					{
						displayName: 'EU-Owned Providers Only',
						name: 'euOwned',
						type: 'boolean',
						default: false,
						description: 'Whether to restrict to providers whose parent company is headquartered in the EEA',
					},
					{
						displayName: 'Ignore Providers',
						name: 'ignore',
						type: 'string',
						default: '',
						placeholder: 'aws-bedrock',
						description:
							'Comma-separated provider slugs to leave out. An unknown name has no effect, so <a href="https://www.eurouter.ai/docs/guides/organization-policy#find-a-providers-slug" target="_blank">look up the exact slug</a> first.',
					},
					{
						displayName: 'Max Data Retention (Days)',
						name: 'maxRetentionDays',
						type: 'number',
						default: -1,
						typeOptions: { minValue: -1 },
						description:
							'Maximum number of days a provider may retain your request data. <code>0</code> uses EUrouter\'s zero-retention flag. Some flagged providers still keep prompts for a short time, so check the provider\'s page. Use <code>-1</code> for no limit.',
					},
					{
						displayName: 'Only Use Providers',
						name: 'only',
						type: 'string',
						default: '',
						placeholder: 'mistral,scaleway',
						description:
							'Comma-separated allowlist of provider slugs. EUrouter will fail rather than route outside this list. Empty means no limit.',
					},
					{
						displayName: 'Provider Order',
						name: 'order',
						type: 'string',
						default: '',
						placeholder: 'scaleway,ovhcloud,ionos',
						description:
							'Comma-separated provider slugs to try in priority order. <a href="https://www.eurouter.ai/docs/guides/organization-policy#find-a-providers-slug" target="_blank">Find a slug</a>.',
					},
					{
						displayName: 'Sort By',
						name: 'sort',
						type: 'options',
						default: '',
						description: 'Which metric to prioritize when EUrouter picks a provider',
						options: [
							{
								name: 'Default (Best Score)',
								value: '',
								description: 'EUrouter\'s balanced score: health divided by price squared',
							},
							{
								name: 'Price (Cheapest First)',
								value: 'price',
								description: 'Route to the cheapest provider first',
							},
							{
								name: 'Latency (Fastest First)',
								value: 'latency',
								description: 'Route to the lowest-latency provider first',
							},
							{
								name: 'Throughput (Highest First)',
								value: 'throughput',
								description: 'Route to the highest-throughput provider first',
							},
						],
					},
				],
			},
		],
	};

	async supplyData(this: ISupplyDataFunctions, itemIndex: number): Promise<SupplyData> {
		const credentials = await this.getCredentials<EUrouterCredentialData>('eUrouterApi');

		const modelName = this.getNodeParameter('model', itemIndex) as string;

		const options = this.getNodeParameter('options', itemIndex, {}) as {
			frequencyPenalty?: number;
			maxTokens?: number;
			maxRetries: number;
			timeout: number;
			presencePenalty?: number;
			temperature?: number;
			topP?: number;
			responseFormat?: EUrouterResponseFormat;
		};

		const routing = this.getNodeParameter('routing', itemIndex, {}) as EUrouterChatRouting;

		const additionalParams = buildChatAdditionalParams({
			responseFormat: options.responseFormat,
			routing,
		});

		return supplyModel(this, {
			type: 'openai',
			baseUrl: credentials.url,
			apiKey: credentials.apiKey,
			model: modelName,
			defaultHeaders: createEUrouterDefaultHeaders(credentials),
			frequencyPenalty: options.frequencyPenalty,
			maxTokens:
				options.maxTokens !== undefined && options.maxTokens > 0 ? options.maxTokens : undefined,
			maxRetries: options.maxRetries ?? 2,
			presencePenalty: options.presencePenalty,
			temperature: options.temperature,
			timeout: options.timeout ?? 360000,
			topP: options.topP,
			additionalParams:
				Object.keys(additionalParams).length > 0 ? additionalParams : undefined,
		});
	}
}
