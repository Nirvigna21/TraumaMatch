import type { Metadata } from "next";
import { ErDashboard } from "@/components/er/er-dashboard";

export const metadata: Metadata = {
  title: "ER dashboard",
  description:
    "Live incoming-patient board for emergency departments in the TraumaMatch prototype, synced across tabs in the same browser.",
};

export default function ErDashboardPage() {
  return <ErDashboard />;
}
