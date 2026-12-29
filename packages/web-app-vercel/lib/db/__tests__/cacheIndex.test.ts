const mockSingle = jest.fn();
const mockRpc = jest.fn();
const mockCreateClient = jest.fn(() => ({
    from: jest.fn(() => ({
        select: jest.fn().mockReturnThis(),
        eq: jest.fn().mockReturnThis(),
        single: mockSingle,
    })),
    rpc: mockRpc,
}));

jest.mock('@supabase/supabase-js', () => ({
    createClient: (...args: unknown[]) => mockCreateClient(...args),
}));

import {
    isCachedInIndex,
    getCacheIndex,
    addCachedChunk,
    removeCachedChunk,
    updateCompletedPlayback,
    CacheIndex,
} from '../cacheIndex';

const ORIGINAL_ENV = { ...process.env };
const EXPECTED_SERVER_CLIENT_OPTIONS = {
    auth: {
        autoRefreshToken: false,
        persistSession: false,
    },
};

function restoreEnv() {
    for (const key of Object.keys(process.env)) {
        delete process.env[key];
    }
    Object.assign(process.env, ORIGINAL_ENV);
}

describe('isCachedInIndex', () => {
    const createCacheIndex = (cached_chunks: string[] | null = []): CacheIndex => ({
        article_url: 'https://example.com',
        voice: 'en-US-Standard-A',
        cached_chunks: cached_chunks as string[], // Type assertion needed if we test null, but we'll cast at the call site if needed to avoid TS errors
        completed_playback: false,
        read_count: 0,
        last_accessed: new Date().toISOString(),
    });

    it('returns false if index is null', () => {
        expect(isCachedInIndex(null, 'someHash')).toBe(false);
    });

    it('returns false if textHash is not in cached_chunks', () => {
        const mockIndex = createCacheIndex(['hash1', 'hash2']);
        expect(isCachedInIndex(mockIndex, 'hash3')).toBe(false);
    });

    it('returns true if textHash is in cached_chunks', () => {
        const mockIndex = createCacheIndex(['hash1', 'hash2', 'hash3']);
        expect(isCachedInIndex(mockIndex, 'hash2')).toBe(true);
    });

    it('returns false if cached_chunks is empty', () => {
        const mockIndex = createCacheIndex([]);
        expect(isCachedInIndex(mockIndex, 'hash1')).toBe(false);
    });

    it('returns false if cached_chunks is null', () => {
        // Construct it without the helper since the helper enforces string[] via the CacheIndex type
        const mockIndex = {
            article_url: 'https://example.com',
            voice: 'en-US-Standard-A',
            cached_chunks: null,
            completed_playback: false,
            read_count: 0,
            last_accessed: new Date().toISOString(),
        } as unknown as CacheIndex;
        expect(isCachedInIndex(mockIndex, 'hash1')).toBe(false);
    });

    it('returns false if cached_chunks is undefined', () => {
        const mockIndex = {
            article_url: 'https://example.com',
            voice: 'en-US-Standard-A',
            cached_chunks: undefined,
            completed_playback: false,
            read_count: 0,
            last_accessed: new Date().toISOString(),
        } as unknown as CacheIndex;
        expect(isCachedInIndex(mockIndex, 'hash1')).toBe(false);
    });
});

describe('cacheIndex server Supabase client', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        restoreEnv();
        delete process.env.SUPABASE_URL;
        delete process.env.NEXT_PUBLIC_SUPABASE_URL;
        delete process.env.SUPABASE_SERVICE_ROLE_KEY;
        delete process.env.SUPABASE_ANON_KEY;
        delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    });

    afterAll(() => {
        restoreEnv();
    });

    it('throws when only anon keys are configured without SUPABASE_SERVICE_ROLE_KEY', async () => {
        process.env.SUPABASE_URL = 'https://example.supabase.co';
        process.env.SUPABASE_ANON_KEY = 'anon-key';
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'public-anon-key';

        await expect(getCacheIndex('https://example.com/post', 'ja-JP-Standard-B')).rejects.toThrow(
            'Missing Supabase environment variables',
        );
        expect(mockCreateClient).not.toHaveBeenCalled();
    });

    it('uses SUPABASE_SERVICE_ROLE_KEY for getCacheIndex', async () => {
        process.env.SUPABASE_URL = 'https://example.supabase.co';
        process.env.SUPABASE_SERVICE_ROLE_KEY = 'service-role-key';
        const row: CacheIndex = {
            article_url: 'https://example.com/post',
            voice: 'ja-JP-Standard-B',
            cached_chunks: ['hash-1'],
            completed_playback: false,
            read_count: 1,
            last_accessed: new Date().toISOString(),
        };
        mockSingle.mockResolvedValueOnce({ data: row, error: null });

        const result = await getCacheIndex(row.article_url, row.voice);

        expect(mockCreateClient).toHaveBeenCalledWith(
            'https://example.supabase.co',
            'service-role-key',
            EXPECTED_SERVER_CLIENT_OPTIONS,
        );
        expect(result).toEqual(row);
    });

    it('uses SUPABASE_SERVICE_ROLE_KEY for RPC mutations', async () => {
        process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://public.supabase.co';
        process.env.SUPABASE_SERVICE_ROLE_KEY = 'service-role-key';
        mockRpc.mockResolvedValue({ error: null });

        await addCachedChunk('https://example.com/post', 'ja-JP-Standard-B', 'hash-1');
        await removeCachedChunk('https://example.com/post', 'ja-JP-Standard-B', 'hash-1');
        await updateCompletedPlayback('https://example.com/post', 'ja-JP-Standard-B', true);

        expect(mockCreateClient).toHaveBeenCalledTimes(3);
        expect(mockCreateClient).toHaveBeenCalledWith(
            'https://public.supabase.co',
            'service-role-key',
            EXPECTED_SERVER_CLIENT_OPTIONS,
        );
        expect(mockRpc).toHaveBeenCalledWith('add_cached_chunk', {
            p_article_url: 'https://example.com/post',
            p_voice: 'ja-JP-Standard-B',
            p_text_hash: 'hash-1',
        });
        expect(mockRpc).toHaveBeenCalledWith('remove_cached_chunk', {
            p_article_url: 'https://example.com/post',
            p_voice: 'ja-JP-Standard-B',
            p_text_hash: 'hash-1',
        });
        expect(mockRpc).toHaveBeenCalledWith('update_completed_playback', {
            p_article_url: 'https://example.com/post',
            p_voice: 'ja-JP-Standard-B',
            p_completed: true,
        });
    });
});