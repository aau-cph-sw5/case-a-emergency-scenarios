import { useEffect, useRef, useState } from "react";
import {
  LINE_GROUP_LABELS,
  lineGroupFromLabel,
  type LineGroupLabel,
} from "../../shared/auth/line-groups";
import { lineGroupFromToken, userIdFromToken } from "../../shared/auth/login";
import { clearMessageSession, messageSessionKey } from "./auth/message-session";
import { mockStewardPositions } from "./local-settings";
import { useLiveData } from "./data/liveData";

// Selected line group and which dashboard pop-ups are available and open.
export function useOperatorPopups(token: string) {
  const ownLineGroup = lineGroupFromToken(token);
  // The map starts on the operator's own line group.
  const [lineGroup, setLineGroup] = useState<LineGroupLabel>(
    ownLineGroup ? LINE_GROUP_LABELS[ownLineGroup] : "M1/M2",
  );
  // Status and Beskeder only make sense while a scenario is active, so the
  // buttons are not drawn without one (the mock status list stays reachable).
  const { activations } = useLiveData();
  // It follows the line group selected in the top bar, not the operator's own.
  const selectedGroup = lineGroupFromLabel(lineGroup);
  const selectedGroupActive = activations.some(
    (activation) => activation.lineGroup === selectedGroup,
  );
  const showStatus = mockStewardPositions || selectedGroupActive;
  // The messages API is scoped to the line group in the operator's token (it
  // takes no line group), so Beskeder is only offered on the own line group.
  const showMessages = showStatus && ownLineGroup === selectedGroup;
  // Beskeder is not drawn once the scenario stands down, so the panel unmounts
  // before it can clear its own sessionStorage. Clear it here instead, when the
  // own line group's activation ends or is replaced.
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
    setLineGroup,
    showStatus,
    showMessages,
    openPopup,
    setOpenPopup,
  };
}
