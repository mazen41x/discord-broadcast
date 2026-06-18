jest.spyOn(console, 'log').mockImplementation(() => {});
jest.spyOn(console, 'error').mockImplementation(() => {});

jest.mock('discord.js', () => ({
    MessageEmbed: class {
        constructor() { this.fields = []; }
        setColor() { return this; }
        setTitle() { return this; }
        setDescription() { return this; }
        addField() { return this; }
        addFields() { return this; }
        setFooter() { return this; }
        setTimestamp() { return this; }
    }
}));

let BroadcastManager;

beforeEach(() => {
    jest.resetModules();
    jest.doMock('discord.js', () => ({
        MessageEmbed: class {
            constructor() { this.fields = []; }
            setColor() { return this; }
            setTitle() { return this; }
            setDescription() { return this; }
            addField() { return this; }
            addFields() { return this; }
            setFooter() { return this; }
            setTimestamp() { return this; }
        }
    }));
    BroadcastManager = require('../src/models/BroadcastManager');
    BroadcastManager.clients = [];
    BroadcastManager.activeJobs = new Map();
    BroadcastManager.clientLoadMap = new Map();
});

function makeClient(id, tag) {
    return { user: { id, tag } };
}

describe('initialize', () => {
    it('stores valid clients and sets up the load map', async () => {
        const c1 = makeClient('1', 'Bot#1');
        const c2 = makeClient('2', 'Bot#2');

        await BroadcastManager.initialize([c1, c2]);

        expect(BroadcastManager.clients).toHaveLength(2);
        expect(BroadcastManager.clientLoadMap.get('1')).toBe(0);
        expect(BroadcastManager.clientLoadMap.get('2')).toBe(0);
    });

    it('skips null/invalid clients', async () => {
        const c1 = makeClient('1', 'Bot#1');
        await BroadcastManager.initialize([null, c1, { user: null }]);
        expect(BroadcastManager.clients).toHaveLength(1);
    });

    it('verifies guild access when guildId is configured', async () => {
        const fetchMock = jest.fn().mockResolvedValue({});
        const c1 = { user: { id: '1', tag: 'Bot#1' }, guilds: { fetch: fetchMock } };

        await BroadcastManager.initialize([c1]);

        expect(fetchMock).toHaveBeenCalledWith(expect.any(String));
        expect(BroadcastManager.clients).toHaveLength(1);
    });

    it('still includes client when guild fetch fails', async () => {
        const fetchMock = jest.fn().mockRejectedValue(new Error('Not found'));
        const c1 = { user: { id: '1', tag: 'Bot#1' }, guilds: { fetch: fetchMock } };

        await BroadcastManager.initialize([c1]);

        expect(BroadcastManager.clients).toHaveLength(1);
    });

    it('returns the manager instance', async () => {
        const result = await BroadcastManager.initialize([makeClient('1', 'B#1')]);
        expect(result).toBe(BroadcastManager);
    });
});

describe('getLeastBusyClient', () => {
    it('returns the client with the lowest load', async () => {
        const c1 = makeClient('1', 'Bot#1');
        const c2 = makeClient('2', 'Bot#2');
        await BroadcastManager.initialize([c1, c2]);

        BroadcastManager.clientLoadMap.set('1', 5);
        BroadcastManager.clientLoadMap.set('2', 1);

        expect(BroadcastManager.getLeastBusyClient()).toBe(c2);
    });

    it('throws when no clients are available', () => {
        BroadcastManager.clients = [];
        expect(() => BroadcastManager.getLeastBusyClient()).toThrow('No clients available');
    });
});

describe('incrementLoad / decrementLoad', () => {
    it('increments the load counter', async () => {
        const c = makeClient('1', 'Bot#1');
        await BroadcastManager.initialize([c]);

        BroadcastManager.incrementLoad(c);
        expect(BroadcastManager.clientLoadMap.get('1')).toBe(1);

        BroadcastManager.incrementLoad(c);
        expect(BroadcastManager.clientLoadMap.get('1')).toBe(2);
    });

    it('decrements the load counter', async () => {
        const c = makeClient('1', 'Bot#1');
        await BroadcastManager.initialize([c]);

        BroadcastManager.clientLoadMap.set('1', 3);
        BroadcastManager.decrementLoad(c);
        expect(BroadcastManager.clientLoadMap.get('1')).toBe(2);
    });

    it('does not go below zero', async () => {
        const c = makeClient('1', 'Bot#1');
        await BroadcastManager.initialize([c]);

        BroadcastManager.clientLoadMap.set('1', 0);
        BroadcastManager.decrementLoad(c);
        expect(BroadcastManager.clientLoadMap.get('1')).toBe(0);
    });
});

