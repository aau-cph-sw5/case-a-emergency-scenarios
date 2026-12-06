import type { Request, Response } from "express";
import type { Server } from "socket.io";
import { roleRoom } from "../realtime/socket-server.js";
import type { CreateScenarioRequest } from "../../shared/types/v1/create-scenario-request.js";
import type { UpdateScenarioRequest } from "../../shared/types/v1/update-scenario-request.js";
import { ERROR_CODES, errorBody } from "../../shared/error-codes.js";
import { InvalidScenarioData } from "../repositories/create-scenario-repository.js";
import type { AuthUser } from "../services/auth-service.js";
import {
  ScenarioEditConflict,
  InvalidScenarioEdit,
  ScenarioVersionNotFound,
  ScenarioVersionRouteMismatch,
} from "../repositories/scenario-edit-repository.js";
import {
  createScenario,
  editScenario,
  deleteScenario,
  restoreScenario,
  selectCurrentScenarioVersion,
} from "../services/scenario-edit-service.js";
import {
  findScenario,
  getScenarioVersions,
} from "../repositories/scenario-repository.js";

type VersionParams = { scenarioId: string; versionId: string };

export async function listScenarioVersionsHandler(
  request: Request<{ scenarioId: string }>,
  response: Response,
) {
  const versions = await getScenarioVersions(request.params.scenarioId);
  if (!versions.length) {
    response
      .status(404)
      .json(errorBody(ERROR_CODES.NOT_FOUND, "Scenario not found."));
    return;
  }
  response.json(versions);
}

export async function getScenarioVersionHandler(
  request: Request<VersionParams>,
  response: Response,
) {
  const id = Number(request.params.versionId);
  if (
    !Number.isSafeInteger(id) ||
    id < 1 ||
    !(await findScenario(request.params.scenarioId))
  ) {
    response
      .status(404)
      .json(errorBody(ERROR_CODES.NOT_FOUND, "Scenario version not found."));
    return;
  }
  const version = await findScenario(request.params.scenarioId, id);
  if (!version) {
    response
      .status(404)
      .json(errorBody(ERROR_CODES.NOT_FOUND, "Scenario version not found."));
    return;
  }
  response.json(version);
}

export async function selectScenarioVersionHandler(
  request: Request<VersionParams>,
  response: Response,
) {
  const id = Number(request.params.versionId);
  if (!Number.isSafeInteger(id) || id < 1) {
    response
      .status(404)
      .json(errorBody(ERROR_CODES.NOT_FOUND, "Scenario version not found."));
    return;
  }
  const current = await findScenario(request.params.scenarioId);
  if (!current) {
    response
      .status(404)
      .json(errorBody(ERROR_CODES.NOT_FOUND, "Scenario not found."));
    return;
  }
  try {
    const version = await selectCurrentScenarioVersion(
      (response.locals.user as AuthUser).userId,
      request.params.scenarioId,
      id,
      (request.body as { expectedVersion: string }).expectedVersion,
    );
    try {
      (request.app.locals.io as Server | undefined)
        ?.to(roleRoom("OPERATOR", current.lineGroup))
        .emit("scenarios-changed");
    } catch (error) {
      console.error("Could not notify operators:", error);
    }
    response.json({ scenarioId: request.params.scenarioId, version });
  } catch (error) {
    if (error instanceof ScenarioVersionNotFound) {
      response
        .status(404)
        .json(errorBody(ERROR_CODES.NOT_FOUND, "Scenario version not found."));
      return;
    }
    if (error instanceof ScenarioVersionRouteMismatch) {
      response
        .status(409)
        .json(
          errorBody(
            ERROR_CODES.CONFLICT,
            "This version has a different route or track.",
          ),
        );
      return;
    }
    if (error instanceof ScenarioEditConflict) {
      response
        .status(409)
        .json(
          errorBody(
            ERROR_CODES.CONFLICT,
            "Scenario changed while selecting a version.",
          ),
        );
      return;
    }
    throw error;
  }
}

