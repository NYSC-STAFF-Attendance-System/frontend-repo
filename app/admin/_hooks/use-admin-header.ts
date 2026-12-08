"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useSnackbar } from "@/components/snackbar";
import { useStaff } from "@/hooks/use-staff";
import { useAppDispatch } from "@/lib/store/hooks";
import { signOut } from "@/lib/store/slices/auth-slice";

export function useAdminHeader() {
  const staff = useStaff();
  const snackbar = useSnackbar();
  const router = useRouter();
  const dispatch = useAppDispatch();
  const [signingOut, setSigningOut] = useState(false);

  function go(href: string) {
    router.push(href);
  }

  async function handleSignOut() {
    setSigningOut(true);
    await dispatch(signOut());
    snackbar({ tone: "info", title: "Signed out." });
    router.replace("/admin/login");
  }

  return {
    staff,
    go,
    signingOut,
    handleSignOut,
  };
}

export function roleLabel(role: string) {
  if (role === "super_admin") return "Super Admin";
  if (role === "admin") return "Office Admin";
  return "Staff";
}

export function initialsFor(name: string) {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}
