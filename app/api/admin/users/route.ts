import { createClient, createAdminClient } from '@/lib/supabase/server'
import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'

const updateUserSchema = z.object({
  role: z.enum(['super_admin', 'admin', 'shura', 'imam', 'member']).optional(),
  mosque_id: z.string().uuid().nullable().optional(),
  is_active: z.boolean().optional(),
  full_name: z.string().optional(),
})

async function requireSuperAdmin(supabase: Awaited<ReturnType<typeof createClient>>) {
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return null
  const { data: profile } = await supabase
    .from('profiles').select('role').eq('id', user.id).single()
  if (profile?.role !== 'super_admin') return null
  return user
}

// GET /api/admin/users — list all profiles
export async function GET(request: NextRequest) {
  const supabase = await createClient()
  const user = await requireSuperAdmin(supabase)
  if (!user) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const { searchParams } = new URL(request.url)
  const role = searchParams.get('role')
  const mosque_id = searchParams.get('mosque_id')

  let query = supabase
    .from('profiles')
    .select('*, mosques(name)')
    .order('created_at', { ascending: false })

  if (role) query = query.eq('role', role)
  if (mosque_id) query = query.eq('mosque_id', mosque_id)

  const { data, error } = await query
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ data })
}

// PATCH /api/admin/users?id=xxx — update user role/mosque
export async function PATCH(request: NextRequest) {
  const supabase = await createClient()
  const user = await requireSuperAdmin(supabase)
  if (!user) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const { searchParams } = new URL(request.url)
  const id = searchParams.get('id')
  if (!id) return NextResponse.json({ error: 'id required' }, { status: 400 })

  const body = await request.json()
  const parsed = updateUserSchema.safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 })

  // Prevent demoting yourself
  if (id === user.id && parsed.data.role && parsed.data.role !== 'super_admin') {
    return NextResponse.json({ error: 'Cannot change your own role' }, { status: 400 })
  }

  const { data, error } = await supabase
    .from('profiles').update(parsed.data).eq('id', id).select().single()

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ data })
}

// DELETE /api/admin/users?id=xxx — deactivate user (soft delete)
export async function DELETE(request: NextRequest) {
  const supabase = await createClient()
  const user = await requireSuperAdmin(supabase)
  if (!user) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const { searchParams } = new URL(request.url)
  const id = searchParams.get('id')
  if (!id) return NextResponse.json({ error: 'id required' }, { status: 400 })
  if (id === user.id) return NextResponse.json({ error: 'Cannot deactivate yourself' }, { status: 400 })

  // Soft delete: set is_active = false
  const { data, error } = await supabase
    .from('profiles').update({ is_active: false }).eq('id', id).select().single()

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ data })
}
