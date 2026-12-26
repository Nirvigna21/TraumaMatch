import type { Metadata } from "next";
import { ResponderFlow } from "@/components/responder/responder-flow";

export const metadata: Metadata = {
  title: "Find the right trauma hospital",
  description:
    "Select crash injuries, share the crash location, and get a PM-RAHAT-designated hospital that can treat them, with an ETA, route map and ER alert.",
};

export default function HomePage() {
  return <ResponderFlow />;
}
