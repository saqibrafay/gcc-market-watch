import { useStrings } from "../i18n";
import { marketStatus, useNow, useShut, type Session } from "../lib/hours";

/** Open or closed, and when that changes, for a set of markets (default: the seven main exchanges). */
export default function StatusPill({ sessions }: { sessions?: Session[] }) {
  const now = useNow();
  return <>{marketStatus(now, useStrings(), sessions, useShut(now))}</>;
}
