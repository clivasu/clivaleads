import { LandingPage } from "@/components/landing/landing-page";
import { siteMetadata } from "@/lib/i18n/site/meta";

export const metadata = siteMetadata("en");

export default function Home() {
  return <LandingPage lang="en" />;
}
