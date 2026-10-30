// Crea (o promueve) el primer administrador. Uso:
//   npm run seed:admin -- --email s.guerreroblanco29@gmail.com --usuario spartacus_gym --nombre "Spartacus Gym"
// El correo es obligatorio (es la identidad en Supabase Auth y sirve para recuperar la contraseña); el usuario es
// opcional y permite ingresar con él en lugar del correo.
// Sin --password, la contraseña se pide en la terminal sin mostrarla (no queda en el historial). En local se puede
// pasar --password "Clave-Segura-123" para automatizar.
// Lee NEXT_PUBLIC_SUPABASE_URL y SUPABASE_SECRET_KEY de .env.local.
import { createInterface } from "node:readline";
import { parseArgs } from "node:util";
import { createClient } from "@supabase/supabase-js";

// Same rule as USERNAME_PATTERN in src/features/auth/domain/login-identifier.ts (this script is plain JS).
const USERNAME_PATTERN = /^[a-z0-9][a-z0-9_.-]{2,29}$/;

const { values } = parseArgs({
  options: {
    email: { type: "string" },
    usuario: { type: "string" },
    password: { type: "string" },
    nombre: { type: "string" },
  },
});
const { nombre } = values;
const email = values.email?.trim().toLowerCase();
const usuario = values.usuario?.trim().toLowerCase();
if (usuario && !USERNAME_PATTERN.test(usuario)) {
  console.error("--usuario debe tener de 3 a 30 letras minúsculas, números, punto, guion o guion bajo.");
  process.exit(1);
}

/** Reads a line from the terminal without echoing it. */
function askHidden(question) {
  return new Promise((resolve) => {
    const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    rl._writeToOutput = (text) => {
      if (text.startsWith(question)) rl.output.write(text);
    };
    rl.question(question, (answer) => {
      rl.close();
      process.stdout.write("\n");
      resolve(answer);
    });
  });
}

let password = values.password;
if (email && nombre && !password && process.stdin.isTTY) {
  password = await askHidden("Contraseña (mín. 8 caracteres): ");
  const again = await askHidden("Repite la contraseña: ");
  if (password !== again) {
    console.error("Las contraseñas no coinciden.");
    process.exit(1);
  }
}
if (!email || !password || !nombre || password.length < 8) {
  console.error('Uso: npm run seed:admin -- --email <correo> [--usuario <usuario>] --nombre "<nombre>"  (la contraseña se pide, mín. 8 caracteres)');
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
let createdNow = false;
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
  createdNow = true;
}

const { error: profileError } = await supabase
  .from("perfiles")
  .upsert({ id: userId, nombre, rol: "admin", activo: true, ...(usuario && { usuario }) }, { onConflict: "id" });
if (profileError) {
  // Do not leave an Auth user without profile behind.
  if (createdNow) await supabase.auth.admin.deleteUser(userId);
  console.error("No se pudo crear el perfil:", profileError.message);
  process.exit(1);
}
console.log(`Administrador listo: ${usuario ? `${usuario} (${email})` : email}`);
