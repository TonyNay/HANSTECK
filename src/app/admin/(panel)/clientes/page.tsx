import Directorio from "@/components/Directorio";

export default async function Pagina({ searchParams }: { searchParams: Promise<{ editar?: string; q?: string }> }) {
  const { editar, q } = await searchParams;
  return <Directorio tabla="clientes" editar={editar} buscar={q} />;
}
