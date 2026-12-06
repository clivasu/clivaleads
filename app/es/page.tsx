import { LandingPage } from "@/components/landing/landing-page";
import { siteMetadata } from "@/lib/i18n/site/meta";

export const metadata = siteMetadata("es");

export default function Home() {
  return <LandingPage lang="es" />;
}
