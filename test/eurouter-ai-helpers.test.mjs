import test from 'node:test';
import assert from 'node:assert/strict';

import {
	CHAT_MODELS_ONLY,
	EMBEDDING_MODELS_ONLY,
	buildChatAdditionalParams,
	createEUrouterDefaultHeaders,
	EUrouterEmbeddingsClient,
} from '../nodes/shared/eurouterAi.ts';

test('buildChatAdditionalParams maps routing controls into OpenAI-compatible params', () => {
	const params = buildChatAdditionalParams({
		responseFormat: 'json_object',
		routing: {
			sort: 'latency',
			order: 'scaleway, nebius',
			only: 'mistral',
			ignore: 'tensorix',
			allowFallbacks: false,
			dataResidency: 'eu',
			euOwned: true,
			maxRetentionDays: 0,
			dataCollection: 'deny',
		},
	});

	assert.deepEqual(params, {
		response_format: { type: 'json_object' },
		provider: {
			sort: 'latency',
			order: ['scaleway', 'nebius'],
			only: ['mistral'],
			ignore: ['tensorix'],
			allow_fallbacks: false,
			data_residency: 'eu',
			eu_owned: true,
			max_retention_days: 0,
			data_collection: 'deny',
		},
	});
});

test('createEUrouterDefaultHeaders uses n8n attribution by default', () => {
	assert.deepEqual(createEUrouterDefaultHeaders(), {
		'HTTP-Referer': 'https://n8n.io',
		'X-EUrouter-Title': 'n8n',
		'X-EUrouter-Categories': 'programming-app,cloud-agent',
	});
});

test('createEUrouterDefaultHeaders applies trimmed credential overrides', () => {
	assert.deepEqual(
		createEUrouterDefaultHeaders({
			appUrl: ' https://app.eurouter.ai ',
			appTitle: ' EUrouter Studio ',
			appCategories: ' cloud-agent,programming-app ',
		}),
		{
			'HTTP-Referer': 'https://app.eurouter.ai',
			'X-EUrouter-Title': 'EUrouter Studio',
			'X-EUrouter-Categories': 'cloud-agent,programming-app',
		},
	);
});

test('EUrouterEmbeddingsClient batches embedding requests and strips new lines', async () => {
	const requests = [];
	const client = new EUrouterEmbeddingsClient({
		model: 'bge-m3',
		batchSize: 2,
		stripNewLines: true,
		timeout: 60_000,
		request: async (request) => {
			requests.push(request);

			return {
				data: request.body.input.map((input, index) => ({
					embedding: [requests.length, index, input.length],
				})),
			};
		},
	});

	const embeddings = await client.embedDocuments(['first\nline', 'second', 'third\nvalue']);

	assert.deepEqual(
		requests.map((request) => request.body),
		[
			{ model: 'bge-m3', input: ['first line', 'second'] },
			{ model: 'bge-m3', input: ['third value'] },
		],
	);
	assert.deepEqual(embeddings, [
		[1, 0, 10],
		[1, 1, 6],
		[2, 0, 11],
	]);
});

test('EUrouterEmbeddingsClient omits zero dimensions when embedding a query', async () => {
	let requestBody;
	const client = new EUrouterEmbeddingsClient({
		model: 'bge-m3',
		batchSize: 8,
		stripNewLines: false,
		dimensions: 0,
		timeout: 60_000,
		request: async (request) => {
			requestBody = request.body;

			return {
				data: [{ embedding: [0.1, 0.2, 0.3] }],
			};
		},
	});

	const embedding = await client.embedQuery('What is EUrouter?');

	assert.deepEqual(embedding, [0.1, 0.2, 0.3]);
	assert.deepEqual(requestBody, {
		model: 'bge-m3',
		input: ['What is EUrouter?'],
	});
});

