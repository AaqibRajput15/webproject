import { createClient } from '@/lib/supabase/server'
import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'

const eventSchema = z.object({
  title: z.string().min(1),
  description: z.string().optional(),
  category: z.string(),
  start_date: z.string(),
  end_date: z.string().optional(),
  start_time: z.string().optional(),
  end_time: z.string().optional(),
  location: z.string().optional(),
  speaker: z.string().optional(),
  max_attendees: z.number().optional(),
  image_url: z.string().url().optional(),
})

// GET /api/events?mosque_id=xxx
export async function GET(request: NextRequest) {
  const supabase = await createClient()
  const { searchParams } = new URL(request.url)
  const mosque_id = searchParams.get('mosque_id')

  let query = supabase
    .from('events')
    .select('*, mosques(name, city)')
    .eq('is_active', true)
    .order('start_date', { ascending: true })

  if (mosque_id) query = query.eq('mosque_id', mosque_id)

  const { data, error } = await query

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ data })
}

// POST /api/events — admin/imam only
export async function POST(request: NextRequest) {
  const supabase = await createClient()

  // Verify user is authenticated
  const { data: { user }, error: authError } = await supabase.auth.getUser()
  if (authError || !user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  // Verify user role (server-side — never trust client)
  const { data: profile } = await supabase
    .from('profiles')
    .select('role, mosque_id')
    .eq('id', user.id)
    .single()

  if (!profile || !['admin', 'imam', 'super_admin'].includes(profile.role)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const body = await request.json()
  const parsed = eventSchema.safeParse(body)

  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 })
  }

  const mosque_id = body.mosque_id ?? profile.mosque_id
  if (!mosque_id) {
    return NextResponse.json({ error: 'mosque_id required' }, { status: 400 })
  }

  // Super admin can create for any mosque; others only their own
  if (profile.role !== 'super_admin' && mosque_id !== profile.mosque_id) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const { data, error } = await supabase
    .from('events')
    .insert({ ...parsed.data, mosque_id, created_by: user.id })
    .select()
    .single()

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ data }, { status: 201 })
}
