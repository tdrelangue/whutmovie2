import { EGG_METADATA, RiddleDoor } from "@/qpub/egg/RiddleDoor";

export const metadata = EGG_METADATA;

export default function LastDoorRiddlePage() {
  return <RiddleDoor door="final" />;
}
