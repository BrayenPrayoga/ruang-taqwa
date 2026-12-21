import { NextResponse } from 'next/server';
import { getSupabaseAdmin, requireSuperadmin } from '@/lib/supabase/server';

async function adminClient() {
  await requireSuperadmin();
  if (
    !process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_SERVICE_ROLE_KEY === process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    process.env.SUPABASE_SERVICE_ROLE_KEY.startsWith('sb_publishable_')
  ) {
    throw new Error(
      'SUPABASE_SERVICE_ROLE_KEY belum benar. Gunakan service_role / secret key dari Supabase Dashboard, bukan publishable atau anon key.',
    );
  }
  const admin = getSupabaseAdmin();
  if (!admin) throw new Error('SUPABASE_SERVICE_ROLE_KEY belum dikonfigurasi.');
  return admin;
}

export async function GET() {
  try {
    const admin = await adminClient();
    const { data, error } = await admin.from('profiles').select('id,email,name,role,city,created_at').order('created_at', { ascending: false });
    if (error) throw error;
    return NextResponse.json(
      { users: data },
      { headers: { 'Cache-Control': 'private, no-store, max-age=0' } },
    );
  } catch (error) {
    return NextResponse.json({ error: error.message || 'Akses ditolak.' }, { status: 403 });
  }
}

export async function POST(request) {
  try {
    const { email, password, name, role = 'user' } = await request.json();
    if (!email || !password || password.length < 6) return NextResponse.json({ error: 'Email dan password minimal 6 karakter diperlukan.' }, { status: 400 });
    if (!['user', 'superadmin'].includes(role)) return NextResponse.json({ error: 'Role tidak valid.' }, { status: 400 });
    const admin = await adminClient();
    const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { name, full_name: name } });
    if (error) throw error;
    const { error: profileError } = await admin.from('profiles').update({ name: name || null, role }).eq('id', data.user.id);
    if (profileError) throw profileError;
    const { data: profile, error: readError } = await admin
      .from('profiles')
      .select('id,email,name,role,city,created_at')
      .eq('id', data.user.id)
      .single();
    if (readError) throw readError;
    return NextResponse.json({ user: profile }, { status: 201 });
  } catch (error) {
    return NextResponse.json({ error: error.message || 'Gagal menambah pengguna.' }, { status: 400 });
  }
}

export async function PATCH(request) {
  try {
    const { id, name, email, password, role, city } = await request.json();
    if (!id) return NextResponse.json({ error: 'ID pengguna diperlukan.' }, { status: 400 });
    const admin = await adminClient();
    if (email || password) {
      const { error } = await admin.auth.admin.updateUserById(id, { ...(email ? { email } : {}), ...(password ? { password } : {}) });
      if (error) throw error;
    }
    const update = {};
    if (name !== undefined) update.name = name;
    if (email !== undefined) update.email = email;
    if (city !== undefined) update.city = city;
    if (role !== undefined) {
      if (!['user', 'superadmin'].includes(role)) return NextResponse.json({ error: 'Role tidak valid.' }, { status: 400 });
      update.role = role;
    }
    const { data: profile, error } = await admin
      .from('profiles')
      .update(update)
      .eq('id', id)
      .select('id,email,name,role,city,created_at')
      .single();
    if (error) throw error;
    return NextResponse.json({ user: profile });
  } catch (error) {
    return NextResponse.json({ error: error.message || 'Gagal memperbarui pengguna.' }, { status: 400 });
  }
}

export async function DELETE(request) {
  try {
    const { id } = await request.json();
    if (!id) return NextResponse.json({ error: 'ID pengguna diperlukan.' }, { status: 400 });
    const admin = await adminClient();
    const { error } = await admin.auth.admin.deleteUser(id);
    if (error) throw error;
    return NextResponse.json({ id });
  } catch (error) {
    return NextResponse.json({ error: error.message || 'Gagal menghapus pengguna.' }, { status: 400 });
  }
}