describe('distributeMembers', () => {
    it('distributes members evenly across clients', () => {
        const members = [1, 2, 3, 4, 5, 6];
        const chunks = BroadcastManager.distributeMembers(members, 3);

        expect(chunks).toHaveLength(3);
        expect(chunks[0]).toEqual([1, 4]);
        expect(chunks[1]).toEqual([2, 5]);
        expect(chunks[2]).toEqual([3, 6]);
    });

    it('handles uneven distribution', () => {
        const members = [1, 2, 3, 4, 5];
        const chunks = BroadcastManager.distributeMembers(members, 2);

        expect(chunks[0]).toEqual([1, 3, 5]);
        expect(chunks[1]).toEqual([2, 4]);
    });

    it('returns a single chunk when clientCount is 0', () => {
        const members = [1, 2, 3];
        const chunks = BroadcastManager.distributeMembers(members, 0);

        expect(chunks).toHaveLength(1);
        expect(chunks[0]).toEqual([1, 2, 3]);
    });

    it('handles more clients than members', () => {
        const members = [1, 2];
        const chunks = BroadcastManager.distributeMembers(members, 5);

        expect(chunks).toHaveLength(5);
        expect(chunks[0]).toEqual([1]);
        expect(chunks[1]).toEqual([2]);
        expect(chunks[2]).toEqual([]);
        expect(chunks[3]).toEqual([]);
        expect(chunks[4]).toEqual([]);
    });

    it('handles empty members array', () => {
        const chunks = BroadcastManager.distributeMembers([], 3);
        expect(chunks).toHaveLength(3);
        chunks.forEach(chunk => expect(chunk).toEqual([]));
    });

    it('handles single client', () => {
        const members = [1, 2, 3];
        const chunks = BroadcastManager.distributeMembers(members, 1);

        expect(chunks).toHaveLength(1);
        expect(chunks[0]).toEqual([1, 2, 3]);
    });
});

describe('processMemberChunk', () => {
    it('marks all members as failed when client is null', async () => {
        const results = {
            failureCount: 0,
            failedMembers: [],
            processedCount: 0,
            successCount: 0,
            totalMembers: 2,
            startTime: Date.now(),
            lastUIUpdate: Date.now()
        };

        await BroadcastManager.processMemberChunk({
            client: null,
            members: [{ id: 'u1' }, { id: 'u2' }],
            message: 'hi',
            results,
            interaction: { editReply: jest.fn() },
            lang: 'en',
            languages: {}
        });

        expect(results.failureCount).toBe(2);
        expect(results.processedCount).toBe(2);
        expect(results.failedMembers).toEqual(['<@u1>', '<@u2>']);
    });
});

describe('startBroadcast', () => {
    it('returns null when no valid clients are available', async () => {
        BroadcastManager.clients = [];

        const result = await BroadcastManager.startBroadcast({
            interaction: { editReply: jest.fn() },
            members: new Map([['1', { id: '1' }]]),
            message: 'test',
            lang: 'en',
            languages: { en: require('../src/locales/en.json') }
        });

        expect(result).toBeNull();
    });
});

describe('createReportEmbed', () => {
    it('creates an embed with results summary', () => {
        const c = makeClient('1', 'Bot#1');
        BroadcastManager.clients = [c];
        c.users = { cache: { get: () => null } };

        const languages = { en: require('../src/locales/en.json') };

        const results = {
            totalMembers: 10,
            successCount: 8,
            failureCount: 2,
            failedMembers: ['<@u1>', '<@u2>'],
            startTime: Date.now() - 5000
        };

        const embed = BroadcastManager.createReportEmbed(results, 'hello world', 'en', languages);
        expect(embed).toBeDefined();
    });

    it('handles empty failed members list', () => {
        const c = makeClient('1', 'Bot#1');
        BroadcastManager.clients = [c];

        const languages = { en: require('../src/locales/en.json') };

        const results = {
            totalMembers: 5,
            successCount: 5,
            failureCount: 0,
            failedMembers: [],
            startTime: Date.now() - 1000
        };

        const embed = BroadcastManager.createReportEmbed(results, 'msg', 'en', languages);
        expect(embed).toBeDefined();
    });

    it('truncates long messages in the report', () => {
        const c = makeClient('1', 'Bot#1');
        BroadcastManager.clients = [c];

        const languages = { en: require('../src/locales/en.json') };
        const longMsg = 'a'.repeat(300);

        const results = {
            totalMembers: 1,
            successCount: 1,
            failureCount: 0,
            failedMembers: [],
            startTime: Date.now()
        };

        const embed = BroadcastManager.createReportEmbed(results, longMsg, 'en', languages);
        expect(embed).toBeDefined();
    });

    it('handles many failed members across multiple fields', () => {
        const c = makeClient('1', 'Bot#1');
        BroadcastManager.clients = [c];
        c.users = { cache: { get: () => null } };

        const languages = { en: require('../src/locales/en.json') };

        const failedMembers = Array.from({ length: 200 }, (_, i) => `<@user${i}>`);

        const results = {
            totalMembers: 200,
            successCount: 0,
            failureCount: 200,
            failedMembers,
            startTime: Date.now()
        };

        const embed = BroadcastManager.createReportEmbed(results, 'msg', 'en', languages);
        expect(embed).toBeDefined();
    });
});
