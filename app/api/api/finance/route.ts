import { createClient } from '@/lib/supabase/server'
import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'

const financeSchema = z.object({
  type: z.enum(['donation', 'expense']),
  category: z.string().min(1),
  amount: z.number().positive(),
  description: z.string().optional(),
  date: z.string(),
  donor_name: z.string().optional(),
  is_anonymous: z.boolean().optional().default(false),
  receipt_number: z.string().optional(),
})

// GET /api/finance?mosque_id=xxx
export async function GET(request: NextRequest) {
  const supabase = await createClient()
  const { data: { user }, error: authError } = await supabase.auth.getUser()
  if (authError || !user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { data: profile } = await supabase
    .from('profiles')
    .select('role, mosque_id')
    .eq('id', user.id)
    .single()

  if (!profile || !['admin', 'shura', 'super_admin'].includes(profile.role)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const { searchParams } = new URL(request.url)
  const mosque_id = searchParams.get('mosque_id') ?? profile.mosque_id

  // Admin can only see their mosque; shura can see any
  if (profile.role === 'admin' && mosque_id !== profile.mosque_id) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const { data, error } = await supabase
    .from('finance_records')
    .select('*')
    .eq('mosque_id', mosque_id)
    .order('date', { ascending: false })

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ data })
}

// POST /api/finance — admin only
export async function POST(request: NextRequest) {
  const supabase = await createClient()
  const { data: { user }, error: authError } = await supabase.auth.getUser()
  if (authError || !user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { data: profile } = await supabase
    .from('profiles')
    .select('role, mosque_id')
    .eq('id', user.id)
    .single()

  if (!profile || !['admin', 'super_admin'].includes(profile.role)) {
    return NextResponse.json({ error: 'Forbidden: only admins can record finance' }, { status: 403 })
  }

  const body = await request.json()
  const parsed = financeSchema.safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 })

  const mosque_id = body.mosque_id ?? profile.mosque_id
  if (!mosque_id) return NextResponse.json({ error: 'mosque_id required' }, { status: 400 })

  if (profile.role !== 'super_admin' && mosque_id !== profile.mosque_id) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const { data, error } = await supabase
    .from('finance_records')
    .insert({ ...parsed.data, mosque_id, created_by: user.id })
    .select()
    .single()

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ data }, { status: 201 })
}

// DELETE /api/finance?id=xxx — admin only
export async function DELETE(request: NextRequest) {
  const supabase = await createClient()
  const { data: { user }, error: authError } = await supabase.auth.getUser()
  if (authError || !user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { data: profile } = await supabase
    .from('profiles')
    .select('role, mosque_id')
    .eq('id', user.id)
    .single()

  if (!profile || !['admin', 'super_admin'].includes(profile.role)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const { searchParams } = new URL(request.url)
  const id = searchParams.get('id')
  if (!id) return NextResponse.json({ error: 'id required' }, { status: 400 })

  // Verify the record belongs to the admin's mosque
  const { data: record } = await supabase
    .from('finance_records')
    .select('mosque_id')
    .eq('id', id)
    .single()

  if (!record) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  if (profile.role !== 'super_admin' && record.mosque_id !== profile.mosque_id) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const { error } = await supabase.from('finance_records').delete().eq('id', id)
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ success: true })
}
