import type { Metadata } from "next";
import { SimulateDashboard } from "@/components/simulate/simulate-dashboard";

export const metadata: Metadata = {
  title: "Simulation",
  description:
    "Compare TraumaMatch with nearest-hospital routing across 200 simulated road-crash points in the pilot area using modelled drive times.",
};

export default function SimulatePage() {
  return <SimulateDashboard />;
}
