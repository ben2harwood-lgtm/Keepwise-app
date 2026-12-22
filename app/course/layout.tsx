import type { ReactNode } from "react";
import { CourseOffline } from "@/components/course/CourseOffline";
import { pwaEnabled } from "@/lib/pwa/config";

// Store app A6: keep the session to resume and the next one for offline reading.
export default function CourseLayout({ children }: { children: ReactNode }) {
  return <>{children}{pwaEnabled() && <CourseOffline />}</>;
}
