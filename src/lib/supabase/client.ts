import { SUPABASE_KEY, SUPABASE_URL } from "@/lib/config";
import { createBrowserClient } from "@supabase/ssr";

export const crearClienteNavegador = () =>
  createBrowserClient(SUPABASE_URL, SUPABASE_KEY);
