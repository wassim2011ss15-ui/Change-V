import { Suspense } from "react";
import { AuthForm } from "../../../components/auth-form";

export default function Page() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center bg-[#070b14] text-white">
          Loading…
        </main>
      }
    >
      <AuthForm mode="forgot-password" />
    </Suspense>
  );
}
