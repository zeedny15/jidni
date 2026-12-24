import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { Login } from "@/components/gate/Gate";
import { getOwner, isValidSession, SESSION_COOKIE } from "@/server/auth";

export const metadata: Metadata = { title: "Masuk" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const owner = await getOwner();
  if (!owner) redirect("/setup");
  // Only a path inside this site; "//host" and "/\host" would lead elsewhere.
  const { next } = await searchParams;
  const target = next && /^\/(?![/\\])/.test(next) ? next : "/";
  if (await isValidSession((await cookies()).get(SESSION_COOKIE)?.value)) redirect(target);
  return <Login name={owner.name} next={target} />;
}
