jest.spyOn(console, 'log').mockImplementation(() => {});
jest.spyOn(console, 'error').mockImplementation(() => {});

let LanguageManager;

beforeEach(() => {
    jest.resetModules();
    LanguageManager = require('../src/models/LanguageManager');
});

describe('LanguageManager initialization', () => {
    it('loads en and ar locales on construction', () => {
        const langs = LanguageManager.getAllLanguages();
        expect(langs).toHaveProperty('en');
        expect(langs).toHaveProperty('ar');
    });

    it('sets default language to en initially', () => {
        expect(LanguageManager.getDefaultLanguageCode()).toBe('en');
    });

    it('each loaded language has a language.code field', () => {
        const langs = LanguageManager.getAllLanguages();
        for (const [code, data] of Object.entries(langs)) {
            expect(data.language.code).toBe(code);
        }
    });
});

describe('setDefaultLanguage', () => {
    it('changes the default language to a valid code', () => {
        LanguageManager.setDefaultLanguage('ar');
        expect(LanguageManager.getDefaultLanguageCode()).toBe('ar');
    });

    it('falls back to en for an invalid code', () => {
        LanguageManager.setDefaultLanguage('xx');
        expect(LanguageManager.getDefaultLanguageCode()).toBe('en');
    });
});

describe('getLanguage', () => {
    it('returns the language data for a given code', () => {
        const en = LanguageManager.getLanguage('en');
        expect(en.language.name).toBe('English');
    });

    it('returns default language when no code is passed', () => {
        LanguageManager.setDefaultLanguage('ar');
        const lang = LanguageManager.getLanguage();
        expect(lang.language.code).toBe('ar');
    });

    it('falls back to en for an unknown code', () => {
        const lang = LanguageManager.getLanguage('zz');
        expect(lang.language.code).toBe('en');
    });
});

describe('formatMessage', () => {
    it('replaces positional placeholders', () => {
        expect(LanguageManager.formatMessage('Hello {0}, you have {1} items', 'Alice', 5))
            .toBe('Hello Alice, you have 5 items');
    });

    it('returns empty string for null/undefined input', () => {
        expect(LanguageManager.formatMessage(null)).toBe('');
        expect(LanguageManager.formatMessage(undefined)).toBe('');
    });

    it('returns the original string when no args given', () => {
        expect(LanguageManager.formatMessage('no placeholders')).toBe('no placeholders');
    });

    it('replaces all occurrences of the same placeholder', () => {
        expect(LanguageManager.formatMessage('{0} and {0}', 'X')).toBe('X and X');
    });
});

describe('translate', () => {
    beforeEach(() => {
        LanguageManager.setDefaultLanguage('en');
    });

    it('resolves a dot-separated key to a value', () => {
        const result = LanguageManager.translate('language.name');
        expect(result).toBe('English');
    });

    it('returns the key itself when not found', () => {
        expect(LanguageManager.translate('nonexistent.key')).toBe('nonexistent.key');
    });

    it('substitutes args into the translated string', () => {
        const result = LanguageManager.translate('messages.messageTooLong', 2000, 2500);
        expect(result).toContain('2000');
        expect(result).toContain('2500');
    });

    it('falls back to en when key is missing in non-en language', () => {
        LanguageManager.setDefaultLanguage('ar');
        const arLang = LanguageManager.getLanguage('ar');
        // Temporarily remove a key from ar to test fallback
        const original = arLang.language.name;
        delete arLang.language.name;

        // translate should fall back to en
        const result = LanguageManager.translate('language.name');
        expect(result).toBe('English');

        arLang.language.name = original;
    });
});

describe('getValueFromPath', () => {
    it('retrieves nested values', () => {
        const obj = { a: { b: { c: 'deep' } } };
        expect(LanguageManager.getValueFromPath(obj, ['a', 'b', 'c'])).toBe('deep');
    });

    it('returns undefined for missing paths', () => {
        expect(LanguageManager.getValueFromPath({}, ['x', 'y'])).toBeUndefined();
    });

    it('returns undefined when a segment is null', () => {
        expect(LanguageManager.getValueFromPath({ a: null }, ['a', 'b'])).toBeUndefined();
    });
});

describe('loadDefaultLanguages fallback', () => {
    it('loads embedded defaults when filesystem locale loading fails', () => {
        jest.resetModules();

        jest.doMock('fs', () => ({
            readdirSync: () => { throw new Error('ENOENT'); },
            readFileSync: () => { throw new Error('ENOENT'); }
        }));

        const LM = require('../src/models/LanguageManager');
        const langs = LM.getAllLanguages();
        expect(langs).toHaveProperty('en');
        expect(langs).toHaveProperty('ar');

        jest.restoreAllMocks();
    });
});
