import {
	NodeConnectionTypes,
	type INodeType,
	type INodeTypeDescription,
	type ISupplyDataFunctions,
	type SupplyData,
} from 'n8n-workflow';
import {
	createEUrouterDefaultHeaders,
	EMBEDDING_MODELS_ONLY,
	EUrouterEmbeddingsClient,
	type EUrouterChatRouting,
	type EUrouterCredentialData,
	type EUrouterEmbeddingsResponse,
} from '../shared/eurouterAi';

export class EUrouterEmbeddings implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'EUrouter Embeddings',
		name: 'eUrouterEmbeddings',
		icon: 'file:eurouter-icon.svg',
		group: ['transform'],
		version: [1],
		description:
			'Embeddings for RAG, semantic search and vector stores, handled in Europe',
		defaults: {
			name: 'EUrouter Embeddings',
		},
		subtitle: '={{ $parameter.model }}',
		codex: {
			categories: ['AI'],
			subcategories: {
				AI: ['Embeddings'],
			},
			resources: {
				primaryDocumentation: [
					{
						url: 'https://www.eurouter.ai/docs/api/embeddings',
					},
				],
			},
		},

		inputs: [],

		outputs: [NodeConnectionTypes.AiEmbedding],
		outputNames: ['Embeddings'],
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
					'Embeddings often touch entire document corpora, so the <b>Provider Routing & Privacy</b> options below let you pin a country, EU-owned providers only, a retention limit, and no training-data collection.',
				name: 'eUrouterEmbeddingsNotice',
				type: 'notice',
				default: '',
			},
			{
				displayName: 'Model',
				name: 'model',
				type: 'options',
				description:
					'Which EUrouter embedding model to use. The list is filtered to embedding-capable models and fetched live from your account. <a href="https://www.eurouter.ai/models" target="_blank">Browse all models</a>.',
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
											pass: EMBEDDING_MODELS_ONLY,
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
				default: 'bge-m3',
			},
			{
				displayName: 'Embedding Options',
				name: 'options',
				placeholder: 'Add Option',
				description: 'Batch size, dimensions, newline normalization, and timeout',
				type: 'collection',
				default: {},
				options: [
					{
						displayName: 'Batch Size',
						name: 'batchSize',
						default: 16,
						typeOptions: { maxValue: 2048, minValue: 1 },
						description:
							'How many documents to embed in a single request. Larger is faster, but some providers refuse large batches.',
						type: 'number',
					},
					{
						displayName: 'Dimensions',
						name: 'dimensions',
						default: 0,
						description:
							'Output vector dimensions. Set to <code>0</code> for the model default. Some models support custom dimensions, while others ignore this field.',
						type: 'number',
					},
					{
						displayName: 'Strip New Lines',
						name: 'stripNewLines',
						default: true,
						description:
							'Whether to strip newlines from input text before embedding. Recommended for most retrieval use cases.',
						type: 'boolean',
					},
					{
						displayName: 'Timeout (Ms)',
						name: 'timeout',
						default: 60000,
						description: 'Per-request timeout in milliseconds',
						type: 'number',
					},
				],
			},
			{
				displayName: 'Provider Routing & Privacy',
				name: 'routing',
				placeholder: 'Add Routing Option',
				description:
					'Control how EUrouter selects providers, where embeddings are computed, and how long inputs may be retained. See <a href="https://www.eurouter.ai/docs/concepts/routing" target="_blank">Routing docs</a>.',
				type: 'collection',
				default: {},
				options: [
					{
						displayName: 'Allow Fallbacks',
						name: 'allowFallbacks',
						type: 'boolean',
						default: true,
						description:
							'Whether to retry with another provider if the first one fails. Disable for strict pinning.',
					},
					{
						displayName: 'Data Collection',
						name: 'dataCollection',
						type: 'options',
						default: '',
						description: 'Whether providers may use your embedding inputs for training their own models',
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
						description: 'Restrict embedding computation to providers physically located in the chosen region',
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
						description:
							'Whether to restrict to providers whose parent company is headquartered in the EEA',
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
							'Maximum number of days a provider may retain your embedding inputs. <code>0</code> uses EUrouter\'s zero-retention flag. Some flagged providers still keep prompts for a short time, so check the provider\'s page. Use <code>-1</code> for no limit.',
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

		const modelName = this.getNodeParameter('model', itemIndex, 'bge-m3') as string;

		const options = this.getNodeParameter('options', itemIndex, {}) as {
			batchSize?: number;
			stripNewLines?: boolean;
			timeout?: number;
			dimensions?: number;
		};

		const routing = this.getNodeParameter('routing', itemIndex, {}) as EUrouterChatRouting;

		const embeddings = new EUrouterEmbeddingsClient({
			headers: createEUrouterDefaultHeaders(credentials),
			batchSize: options.batchSize,
			dimensions: options.dimensions && options.dimensions > 0 ? options.dimensions : undefined,
			model: modelName,
			request: async (request) => {
				const response = await this.helpers.httpRequestWithAuthentication.call(this, 'eUrouterApi', {
					method: 'POST',
					url: `${credentials.url}${request.path}`,
					body: request.body,
					headers: request.headers,
					json: true,
					timeout: request.timeout,
				});

				return response as EUrouterEmbeddingsResponse;
			},
			routing,
			stripNewLines: options.stripNewLines,
			timeout: options.timeout ?? 60000,
		});

		return {
			response: embeddings,
		};
	}
}
