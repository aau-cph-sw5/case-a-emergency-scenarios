import express from "express";
import { administrationLogRouter } from "./routes/administration-log-routes.js";
import { announcementRouter } from "./routes/announcement-routes.js";
import { authRouter } from "./routes/auth-routes.js";
import { healthRouter } from "./routes/health-routes.js";
import { metroLineRouter } from "./routes/metro-line-routes.js";
import { networkRouter } from "./routes/network-routes.js";
import { positionReportRouter } from "./routes/position-report-routes.js";
import { scenarioRouter } from "./routes/scenario-routes.js";
import { scenarioSuggestionRouter } from "./routes/scenario-suggestion-routes.js";
import { userRouter } from "./routes/user-routes.js";
import { stationMessageRouter } from "./routes/station-message-routes.js";

export const app = express();

// Express names itself in an X-Powered-By header, which tells an attacker
// which framework and known flaws to try.
app.disable("x-powered-by");

app.use(express.json());
app.use(healthRouter);
app.use(authRouter);
app.use(scenarioRouter);
app.use(scenarioSuggestionRouter);
app.use(metroLineRouter);
app.use(networkRouter);
app.use(positionReportRouter);
app.use(userRouter);
app.use(administrationLogRouter);
app.use(stationMessageRouter);
app.use(announcementRouter);
