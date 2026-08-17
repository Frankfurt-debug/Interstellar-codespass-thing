self.__dynamic$config = {
	prefix: "/a/q/",
	// "xor" is reversible with a three line function, which puts the
	// destination in plain sight in the request path. "aes" is keyed and
	// salted, so the same URL does not even produce the same path twice.
	encoding: "aes",
	mode: "production",
	logLevel: 0,
	bare: {
		version: 2,
		path: "/ca/",
	},
	tab: {
		title: null,
		icon: null,
		ua: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.3",
	},
	assets: {
		prefix: "/assets/history/",
		files: {
			handler: "handler.js?v=2026-08-17",
			client: "client.js?v=2026-08-17",
			worker: "worker.js?v=2026-08-17",
			config: "config.js?v=2026-08-17",
			inject: "",
		},
	},
	block: [],
};
