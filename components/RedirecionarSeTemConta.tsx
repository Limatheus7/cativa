"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { saiu } from "@/lib/sessao";
import { carregarTime } from "@/lib/time";

/** Quem já tem conta neste aparelho abre direto no Início. */
export default function RedirecionarSeTemConta() {
  const router = useRouter();
  useEffect(() => {
    if (carregarTime() && !saiu()) router.replace("/inicio");
  }, [router]);
  return null;
}
