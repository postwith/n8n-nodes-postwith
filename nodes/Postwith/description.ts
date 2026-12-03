import type { INodeProperties } from 'n8n-workflow';

// The fields n8n shows for each resource and operation. Imports types only, so the tests load it as it is.

const postId = (operation: string): INodeProperties => ({
	displayName: 'Post ID',
	name: 'postId',
	type: 'string',
	required: true,
	default: '',
	placeholder: 'e.g. 3f0e5f8a-1c2b-4d3e-8f9a-0b1c2d3e4f5a',
	description: 'The postId Postwith gave when the post was made',
	displayOptions: { show: { resource: ['post'], operation: [operation] } },
});

export const properties: INodeProperties[] = [
	{
		displayName: 'Resource',
		name: 'resource',
		type: 'options',
		noDataExpression: true,
		options: [
			{ name: 'Account', value: 'account' },
			{ name: 'Media', value: 'media' },
			{ name: 'Post', value: 'post' },
		],
		default: 'post',
	},

	// Account
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: ['account'] } },
		options: [
			{
				name: 'Get Many',
				value: 'getAll',
				action: 'Get many accounts',
				description: 'List the social accounts connected to Postwith, with their followers',
			},
			{
				name: 'Get Pinterest Boards',
				value: 'getBoards',
				action: 'Get many boards',
				description: 'List the boards a Pinterest account can pin to',
			},
		],
		default: 'getAll',
	},
	{
		displayName: 'Pinterest Account Name or ID',
		name: 'accountId',
		type: 'options',
		typeOptions: { loadOptionsMethod: 'getAccounts' },
		required: true,
		default: '',
		description:
			'Choose from the list, or specify an ID using an <a href="https://docs.n8n.io/code/expressions/">expression</a>',
		displayOptions: { show: { resource: ['account'], operation: ['getBoards'] } },
	},

	// Media
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: ['media'] } },
		options: [
			{
				name: 'Add From Link',
				value: 'addFromLink',
				action: 'Add a photo or video from a link',
				description: 'Add one photo (JPEG, PNG or WebP, up to 20 MB) or MP4 video (up to 50 MB) from a public https link',
			},
		],
		default: 'addFromLink',
	},
	{
		displayName: 'Link',
		name: 'url',
		type: 'string',
		required: true,
		default: '',
		placeholder: 'https://example.com/photo.jpg',
		description: 'A public https link straight to the photo or video file',
		displayOptions: { show: { resource: ['media'], operation: ['addFromLink'] } },
	},

	// Post
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: ['post'] } },
		options: [
			{
				name: 'Cancel',
				value: 'cancel',
				action: 'Cancel a scheduled post',
				description: 'Stop a post that has not gone out yet',
			},
			{
				name: 'Create',
				value: 'create',
				action: 'Create a post',
				description: 'Make a post with a version for each account, and schedule it',
			},
			{
				name: 'Get',
				value: 'get',
				action: 'Get a post',
				description: 'See a post, each version and how each network took it, with links once it is out',
			},
			{
				name: 'Schedule',
				value: 'schedule',
				action: 'Schedule a draft',
				description: 'Send a draft out at its time',
			},
		],
		default: 'create',
	},
	{
		displayName: 'Account Names or IDs',
		name: 'accountIds',
		type: 'multiOptions',
		typeOptions: { loadOptionsMethod: 'getAccounts' },
		required: true,
		default: [],
		description:
			'The accounts to post to. Choose from the list, or specify IDs using an <a href="https://docs.n8n.io/code/expressions/">expression</a>.',
		displayOptions: { show: { resource: ['post'], operation: ['create'] } },
	},
	{
		displayName: 'Caption',
		name: 'caption',
		type: 'string',
		typeOptions: { rows: 4 },
		required: true,
		default: '',
		description: 'Up to 2,200 characters, or 3,000 when every account is on LinkedIn. Postwith fits it to each network.',
		displayOptions: { show: { resource: ['post'], operation: ['create'] } },
	},
	{
		displayName: 'Media',
		name: 'mediaSource',
		type: 'options',
		options: [
			{
				name: 'From Links',
				value: 'links',
				description: 'Public https links to photos or a video, added to Postwith first',
			},
			{
				name: 'Already in Postwith',
				value: 'ids',
				description: 'Media IDs from Postwith, such as from Add From Link',
			},
			{
				name: 'None (Text Only)',
				value: 'none',
				description: 'Text on its own, for Threads and LinkedIn',
			},
		],
		default: 'links',
		displayOptions: { show: { resource: ['post'], operation: ['create'] } },
	},
	{
		displayName: 'Media Links',
		name: 'mediaLinks',
		type: 'string',
		typeOptions: { rows: 3 },
		default: '',
		placeholder: 'https://example.com/photo-1.jpg',
		description:
			'One video, or up to 10 photos in the order they show, one link per line or separated by commas. Several photos make a carousel.',
		displayOptions: { show: { resource: ['post'], operation: ['create'], mediaSource: ['links'] } },
	},
	{
		displayName: 'Media IDs',
		name: 'mediaIds',
		type: 'string',
		default: '',
		description: 'One video, or up to 10 photos, in order, separated by commas',
		displayOptions: { show: { resource: ['post'], operation: ['create'], mediaSource: ['ids'] } },
	},
	{
		displayName: 'When',
		name: 'when',
		type: 'options',
		options: [
			{ name: 'Now', value: 'now', description: 'Goes out within a minute' },
			{ name: 'At a Date and Time', value: 'later' },
		],
		default: 'later',
		displayOptions: { show: { resource: ['post'], operation: ['create'] } },
	},
	{
		displayName: 'Date and Time',
		name: 'dateTime',
		type: 'dateTime',
		default: '',
		description: "In the workflow's time zone, up to a year ahead",
		displayOptions: { show: { resource: ['post'], operation: ['create'], when: ['later'] } },
	},
	{
		displayName: 'Schedule It',
		name: 'schedule',
		type: 'boolean',
		default: true,
		description:
			'Whether to schedule the post right away. Turn it off to keep a draft you check in Postwith first, then use Schedule.',
		displayOptions: { show: { resource: ['post'], operation: ['create'] } },
	},
	{
		displayName: 'Options',
		name: 'options',
		type: 'collection',
		placeholder: 'Add Option',
		default: {},
		displayOptions: { show: { resource: ['post'], operation: ['create'] } },
		options: [
			{
				displayName: 'Alt Text',
				name: 'altText',
				type: 'string',
				default: '',
				description: 'Describes the image for people using screen readers',
			},
			{
				displayName: 'Campaign',
				name: 'campaign',
				type: 'string',
				default: '',
				description: "Kept on record in Postwith (never posted), so you can see later which campaigns worked",
			},
			{
				displayName: 'LinkedIn: Who Can See It',
				name: 'linkedinWhoCanSee',
				type: 'options',
				options: [
					{ name: 'Anyone', value: 'anyone' },
					{ name: 'Connections Only', value: 'connections' },
				],
				default: 'anyone',
			},
			{
				displayName: 'Made With AI',
				name: 'aiGenerated',
				type: 'boolean',
				default: false,
				description: 'Whether Instagram and TikTok show the post as made with AI',
			},
			{
				displayName: 'Name',
				name: 'name',
				type: 'string',
				default: '',
				description: 'A short name only you see in Postwith',
			},
			{
				displayName: 'Pinterest Boards',
				name: 'pinterestBoards',
				type: 'fixedCollection',
				typeOptions: { multipleValues: true },
				default: {},
				description: 'A board for each Pinterest account chosen. Get them with Account › Get Pinterest Boards.',
				options: [
					{
						displayName: 'Board',
						name: 'board',
						values: [
							{
								displayName: 'Pinterest Account ID',
								name: 'accountId',
								type: 'string',
								default: '',
							},
							{
								displayName: 'Board ID',
								name: 'boardId',
								type: 'string',
								default: '',
							},
						],
					},
				],
			},
			{
				displayName: 'Pinterest Link',
				name: 'pinterestLink',
				type: 'string',
				default: '',
				description: 'Where the Pin leads',
			},
			{
				displayName: 'Series',
				name: 'series',
				type: 'string',
				default: '',
				description: 'Kept on record in Postwith (never posted), so you can compare series later',
			},
			{
				displayName: 'TikTok: Allow Comments',
				name: 'tiktokAllowComments',
				type: 'boolean',
				default: false,
				description: 'Whether people can comment on a post that goes straight to TikTok',
			},
			{
				displayName: 'TikTok: How It Posts',
				name: 'tiktokPostMode',
				type: 'options',
				options: [
					{
						name: 'Send to TikTok Inbox',
						value: 'inbox',
						description: 'A draft in the TikTok app that you finish and post there',
					},
					{
						name: 'Post Directly',
						value: 'direct',
						description: 'Needs Who Can View',
					},
				],
				default: 'inbox',
			},
			{
				displayName: 'TikTok: Who Can View',
				name: 'tiktokWhoCanView',
				type: 'options',
				options: [
					{ name: 'Everyone', value: 'everyone' },
					{ name: 'Followers', value: 'followers' },
					{ name: 'Friends', value: 'friends' },
					{ name: 'Only Me', value: 'only_me' },
				],
				default: 'everyone',
			},
			{
				displayName: 'Title',
				name: 'title',
				type: 'string',
				default: '',
				description: "Required for YouTube (the video's title). Also the Pin's title, and a TikTok photo post's.",
			},
			{
				displayName: 'Topic',
				name: 'topic',
				type: 'string',
				default: '',
				description: 'Kept on record in Postwith (never posted), so you can see later which topics worked',
			},
			{
				displayName: 'YouTube: Made for Kids',
				name: 'youtubeMadeForKids',
				type: 'boolean',
				default: false,
				description: 'Whether the video is made for kids. Your own answer, as YouTube asks for it.',
			},
			{
				displayName: 'YouTube: Who Can Watch',
				name: 'youtubeWhoCanWatch',
				type: 'options',
				options: [
					{ name: 'Private', value: 'private' },
					{ name: 'Public', value: 'public' },
					{ name: 'Unlisted', value: 'unlisted' },
				],
				default: 'public',
				description: 'Required when a YouTube channel is chosen',
			},
		],
	},
	postId('schedule'),
	postId('get'),
	postId('cancel'),
];
