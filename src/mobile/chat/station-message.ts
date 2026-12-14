import {
  createStationMessageDeliverer,
  type MessageDeliveryResult,
} from "./offline/deliver-station-message";
import { apiBaseUrl } from "../api-base-url";

export type { MessageDeliveryResult };

export const deliverStationMessage = createStationMessageDeliverer(apiBaseUrl);
