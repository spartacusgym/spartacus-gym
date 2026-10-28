// Crea (o promueve) el primer administrador. Uso:
//   npm run seed:admin -- --email dueno@spartacusgym.co --password "Clave-Segura-123" --nombre "Nombre Dueño"
// Lee NEXT_PUBLIC_SUPABASE_URL y SUPABASE_SECRET_KEY de .env.local.
import { parseArgs } from "node:util";
import { createClient } from "@supabase/supabase-js";

const { values } = parseArgs({
  options: { email: { type: "string" }, password: { type: "string" }, nombre: { type: "string" } },
});
const { email, password, nombre } = values;
if (!email || !password || !nombre || password.length < 8) {
  console.error('Uso: npm run seed:admin -- --email <correo> --password "<mín. 8 caracteres>" --nombre "<nombre>"');
  process.exit(1);
}

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const secret = process.env.SUPABASE_SECRET_KEY;
if (!url || !secret) {
  console.error("Faltan NEXT_PUBLIC_SUPABASE_URL o SUPABASE_SECRET_KEY en .env.local");
  process.exit(1);
}

const supabase = createClient(url, secret, { auth: { autoRefreshToken: false, persistSession: false } });

let userId;
const { data: created, error } = await supabase.auth.admin.createUser({ email, password, email_confirm: true });
if (error) {
  const { data: list } = await supabase.auth.admin.listUsers({ perPage: 1000 });
  const existing = list?.users.find((u) => u.email?.toLowerCase() === email.toLowerCase());
  if (!existing) {
    console.error("No se pudo crear el usuario:", error.message);
    process.exit(1);
  }
  userId = existing.id;
  await supabase.auth.admin.updateUserById(userId, { password });
  console.log("El usuario ya existía: se actualizó la contraseña.");
} else {
  userId = created.user.id;
}

const { error: profileError } = await supabase
  .from("perfiles")
  .upsert({ id: userId, nombre, rol: "admin", activo: true }, { onConflict: "id" });
if (profileError) {
  console.error("No se pudo crear el perfil:", profileError.message);
  process.exit(1);
}
console.log(`Administrador listo: ${email}`);
