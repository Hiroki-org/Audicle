import { createClient } from '@supabase/supabase-js'
import {
    getSupabaseServiceRoleKey,
    getSupabaseUrl,
    hasSupabaseRuntimeConfig,
    isTestAuthRuntime,
} from './auth-env'

const isProductionBuildPhase = process.env.NEXT_PHASE === 'phase-production-build'
const isProductionRuntime = process.env.NODE_ENV === 'production' && !isProductionBuildPhase
const hasSupabaseConfig = hasSupabaseRuntimeConfig()

if (isProductionRuntime && !isTestAuthRuntime() && !hasSupabaseConfig) {
    throw new Error('Missing required Supabase environment variables in production')
}

// These placeholders are only reachable during build/test/local development paths.
const buildTimeSupabaseUrl = 'https://example.supabase.co'
const buildTimeSupabaseServiceRoleKey = 'build-time-placeholder-service-role-key'

const supabaseUrl = getSupabaseUrl() || buildTimeSupabaseUrl
const supabaseServiceRoleKey = getSupabaseServiceRoleKey() || buildTimeSupabaseServiceRoleKey

if (!hasSupabaseConfig) {
    console.warn('Missing Supabase environment variables, using build/test/local development placeholder values.')
}

if (process.env.NODE_ENV === 'test' && supabaseUrl === buildTimeSupabaseUrl) {
    console.warn('WARNING: Using placeholder Supabase URL in test environment. API calls will fail.')
}

export const supabase = createClient(supabaseUrl, supabaseServiceRoleKey, {
    auth: {
        autoRefreshToken: false,
        persistSession: false,
    },
})
