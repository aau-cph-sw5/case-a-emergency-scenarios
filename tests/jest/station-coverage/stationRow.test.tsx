import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react-native";
import { describe, expect, it, jest } from "@jest/globals";
import { StyleSheet } from "react-native";
import { colors } from "../../../src/shared/Theme";
import StationRow, {
  type StationRequirement,
} from "../../../src/web/station-coverage/stationRow";
import type { ActiveDeployments } from "../../../src/shared/scenario/stationState";

const requirement: StationRequirement = {
  station: "Station A",
  placement: "Platform 1, near the elevators",
  minimumStaffing: 2,
  actions: [
    { sequence: 1, instruction: "Meet passengers at the platform." },
    { sequence: 2, instruction: "Direct passengers to the exit." },
  ],
};

function deployments(
  ...statuses: ActiveDeployments["deployments"][number]["status"][]
): ActiveDeployments {
  return {
    deployments: statuses.map((status) => ({ fulfills: "Station A", status })),
  };
}

describe("StationRow", () => {
  it("updates exactly three staffing slots from red to yellow and green, ordered by arrival status", () => {
    const row = (
      ...statuses: ActiveDeployments["deployments"][number]["status"][]
    ) => (
      <StationRow
        requirement={{ ...requirement, minimumStaffing: 3 }}
        deployments={deployments(...statuses)}
        operatorLayout
      />
    );
    const view = render(row());
    expect(screen.getAllByTestId("station-slot-UNMANNED")).toHaveLength(3);
    view.rerender(row("PENDING"));
    expect(screen.getAllByTestId("station-slot-PENDING")).toHaveLength(1);
    expect(screen.getAllByTestId("station-slot-UNMANNED")).toHaveLength(2);
    view.rerender(row("PENDING", "UNMANNED", "MANNED"));
    const slots = screen.getAllByTestId(/^station-slot-/);
    expect(slots.map((slot) => slot.props.testID)).toEqual([
      "station-slot-MANNED",
      "station-slot-PENDING",
      "station-slot-UNMANNED",
    ]);
    expect(
      slots.map((slot) => StyleSheet.flatten(slot.props.style).backgroundColor),
    ).toEqual([colors.statusGreen, colors.statusYellow, colors.statusRed]);
    // Every status is dimmed the same, so the colours keep their order.
    expect(
      slots.map((slot) => StyleSheet.flatten(slot.props.style).opacity),
    ).toEqual([0.7, 0.7, 0.7]);
    view.rerender(row("MANNED", "MANNED", "MANNED", "PENDING"));
    // The fourth steward is above the three required, so an extra cell (#541).
    expect(screen.getAllByTestId(/^station-slot-/)).toHaveLength(4);
    expect(screen.getAllByTestId("station-slot-MANNED")).toHaveLength(3);
  });

  it("shows stewards above the requirement as extra, with an outlined cell each", () => {
    render(
      <StationRow
        requirement={{ ...requirement, minimumStaffing: 1 }}
        deployments={deployments("MANNED", "PENDING", "PENDING")}
        operatorLayout
      />,
    );
    const slots = screen.getAllByTestId(/^station-slot-/);
    expect(slots.map((slot) => slot.props.testID)).toEqual([
      "station-slot-MANNED",
      "station-slot-PENDING",
      "station-slot-PENDING",
    ]);
    const outlined = slots.map(
      (slot) => StyleSheet.flatten(slot.props.style).borderWidth ?? 0,
    );
    expect(outlined).toEqual([0, 2, 2]);
    expect(screen.getByTestId("station-extra")).toHaveTextContent("+2 ekstra");
    expect(
      screen.getByLabelText(
        "Station A: 1 ankommet, 2 på vej, 0 mangler, 2 ekstra",
      ),
    ).toBeTruthy();
  });

  it("shows extra stewards at a station that requires nobody", () => {
    render(
      <StationRow
        requirement={{ ...requirement, minimumStaffing: 0 }}
        deployments={deployments("MANNED")}
        operatorLayout
      />,
    );
    expect(screen.getAllByTestId(/^station-slot-/)).toHaveLength(1);
    expect(screen.getByTestId("station-extra")).toHaveTextContent("+1 ekstra");
  });

  it("has no staffing buttons without a handler", () => {
    render(
      <StationRow
        requirement={requirement}
        deployments={deployments()}
        operatorLayout
      />,
    );
    expect(screen.queryByTestId("staffing-stepper")).toBeNull();
    expect(screen.queryByTestId("station-extra")).toBeNull();
  });

  it("raises and lowers the required staffing with plus and minus", async () => {
    const onChangeStaffing = jest.fn(async () => {});
    render(
      <StationRow
        requirement={requirement}
        deployments={deployments()}
        operatorLayout
        onChangeStaffing={onChangeStaffing}
      />,
    );
    expect(screen.getByTestId("staffing-required")).toHaveTextContent("2");

    fireEvent.press(screen.getByLabelText("Flere stewards på Station A"));
    await waitFor(() =>
      expect(onChangeStaffing).toHaveBeenLastCalledWith("Station A", 3),
    );
    await waitFor(() =>
      expect(
        screen.getByLabelText("Færre stewards på Station A"),
      ).toBeEnabled(),
    );
    fireEvent.press(screen.getByLabelText("Færre stewards på Station A"));
    await waitFor(() =>
      expect(onChangeStaffing).toHaveBeenLastCalledWith("Station A", 1),
    );
    // The buttons do not open the station's details.
    expect(screen.queryByText("Platform 1, near the elevators")).toBeNull();
  });

  it("cannot go below zero", () => {
    const onChangeStaffing = jest.fn(async () => {});
    render(
      <StationRow
        requirement={{ ...requirement, minimumStaffing: 0 }}
        deployments={deployments()}
        operatorLayout
        onChangeStaffing={onChangeStaffing}
      />,
    );
    const minus = screen.getByLabelText("Færre stewards på Station A");
    expect(minus).toBeDisabled();
    fireEvent.press(minus);
    expect(onChangeStaffing).not.toHaveBeenCalled();
  });

  it("waits for one change before the next and says when it failed", async () => {
    let fail: (error: Error) => void = () => {};
    const onChangeStaffing = jest.fn(
      () =>
        new Promise<void>((_, reject) => {
          fail = reject;
        }),
    );
    render(
      <StationRow
        requirement={requirement}
        deployments={deployments()}
        operatorLayout
        onChangeStaffing={onChangeStaffing}
      />,
    );
    const plus = screen.getByLabelText("Flere stewards på Station A");
    fireEvent.press(plus);
    expect(plus).toBeDisabled();
    fireEvent.press(plus);
    expect(onChangeStaffing).toHaveBeenCalledTimes(1);

    await act(async () => fail(new Error("refused")));
    expect(
      await screen.findByText("Kunne ikke ændre bemandingen. Prøv igen."),
    ).toBeTruthy();
    expect(plus).toBeEnabled();
  });

  it("falls back to the three counts above ten stewards, with the missing ones in red", () => {
    render(
      <StationRow
        requirement={{ ...requirement, minimumStaffing: 12 }}
        deployments={deployments("MANNED", "MANNED", "PENDING", "PENDING")}
        operatorLayout
      />,
    );
    expect(screen.queryByTestId("station-cells")).toBeNull();
    expect(screen.getByLabelText("2 ankommet")).toBeTruthy();
    expect(screen.getByLabelText("2 på vej")).toBeTruthy();
    // 12 needed, 2 arrived and 2 on the way: 8 missing.
    expect(screen.getByLabelText("8 mangler")).toBeTruthy();
  });

  it("shows only the required number in a compact preview and keeps placement expandable", () => {
    render(<StationRow requirement={requirement} mode="needed-only" compact />);
    expect(
      StyleSheet.flatten(
        screen.getByTestId("preview-station-card").props.style,
      ),
    ).toMatchObject({
      borderLeftWidth: 4,
      borderRightWidth: 4,
      borderLeftColor: colors.statusRed,
      borderRightColor: colors.statusRed,
    });
    expect(screen.getByText("Station A")).toBeTruthy();
    expect(screen.getByText("2")).toBeTruthy();
    expect(
      screen.queryByText(/\d+\/\d+|Minimum|Placering:|Mangler/),
    ).toBeNull();
    fireEvent.press(screen.getByText("Station A"));
    expect(
      screen.getByText("Placering: Platform 1, near the elevators"),
    ).toBeTruthy();
    expect(
      screen.getByText("1. Meet passengers at the platform."),
    ).toBeTruthy();
  });

  it("shows arrived against needed, who is on the way and who is missing", () => {
    render(
      <StationRow
        requirement={requirement}
        deployments={deployments("MANNED", "PENDING")}
      />,
    );

    expect(screen.getByText("1/2")).toBeTruthy();
    expect(screen.getByText("1 på stationen")).toBeTruthy();
    expect(screen.getByText("1 på vej")).toBeTruthy();
    expect(screen.getByText("Mangler 1 steward")).toBeTruthy();
    expect(screen.queryByText("Platform 1, near the elevators")).toBeNull();
  });

  it("says the station is fully staffed when everyone has arrived", () => {
    render(
      <StationRow
        requirement={requirement}
        deployments={deployments("MANNED", "MANNED")}
      />,
    );

    expect(screen.getByText("2/2")).toBeTruthy();
    expect(screen.getByText("Fuldt bemandet")).toBeTruthy();
  });

  it("expands to show the placement and the ordered actions", () => {
    render(
      <StationRow requirement={requirement} deployments={deployments()} />,
    );

    fireEvent.press(screen.getByText("Station A"));

    expect(screen.getByText("Platform 1, near the elevators")).toBeTruthy();
    expect(
      screen.getByText("1. Meet passengers at the platform."),
    ).toBeTruthy();
    expect(screen.getByText("2. Direct passengers to the exit.")).toBeTruthy();

    fireEvent.press(screen.getByText("Station A"));
    expect(screen.queryByText("Platform 1, near the elevators")).toBeNull();
  });

  it("never counts an unknown status as arrived", () => {
    render(
      <StationRow
        requirement={{ ...requirement, minimumStaffing: 1 }}
        deployments={deployments(
          "BROKEN" as ActiveDeployments["deployments"][number]["status"],
        )}
      />,
    );

    expect(screen.getByText("0/1")).toBeTruthy();
    expect(screen.getByText("Mangler 1 steward")).toBeTruthy();
  });
});
