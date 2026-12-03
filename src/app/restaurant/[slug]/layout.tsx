import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  manifest: null,
};

export default function RestaurantLayout({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
