import { createClient } from '@/lib/supabase/server'
import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'

const mosqueSchema = z.object({
  name: z.string().min(1),
  address: z.string().min(1),
  city: z.string().min(1),
  state: z.string().min(1),
  country: z.string().default('US'),
  zip_code: z.string().optional(),
  latitude: z.number().optional(),
  longitude: z.number().optional(),
  phone: z.string().optional(),
  email: z.string().email().optional(),
  website: z.string().url().optional().or(z.literal('')),
  description: z.string().optional(),
  image_url: z.string().url().optional().or(z.literal('')),
  facilities: z.array(z.string()).optional().default([]),
  capacity: z.number().optional(),
  established_year: z.number().optional(),
})

// GET /api/mosques — public, only active mosques
export async function GET(request: NextRequest) {
  const supabase = await createClient()
  const { searchParams } = new URL(request.url)
  const city = searchParams.get('city')
  const verified = searchParams.get('verified')
  const { data: { user } } = await supabase.auth.getUser()

  // Non-admin users only see active mosques
  let query = supabase.from('mosques').select('*').order('name')

  const isPrivileged = user
    ? await supabase.from('profiles').select('role').eq('id', user.id).single()
      .then(r => ['super_admin', 'shura'].includes(r.data?.role ?? ''))
    : false

  if (!isPrivileged) query = query.eq('status', 'active')
  if (city) query = query.ilike('city', `%${city}%`)
  if (verified === 'true') query = query.eq('is_verified', true)

  const { data, error } = await query
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ data })
}

// POST /api/mosques — shura or super_admin only
export async function POST(request: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { data: profile } = await supabase
    .from('profiles').select('role').eq('id', user.id).single()

  if (!profile || !['shura', 'super_admin'].includes(profile.role)) {
    return NextResponse.json({ error: 'Forbidden: only Shura or Super Admin can create mosques' }, { status: 403 })
  }

  const body = await request.json()
  const parsed = mosqueSchema.safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 })

  const { data, error } = await supabase
    .from('mosques')
    .insert({ ...parsed.data, status: 'pending' })
    .select()
    .single()

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ data }, { status: 201 })
}

// PATCH /api/mosques?id=xxx — admin of that mosque or super_admin
export async function PATCH(request: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { data: profile } = await supabase
    .from('profiles').select('role, mosque_id').eq('id', user.id).single()

  if (!profile || !['admin', 'shura', 'super_admin'].includes(profile.role)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const { searchParams } = new URL(request.url)
  const id = searchParams.get('id')
  if (!id) return NextResponse.json({ error: 'id required' }, { status: 400 })

  // Admin can only update their own mosque
  if (profile.role === 'admin' && id !== profile.mosque_id) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const body = await request.json()

  // Only super_admin can change status or is_verified
  if (profile.role !== 'super_admin') {
    delete body.status
    delete body.is_verified
    delete body.admin_id
  }

  const { data, error } = await supabase
    .from('mosques').update(body).eq('id', id).select().single()

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ data })
}

// DELETE /api/mosques?id=xxx — super_admin only
export async function DELETE(request: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { data: profile } = await supabase
    .from('profiles').select('role').eq('id', user.id).single()

  if (profile?.role !== 'super_admin') {
    return NextResponse.json({ error: 'Forbidden: only Super Admin can delete mosques' }, { status: 403 })
  }

  const { searchParams } = new URL(request.url)
  const id = searchParams.get('id')
  if (!id) return NextResponse.json({ error: 'id required' }, { status: 400 })

  // Soft delete: set status to suspended
  const { data, error } = await supabase
    .from('mosques').update({ status: 'suspended' }).eq('id', id).select().single()

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ data })
}
