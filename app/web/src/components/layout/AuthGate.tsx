"use client";

import { useEffect, useState, startTransition } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/src/hooks/useAuth";
import Navbar from "@/src/components/layout/Navbar";
import MobileNavbar from "@/src/components/layout/MobileNavbar";
import { supabase } from "@/src/lib/auth/supabase";

export default function AuthGate({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const [onboarded, setOnboarded] = useState<boolean | null>(null);
  const pathname = usePathname();
  const router = useRouter();

  const isRestrictionRoute = pathname === "/access-restricted";

  const isPublic = Boolean(
    pathname === "/" ||
    isRestrictionRoute ||
    pathname?.startsWith("/landing") ||
    pathname?.startsWith("/auth"),
  );

  useEffect(() => {
    const checkOnboarded = async () => {
      if (user) {
        // Fetch profile from supabase
        const { data, error } = await supabase
          .from("profiles")
          .select("onboarded")
          .eq("id", user.id)
          .single();
        if (error) {
          setOnboarded(false);
        } else {
          setOnboarded(data?.onboarded ?? false);
        }
      } else {
        setOnboarded(null);
      }
    };
    if (!loading) {
      checkOnboarded();
      if (!user && !isPublic) {
        router.prefetch("/auth");
        startTransition(() => {
          router.replace("/auth");
        });
      }
    }
  }, [loading, user, isPublic, router]);

  useEffect(() => {
    if (isRestrictionRoute || loading || !user || onboarded === null) return;

    const targetRoute = !onboarded
      ? pathname === "/onboarding"
        ? null
        : "/onboarding"
      : isPublic || pathname === "/onboarding"
        ? "/home"
        : null;

    if (!targetRoute) return;

    router.prefetch(targetRoute);

    startTransition(() => {
      setTimeout(() => {
        router.replace(targetRoute);
      }, 100);
    });
  }, [loading, user, onboarded, isPublic, isRestrictionRoute, pathname, router]);

  const shouldShowNavbar = !isPublic && pathname !== "/onboarding";

  if (loading && !isPublic) {
    return (
      <>
        {shouldShowNavbar && (
          <>
            <div className="hidden md:block">
              <Navbar />
            </div>
            <div className="block md:hidden">
              <MobileNavbar />
            </div>
          </>
        )}
        <main className="flex min-h-screen items-center justify-center bg-black">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-white/20 border-t-white" />
        </main>
      </>
    );
  }

  if (!user && !isPublic) {
    return null;
  }

  return shouldShowNavbar ? (
    <>
      <div className="hidden md:block">
        <Navbar />
      </div>
      <div className="block md:hidden">
        <MobileNavbar />
      </div>
      {children}
    </>
  ) : (
    <>{children}</>
  );
}
