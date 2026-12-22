import { createClient, type PostgrestError } from '@supabase/supabase-js'

export const database = () =>
  createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, { auth: { persistSession: false } })

export function must<T>(result: { data: T; error: PostgrestError | null }): NonNullable<T> {
  if (result.error) throw new Error(result.error.message)
  if (result.data === null) throw new Error('The database returned nothing.')
  return result.data as NonNullable<T>
}

export function check(result: { error: PostgrestError | null }): void {
  if (result.error) throw new Error(result.error.message)
}