test('EUrouterEmbeddingsClient includes provider routing in embedding requests', async () => {
	let requestBody;
	const client = new EUrouterEmbeddingsClient({
		model: 'bge-m3',
		stripNewLines: false,
		routing: {
			sort: 'latency',
			only: 'mistral, scaleway',
			dataResidency: 'eu',
			euOwned: true,
			maxRetentionDays: 0,
			dataCollection: 'deny',
		},
		request: async (request) => {
			requestBody = request.body;

			return {
				data: [{ embedding: [0.1, 0.2, 0.3] }],
			};
		},
	});

	await client.embedQuery('Route this through strict EU providers');

	assert.deepEqual(requestBody, {
		model: 'bge-m3',
		input: ['Route this through strict EU providers'],
		provider: {
			sort: 'latency',
			only: ['mistral', 'scaleway'],
			data_residency: 'eu',
			eu_owned: true,
			max_retention_days: 0,
			data_collection: 'deny',
		},
	});
});

function idsKept(filter, models) {
	const expression = filter.replace(/^=\{\{/, '').replace(/\}\}$/, '');
	const keeps = new Function('$responseItem', `return ${expression}`);

	return models.filter((model) => keeps(model)).map((model) => model.id);
}

const MODELS = [
	{ id: 'mistral-large-3', supported_api_endpoints: ['chat.completions', 'responses'] },
	{ id: 'bge-m3', supported_api_endpoints: ['embeddings'] },
	{ id: 'bge-reranker-v2-m3', supported_api_endpoints: ['rerank'] },
	{ id: 'openai/whisper-large-v3', supported_api_endpoints: ['audio.transcriptions'] },
];

test('The chat model list keeps only models that can chat', () => {
	assert.deepEqual(idsKept(CHAT_MODELS_ONLY, MODELS), ['mistral-large-3']);
});

test('The embedding model list keeps only models that can embed', () => {
	assert.deepEqual(idsKept(EMBEDDING_MODELS_ONLY, MODELS), ['bge-m3']);
});

test('A saved EEA choice is never widened to another region', () => {
	assert.deepEqual(buildChatAdditionalParams({ routing: { dataResidency: 'eea' } }), {
		provider: { data_residency: 'eea' },
	});
});

test('Provider names work in any letter case', () => {
	assert.deepEqual(buildChatAdditionalParams({ routing: { ignore: 'AWS-Bedrock, Mistral' } }), {
		provider: { ignore: ['aws-bedrock', 'mistral'] },
	});
});

test('EUrouterEmbeddingsClient sends at most 16 documents per request by default', async () => {
	const batchSizes = [];
	const client = new EUrouterEmbeddingsClient({
		model: 'bge-m3',
		request: async ({ body }) => {
			batchSizes.push(body.input.length);
			return { data: body.input.map(() => ({ embedding: [0.1] })) };
		},
	});

	await client.embedDocuments(Array.from({ length: 20 }, (_, index) => `Document ${index}`));

	assert.deepEqual(batchSizes, [16, 4]);
});

test('EUrouterEmbeddingsClient strips new lines unless the option is turned off', async () => {
	const inputs = [];
	const request = async ({ body }) => {
		inputs.push(...body.input);
		return { data: [{ embedding: [0.1] }] };
	};

	await new EUrouterEmbeddingsClient({ model: 'bge-m3', request }).embedQuery('first\nline');
	await new EUrouterEmbeddingsClient({ model: 'bge-m3', stripNewLines: false, request }).embedQuery(
		'first\nline',
	);

	assert.deepEqual(inputs, ['first line', 'first\nline']);
});

test('A custom app title is sent only together with a custom app URL', () => {
	const headers = createEUrouterDefaultHeaders({ appTitle: 'Client portal' });

	assert.equal(headers['HTTP-Referer'], 'https://n8n.io');
	assert.equal(headers['X-EUrouter-Title'], 'n8n');
});

test('App attribution headers contain only characters that HTTP headers accept', () => {
	const headers = createEUrouterDefaultHeaders({
		appUrl: 'https://portal.example.com',
		appTitle: 'Asystent Łódź 助手',
	});

	assert.equal(headers['X-EUrouter-Title'], 'Asystent odz');
	assert.doesNotThrow(() => new Headers(headers));
});

test('An allowlist without a provider name is refused instead of ignored', () => {
	assert.throws(
		() => buildChatAdditionalParams({ routing: { only: ' , ' } }),
		/Only Use Providers has no provider name/,
	);
	assert.deepEqual(buildChatAdditionalParams({ routing: { only: '' } }), {});
});
