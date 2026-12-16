import { BookingSettings } from "@/components/booking-settings";
import { Shell } from "@/components/shell";

export const metadata = { title: "Booking settings" };

export default function SettingsPage() {
  return <Shell><BookingSettings /></Shell>;
}
