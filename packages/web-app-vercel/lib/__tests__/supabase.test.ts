const createClientMock = jest.fn(() => ({ from: jest.fn() }));

jest.mock('@supabase/supabase-js', () => ({
  createClient: (...args: unknown[]) => createClientMock(...args),
}));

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

describe('supabase client environment guard', () => {
  beforeEach(() => {
    jest.resetModules();
    createClientMock.mockClear();
    restoreEnv();
    delete process.env.NEXT_PHASE;
    delete process.env.AUTH_ENV;
    delete process.env.NEXT_PUBLIC_AUTH_ENV;
    delete process.env.SUPABASE_URL;
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  });

  afterAll(() => {
    restoreEnv();
  });

  it('requires Supabase configuration in normal production runtime', () => {
    process.env.NODE_ENV = 'production';

    expect(() => jest.isolateModules(() => require('../supabase'))).toThrow(
      'Missing required Supabase environment variables in production',
    );
    expect(createClientMock).not.toHaveBeenCalled();
  });

  it('rejects anon key alone without service role key in production runtime', () => {
    process.env.NODE_ENV = 'production';
    process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://example-project.supabase.co';
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'anon-key';

    expect(() => jest.isolateModules(() => require('../supabase'))).toThrow(
      'Missing required Supabase environment variables in production',
    );
    expect(createClientMock).not.toHaveBeenCalled();
  });

  it('allows production runtime without Supabase config when auth test mode is active', () => {
    process.env.NODE_ENV = 'production';
    process.env.AUTH_ENV = 'test';

    jest.isolateModules(() => require('../supabase'));

    expect(createClientMock).toHaveBeenCalledWith(
      'https://example.supabase.co',
      'build-time-placeholder-service-role-key',
      EXPECTED_SERVER_CLIENT_OPTIONS,
    );
  });

  it('allows production runtime without Supabase config when public auth test mode is active', () => {
    process.env.NODE_ENV = 'production';
    process.env.NEXT_PUBLIC_AUTH_ENV = 'test';

    jest.isolateModules(() => require('../supabase'));

    expect(createClientMock).toHaveBeenCalledWith(
      'https://example.supabase.co',
      'build-time-placeholder-service-role-key',
      EXPECTED_SERVER_CLIENT_OPTIONS,
    );
  });

  it('uses configured Supabase service role credentials in production runtime', () => {
    process.env.NODE_ENV = 'production';
    process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://example-project.supabase.co';
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'service-role-key';

    jest.isolateModules(() => require('../supabase'));

    expect(createClientMock).toHaveBeenCalledWith(
      'https://example-project.supabase.co',
      'service-role-key',
      EXPECTED_SERVER_CLIENT_OPTIONS,
    );
  });

  it('prefers SUPABASE_URL when both server and public URLs are configured', () => {
    process.env.NODE_ENV = 'production';
    process.env.SUPABASE_URL = 'https://server-project.supabase.co';
    process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://public-project.supabase.co';
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'service-role-key';

    jest.isolateModules(() => require('../supabase'));

    expect(createClientMock).toHaveBeenCalledWith(
      'https://server-project.supabase.co',
      'service-role-key',
      EXPECTED_SERVER_CLIENT_OPTIONS,
    );
  });
});
