import { useEffect, useRef, useState } from "react";
import {
  LINE_GROUP_LABELS,
  type LineGroupLabel,
} from "../../shared/auth/line-groups";
import { lineGroupFromToken, userIdFromToken } from "../../shared/auth/login";
import {
  clearMessageSession,
  messageSessionKey,
} from "../chat/message-session";
import { mockStewardPositions } from "../local-settings";
import { useLiveData } from "../data/liveData";

// The operator's line group and which dashboard pop-ups are available and open.
export function useOperatorPopups(token: string) {
  const ownLineGroup = lineGroupFromToken(token);
  // The operator only sees their own line group.
  const lineGroup: LineGroupLabel = ownLineGroup
    ? LINE_GROUP_LABELS[ownLineGroup]
    : "M1/M2";
  // Status only makes sense while a scenario is active, so its button is not
  // drawn without one (the mock status list stays reachable).
  const { activations } = useLiveData();
  const ownGroupActive = activations.some(
    (activation) => activation.lineGroup === ownLineGroup,
  );
  const showStatus = mockStewardPositions || ownGroupActive;
  // Beskeder works without an active scenario, but needs a line group in the token.
  const showMessages = ownLineGroup !== null;
  // Clears the Beskeder sessionStorage when the own activation ends or is replaced.
  const userId = userIdFromToken(token);
  const ownActivationId = activations.find(
    (activation) => activation.lineGroup === ownLineGroup,
  )?.activationId;
  const lastSessionRef = useRef<string | null>(null);
  useEffect(() => {
    const key =
      userId && ownActivationId !== undefined
        ? messageSessionKey(userId, ownActivationId)
        : null;
    if (lastSessionRef.current !== null && lastSessionRef.current !== key)
      clearMessageSession(lastSessionRef.current);
    lastSessionRef.current = key;
  }, [userId, ownActivationId]);
  // Only one pop-up (Status or Beskeder) is open at a time.
  const [openPopup, setOpenPopup] = useState<"status" | "messages" | null>(
    mockStewardPositions ? "status" : null,
  );
  return {
    ownLineGroup,
    lineGroup,
    showStatus,
    showMessages,
    openPopup,
    setOpenPopup,
  };
}
