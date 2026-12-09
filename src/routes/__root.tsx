import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
} from "@tanstack/react-router";
import { useEffect } from "react";

import { reportLovableError } from "../lib/lovable-error-reporting";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#14141A] px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-[#F4F4F5]">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-[#F4F4F5]">Page not found</h2>
        <p className="mt-2 text-sm text-[#9CA3AF]">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-[10px] bg-[#FFC72C] px-4 py-2 text-sm font-medium text-[#0B0B0F]"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: { error: Error; reset: () => void }) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#14141A] px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-[#F4F4F5]">
          This page didn't load
        </h1>
        <p className="mt-2 text-sm text-[#9CA3AF]">
          Something went wrong on our end. You can try refreshing or head back home.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-[10px] bg-[#FFC72C] px-4 py-2 text-sm font-medium text-[#0B0B0F]"
          >
            Try again
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-[10px] border border-[#26262E] bg-[#14141A] px-4 py-2 text-sm font-medium text-[#F4F4F5]"
          >
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

import { AgeGate } from "@/components/AgeGate";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { MobileBottomNav } from "@/components/MobileBottomNav";
import { ChatWidget } from "@/components/ChatWidget";
import { Toaster } from "@/components/ui/sonner";

function RootComponent() {
  const { queryClient } = Route.useRouteContext();

  return (
    <QueryClientProvider client={queryClient}>
      <AgeGate>
        <div className="flex flex-col bg-[#14141A]">
          <Header />
          <main className="flex-1 w-full">
            <Outlet />
          </main>
          <Footer />
          <MobileBottomNav />
          <ChatWidget />
        </div>
      </AgeGate>
      <Toaster />
    </QueryClientProvider>
  );
}
