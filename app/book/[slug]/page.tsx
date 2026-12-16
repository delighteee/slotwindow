import { notFound } from "next/navigation";
import { GuestBooking } from "@/components/guest-booking";
import { demoSlug } from "@/lib/constants";

export const metadata = { title: "Book an appointment" };

export default async function BookingPage({ params }: { params: Promise<{ slug: string }> }) {
  if ((await params).slug !== demoSlug) notFound();
  return <GuestBooking />;
}
