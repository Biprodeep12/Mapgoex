import { useEffect, useRef } from "react";
import dynamic from "next/dynamic";
import Head from "next/head";
import { useRouter } from "next/router";
import { useMapContext } from "@/context/MapContext";
import { Header } from "@/components/app/Header";
import { TabBar } from "@/components/app/TabBar";
import { HomePanel } from "@/components/app/HomePanel";
import { RoutePanel } from "@/components/app/RoutePanel";
import { DirectionsPanel } from "@/components/app/DirectionsPanel";
import { TicketsModal } from "@/components/app/TicketsModal";
import { Assistant } from "@/components/app/Assistant";
import { AuthModal } from "@/components/app/AuthModal";

const MapView = dynamic(() => import("@/components/app/MapView"), {
  ssr: false,
  loading: () => <div className="absolute inset-0 animate-pulse bg-ink-100 md:inset-auto md:bottom-4 md:left-[492px] md:right-4 md:top-[88px] md:rounded-xl" aria-label="Loading map" />,
});

const TITLE = "MapGeox | Live bus tracking, routes and tickets";
const DESCRIPTION = "Track buses live, see when they reach your stop, get directions and book tickets with MapGeox.";

export default function Home() {
  const { selectedRoute, dirOpen, routes, selectRoute } = useMapContext();
  const router = useRouter();
  const opened = useRef(false);

  // Shared links (/?route=A15) open straight on that route.
  useEffect(() => {
    if (opened.current || !router.isReady || routes.length === 0) return;
    opened.current = true;
    const wanted = typeof router.query.route === "string" ? router.query.route.toUpperCase() : "";
    const route = routes.find((r) => r.Route.toUpperCase() === wanted);
    if (route) void selectRoute(route);
  }, [router.isReady, router.query.route, routes, selectRoute]);

  return (
    <>
      <Head>
        <title>{TITLE}</title>
        <meta name="description" content={DESCRIPTION} />
        <meta property="og:title" content={TITLE} />
        <meta property="og:description" content={DESCRIPTION} />
        <meta property="og:image" content="/logo.svg" />
        <meta property="og:url" content="https://mapgoex.vercel.app/" />
        <meta property="og:type" content="website" />
      </Head>
      <main className="fixed inset-0 overflow-hidden md:bg-canvas">
        <MapView />
        <Header />
        {dirOpen ? <DirectionsPanel /> : selectedRoute ? <RoutePanel /> : <HomePanel />}
        <TabBar />
        <Assistant />
        <TicketsModal />
        <AuthModal />
      </main>
    </>
  );
}
