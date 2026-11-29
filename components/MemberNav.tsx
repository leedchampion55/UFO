"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";

export function MemberNav({ publicPreview = false, close }: { publicPreview?: boolean; close?: () => void }) {
  if (publicPreview) return <span className="preview-status">Read-only preview</span>;
  return <AuthenticatedMemberNav close={close} />;
}

function AuthenticatedMemberNav({ close }: { close?: () => void }) {
  const router = useRouter();
  const { data, isPending } = authClient.useSession();
  if (isPending) return <span className="sign-in">Checking account…</span>;
  if (!data?.user || (data.user as { role?: string }).role !== "member") return <><Link className="sign-in" href="/sign-in" prefetch={false} onClick={close}>Sign in</Link><Link className="member-register" href="/register" prefetch={false} onClick={close}>Register</Link></>;
  return <><Link className="sign-in" href="/account" prefetch={false} onClick={close}>My account</Link><button className="member-register" type="button" onClick={() => authClient.signOut({ fetchOptions: { onSuccess: () => { close?.(); router.push("/"); router.refresh(); } } })}>Sign out</button></>;
}
