import { createClient, SupabaseClient } from '@supabase/supabase-js'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || ''
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || ''

export const supabase: SupabaseClient = supabaseUrl && supabaseAnonKey 
  ? createClient(supabaseUrl, supabaseAnonKey)
  : null as any

export type Message = {
  id: string
  user_id: string
  channel_id: string
  content: string
  created_at: string
  profiles?: {
    username: string
  }
}

export type DailyArchive = {
  id: string
  channel_id: string
  archive_date: string
  summary: string
  key_points: string[]
  message_count: number
}
