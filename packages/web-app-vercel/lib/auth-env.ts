export function isTestAuthRuntime(): boolean {
    return process.env.AUTH_ENV === 'test' || process.env.NEXT_PUBLIC_AUTH_ENV === 'test'
}

export function getSupabaseUrl(): string | undefined {
    return process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL
}

export function getSupabaseServiceRoleKey(): string | undefined {
    return process.env.SUPABASE_SERVICE_ROLE_KEY
}

export function hasSupabaseRuntimeConfig(): boolean {
    return Boolean(getSupabaseUrl() && getSupabaseServiceRoleKey())
}

export function shouldUseLocalSupabaseFallback(): boolean {
    return isTestAuthRuntime() || !hasSupabaseRuntimeConfig()
}