export async function createScenarioHandler(
  request: Request,
  response: Response,
) {
  const input = request.body as CreateScenarioRequest;
  try {
    await createScenario((response.locals.user as AuthUser).userId, input);
    try {
      const io = request.app.locals.io as Server | undefined;
      io?.to(roleRoom("OPERATOR", input.lineGroup)).emit("scenarios-changed");
    } catch (error) {
      console.error("Could not notify operators of the new scenario:", error);
    }
    response.status(201).json({ scenarioId: input.scenarioId.trim() });
  } catch (error) {
    if (error instanceof InvalidScenarioData) {
      response
        .status(400)
        .json(errorBody(ERROR_CODES.INVALID_REQUEST, error.message));
      return;
    }
    if ((error as { code?: string })?.code === "23505") {
      response
        .status(409)
        .json(errorBody(ERROR_CODES.CONFLICT, "Scenario ID already exists."));
      return;
    }
    throw error;
  }
}

export async function restoreScenarioHandler(
  request: Request<{ scenarioId: string }>,
  response: Response,
) {
  const scenario = await restoreScenario(
    (response.locals.user as AuthUser).userId,
    request.params.scenarioId,
  );
  if (!scenario) {
    response
      .status(404)
      .json(errorBody(ERROR_CODES.NOT_FOUND, "Deleted scenario not found."));
    return;
  }
  try {
    (request.app.locals.io as Server | undefined)
      ?.to(roleRoom("OPERATOR", scenario.lineGroup))
      .emit("scenarios-changed");
  } catch (error) {
    console.error("Could not notify operators:", error);
  }
  response.json({ scenarioId: request.params.scenarioId });
}

export async function updateScenarioHandler(
  request: Request<{ scenarioId: string }>,
  response: Response,
) {
  const current = await findScenario(request.params.scenarioId);
  if (!current) {
    response
      .status(404)
      .json(errorBody(ERROR_CODES.NOT_FOUND, "Scenario not found."));
    return;
  }
  const input = request.body as UpdateScenarioRequest;
  try {
    const version = await editScenario(
      (response.locals.user as AuthUser).userId,
      current.scenarioId,
      input,
    );
    try {
      const io = request.app.locals.io as Server | undefined;
      io?.to(roleRoom("OPERATOR", current.lineGroup)).emit("scenarios-changed");
    } catch (error) {
      console.error(
        "Could not notify operators of the updated scenario:",
        error,
      );
    }
    response.status(201).json({ scenarioId: current.scenarioId, version });
  } catch (error) {
    if (
      error instanceof ScenarioEditConflict ||
      (error as { code?: string })?.code === "23505"
    ) {
      response
        .status(409)
        .json(
          errorBody(
            ERROR_CODES.CONFLICT,
            "Scenario changed while it was being edited.",
          ),
        );
      return;
    }
    if (error instanceof InvalidScenarioEdit) {
      response
        .status(400)
        .json(errorBody(ERROR_CODES.INVALID_REQUEST, error.message));
      return;
    }
    throw error;
  }
}

export async function deleteScenarioHandler(
  request: Request<{ scenarioId: string }>,
  response: Response,
) {
  const scenario = await findScenario(request.params.scenarioId);
  if (!scenario) {
    response
      .status(404)
      .json(errorBody(ERROR_CODES.NOT_FOUND, "Scenario not found."));
    return;
  }
  const result = await deleteScenario(
    (response.locals.user as AuthUser).userId,
    scenario.scenarioId,
  );
  if (result === "active") {
    response
      .status(409)
      .json(
        errorBody(
          ERROR_CODES.CONFLICT,
          "An active scenario cannot be deleted.",
        ),
      );
    return;
  }
  if (result === "missing") {
    response
      .status(404)
      .json(errorBody(ERROR_CODES.NOT_FOUND, "Scenario not found."));
    return;
  }
  try {
    (request.app.locals.io as Server | undefined)
      ?.to(roleRoom("OPERATOR", scenario.lineGroup))
      .emit("scenarios-changed");
  } catch (error) {
    console.error("Could not notify operators:", error);
  }
  response.json({ scenarioId: scenario.scenarioId });
}
