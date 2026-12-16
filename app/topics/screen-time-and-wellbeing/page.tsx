import { searchMetadata } from "@/lib/search";
import type { Metadata } from "next";
import { TopicAreaPage } from "../../../components/topics/TopicAreaPage";
import { getArea } from "../../../lib/topics/areas";

const area = getArea("screen-time-and-wellbeing")!;

export const metadata: Metadata = { ...searchMetadata(`/topics/${area.slug}`), title: area.name, description: area.line };

export default function Page() {
  return <TopicAreaPage area={area} />;
}
