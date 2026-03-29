import { createClient } from '@/lib/supabase/server'
import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'

const announcementSchema = z.object({
  title: z.string().min(1),
  content: z.string().min(1),
  category: z.enum(['general', 'prayer', 'event', 'urgent', 'community', 'education']).default('general'),
  is_pinned: z.boolean().optional().default(false),
  publish_date: z.string().optional(),
  expiry_date: z.string().optional(),
})

// GET /api/announcements?mosque_id=xxx
export async function GET(request: NextRequest) {
  const supabase = await createClient()
  const { searchParams } = new URL(request.url)
  const mosque_id = searchParams.get('mosque_id')

  let query = supabase
    .from('announcements')
    .select('*, profiles(full_name)')
    .eq('is_active', true)
    .order('is_pinned', { ascending: false })
    .order('created_at', { ascending: false })

  if (mosque_id) query = query.eq('mosque_id', mosque_id)

  const { data, error } = await query
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ data })
}

// POST — admin or imam only
export async function POST(request: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { data: profile } = await supabase
    .from('profiles').select('role, mosque_id').eq('id', user.id).single()

  if (!profile || !['admin', 'imam', 'super_admin'].includes(profile.role)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const body = await request.json()
  const parsed = announcementSchema.safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 })

  const mosque_id = body.mosque_id ?? profile.mosque_id
  if (!mosque_id) return NextResponse.json({ error: 'mosque_id required' }, { status: 400 })

  if (profile.role !== 'super_admin' && mosque_id !== profile.mosque_id) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const { data, error } = await supabase
    .from('announcements')
    .insert({ ...parsed.data, mosque_id, author_id: user.id })
    .select()
    .single()

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ data }, { status: 201 })
}

// PATCH /api/announcements?id=xxx
export async function PATCH(request: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { data: profile } = await supabase
    .from('profiles').select('role, mosque_id').eq('id', user.id).single()

  if (!profile || !['admin', 'imam', 'super_admin'].includes(profile.role)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const { searchParams } = new URL(request.url)
  const id = searchParams.get('id')
  if (!id) return NextResponse.json({ error: 'id required' }, { status: 400 })

  const { data: existing } = await supabase
    .from('announcements').select('mosque_id').eq('id', id).single()

  if (!existing) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  if (profile.role !== 'super_admin' && existing.mosque_id !== profile.mosque_id) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const body = await request.json()
  const { data, error } = await supabase
    .from('announcements').update(body).eq('id', id).select().single()

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ data })
}

// DELETE /api/announcements?id=xxx
export async function DELETE(request: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { data: profile } = await supabase
    .from('profiles').select('role, mosque_id').eq('id', user.id).single()

  if (!profile || !['admin', 'imam', 'super_admin'].includes(profile.role)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const { searchParams } = new URL(request.url)
  const id = searchParams.get('id')
  if (!id) return NextResponse.json({ error: 'id required' }, { status: 400 })

  const { data: existing } = await supabase
    .from('announcements').select('mosque_id').eq('id', id).single()

  if (!existing) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  if (profile.role !== 'super_admin' && existing.mosque_id !== profile.mosque_id) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const { error } = await supabase.from('announcements').delete().eq('id', id)
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ success: true })
}
