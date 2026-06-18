const { sleep, createLogger, formatNumber, generateId, createProgressBar, formatTime } = require('../src/utils/helpers');

describe('sleep', () => {
    it('resolves after the specified delay', async () => {
        const start = Date.now();
        await sleep(50);
        const elapsed = Date.now() - start;
        expect(elapsed).toBeGreaterThanOrEqual(40);
    });
});

describe('createLogger', () => {
    let logger;

    beforeEach(() => {
        jest.spyOn(console, 'log').mockImplementation(() => {});
        jest.spyOn(console, 'error').mockImplementation(() => {});
        logger = createLogger('TestContext');
    });

    afterEach(() => {
        jest.restoreAllMocks();
    });

    it('info writes to console.log with a formatted message', () => {
        logger.info('hello');
        expect(console.log).toHaveBeenCalledTimes(1);
        const msg = console.log.mock.calls[0][1];
        expect(msg).toContain('[TestContext]');
        expect(msg).toContain('hello');
    });

    it('warn writes to console.log', () => {
        logger.warn('warning');
        expect(console.log).toHaveBeenCalledTimes(1);
        expect(console.log.mock.calls[0][1]).toContain('warning');
    });

    it('error writes to console.error', () => {
        logger.error('bad');
        expect(console.error).toHaveBeenCalledTimes(1);
        expect(console.error.mock.calls[0][1]).toContain('bad');
    });

    it('debug does not log when DEBUG_MODE is false', () => {
        logger.debug('hidden');
        expect(console.log).not.toHaveBeenCalled();
    });

    it('passes extra args through', () => {
        logger.info('msg', 'extra1', 'extra2');
        expect(console.log).toHaveBeenCalledWith(
            expect.any(String),
            expect.stringContaining('msg'),
            'extra1',
            'extra2'
        );
    });
});

describe('formatNumber', () => {
    it('adds commas to thousands', () => {
        expect(formatNumber(1000)).toBe('1,000');
        expect(formatNumber(1000000)).toBe('1,000,000');
    });

    it('leaves small numbers unchanged', () => {
        expect(formatNumber(0)).toBe('0');
        expect(formatNumber(999)).toBe('999');
    });

    it('handles negative numbers', () => {
        expect(formatNumber(-1500)).toBe('-1,500');
    });
});

describe('generateId', () => {
    it('returns a string', () => {
        expect(typeof generateId()).toBe('string');
    });

    it('returns unique values', () => {
        const ids = new Set(Array.from({ length: 50 }, () => generateId()));
        expect(ids.size).toBe(50);
    });

    it('has reasonable length', () => {
        const id = generateId();
        expect(id.length).toBeGreaterThanOrEqual(20);
    });
});

describe('createProgressBar', () => {
    it('returns all empty blocks at 0%', () => {
        expect(createProgressBar(0)).toBe('░░░░░░░░░░');
    });

    it('returns all filled blocks at 100%', () => {
        expect(createProgressBar(100)).toBe('██████████');
    });

    it('returns half filled at 50%', () => {
        expect(createProgressBar(50)).toBe('█████░░░░░');
    });

    it('respects custom size', () => {
        expect(createProgressBar(50, 20)).toBe('██████████░░░░░░░░░░');
    });

    it('handles 25%', () => {
        expect(createProgressBar(25, 4)).toBe('█░░░');
    });
});

describe('formatTime', () => {
    it('formats seconds only', () => {
        expect(formatTime(5000)).toBe('5s');
    });

    it('formats minutes and seconds', () => {
        expect(formatTime(65000)).toBe('1m 5s');
    });

    it('formats hours, minutes, and seconds', () => {
        expect(formatTime(3661000)).toBe('1h 1m 1s');
    });

    it('returns 0s for zero milliseconds', () => {
        expect(formatTime(0)).toBe('0s');
    });

    it('omits zero components in the middle', () => {
        expect(formatTime(3600000)).toBe('1h');
    });

    it('handles hours with seconds but no minutes', () => {
        expect(formatTime(3605000)).toBe('1h 5s');
    });
});
