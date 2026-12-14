import { BeautyLanding, beautyMetadata } from "@/components/landing/beauty-landing";

export const metadata = beautyMetadata("en");

export default function Page() {
  return <BeautyLanding lang="en" />;
}
